import { Router, Request, Response, NextFunction } from "express";
import { z } from "zod";
import { PrismaClient, Role } from "@prisma/client";
import { Clock } from "../lib/clock";
import { NotFoundError, ForbiddenError, ValidationError, ConflictError } from "../errors";
import { deriveStatus } from "../services/status";
import { GRACE_PERIOD_MAX_HOURS, isFutureDeadline, isLateSave, submissionCutoff } from "../services/rules";

const createProjectSchema = z
  .object({
    name: z.string().trim().min(1).max(200),
    description: z.string().max(2000).default(""),
    teamName: z.string().trim().min(1).max(100).optional(),
    teamId: z.string().trim().min(1).optional(),
  })
  .refine((d) => Boolean(d.teamName) !== Boolean(d.teamId), {
    message: "Provide exactly one of teamName or teamId",
  });

const createMilestoneSchema = z.object({
  name: z.string().trim().min(1).max(200),
  description: z.string().max(2000).default(""),
  deadline: z.string().refine((val) => !isNaN(Date.parse(val)), {
    message: "Invalid date format for deadline",
  }),
  // BR-21 (CR-01): whole hours 0-72, a JSON number (no string, no null); omitted means 0.
  gracePeriodHours: z.number().int().min(0).max(GRACE_PERIOD_MAX_HOURS).default(0),
});

export function createProjectsRouter(prisma: PrismaClient, clock: Clock) {
  const router = Router();

  // POST /api/projects — create Project with a new Team or attach to an existing own Team (F-12, FR-08, BR-13)
  router.post("/", async (req: Request, res: Response, next: NextFunction) => {
    try {
      const user = req.user!;
      if (user.role !== Role.SUPERVISOR) {
        throw new ForbiddenError("Only supervisors can create projects");
      }

      const parsed = createProjectSchema.parse(req.body);
      const description = parsed.description.trim();

      if (parsed.teamName) {
        const created = await prisma.$transaction(async (tx) => {
          const dupTeam = await tx.team.findUnique({ where: { name: parsed.teamName! } });
          if (dupTeam) {
            throw new ConflictError("A team with this name already exists");
          }
          const team = await tx.team.create({
            data: { name: parsed.teamName!, supervisorId: user.id },
          });
          const project = await tx.project.create({
            data: { name: parsed.name, description, teamId: team.id },
          });
          return { project, team };
        });

        return res.status(201).json({
          project: {
            id: created.project.id,
            name: created.project.name,
            description: created.project.description,
            teamId: created.team.id,
            teamName: created.team.name,
          },
        });
      }

      // Attach to existing own project-less Team (teamId)
      const attached = await prisma.$transaction(async (tx) => {
        const team = await tx.team.findUnique({
          where: { id: parsed.teamId! },
          include: { project: true },
        });
        if (!team || team.supervisorId !== user.id) {
          throw new NotFoundError("Team not found");
        }
        if (team.project) {
          throw new ConflictError("This team already has a project");
        }
        const project = await tx.project.create({
          data: { name: parsed.name, description, teamId: team.id },
        });
        return { project, team };
      });

      return res.status(201).json({
        project: {
          id: attached.project.id,
          name: attached.project.name,
          description: attached.project.description,
          teamId: attached.team.id,
          teamName: attached.team.name,
        },
      });
    } catch (err) {
      next(err);
    }
  });

  // GET /api/projects — role-scoped list
  router.get("/", async (req: Request, res: Response, next: NextFunction) => {
    try {
      const user = req.user!;

      if (user.role === Role.STUDENT) {
        if (!user.teamId) {
          return res.status(200).json({ projects: [] });
        }
        const projects = await prisma.project.findMany({
          where: { teamId: user.teamId },
          include: { team: true },
        });

        return res.status(200).json({
          projects: projects.map((p) => ({
            id: p.id,
            name: p.name,
            description: p.description,
            teamId: p.teamId,
            teamName: p.team.name,
          })),
        });
      }

      // Supervisor
      const projects = await prisma.project.findMany({
        where: { team: { supervisorId: user.id } },
        include: { team: true },
      });

      return res.status(200).json({
        projects: projects.map((p) => ({
          id: p.id,
          name: p.name,
          description: p.description,
          teamId: p.teamId,
          teamName: p.team.name,
        })),
      });
    } catch (err) {
      next(err);
    }
  });

  // GET /api/projects/:id — view single project with ownership check
  router.get("/:id", async (req: Request, res: Response, next: NextFunction) => {
    try {
      const user = req.user!;
      const project = await prisma.project.findUnique({
        where: { id: req.params.id },
        include: { team: true },
      });

      if (!project) {
        throw new NotFoundError("Project not found");
      }

      // Ownership enforcement: 404 for outsider
      if (user.role === Role.STUDENT && project.teamId !== user.teamId) {
        throw new NotFoundError("Project not found");
      }
      if (user.role === Role.SUPERVISOR && project.team.supervisorId !== user.id) {
        throw new NotFoundError("Project not found");
      }

      return res.status(200).json({
        project: {
          id: project.id,
          name: project.name,
          description: project.description,
          teamId: project.teamId,
          teamName: project.team.name,
        },
      });
    } catch (err) {
      next(err);
    }
  });

  // GET /api/projects/:id/progress — project progress with derived status (no numeric score/percentage)
  router.get("/:id/progress", async (req: Request, res: Response, next: NextFunction) => {
    try {
      const user = req.user!;
      const project = await prisma.project.findUnique({
        where: { id: req.params.id },
        include: { team: true },
      });

      if (!project) {
        throw new NotFoundError("Project not found");
      }

      if (user.role === Role.STUDENT && project.teamId !== user.teamId) {
        throw new NotFoundError("Project not found");
      }
      if (user.role === Role.SUPERVISOR && project.team.supervisorId !== user.id) {
        throw new NotFoundError("Project not found");
      }

      // Load milestones with team submissions & feedbacks
      const milestonesWithSubmissions = await prisma.milestone.findMany({
        where: { projectId: project.id },
        orderBy: { deadline: "asc" },
        include: {
          submissions: {
            where: { teamId: project.teamId },
          },
          feedbacks: {
            where: { teamId: project.teamId },
          },
        },
      });

      const now = clock.now();
      const mappedMilestones = milestonesWithSubmissions.map((m) => {
        const submission = m.submissions[0] || null;
        const feedback = m.feedbacks[0] || null;
        const status = deriveStatus(
          {
            hasSubmission: !!submission,
            hasFeedback: !!feedback,
            deadline: m.deadline,
            gracePeriodHours: m.gracePeriodHours,
          },
          now
        );

        return {
          id: m.id,
          name: m.name,
          description: m.description,
          deadline: m.deadline.toISOString(),
          gracePeriodHours: m.gracePeriodHours,
          submissionCutoff: submissionCutoff(m.deadline, m.gracePeriodHours).toISOString(),
          status,
          submission: submission
            ? {
                id: submission.id,
                title: submission.title,
                description: submission.description,
                link: submission.link,
                firstSubmittedAt: submission.firstSubmittedAt.toISOString(),
                lastUpdatedAt: submission.lastUpdatedAt.toISOString(),
                late: isLateSave(m.deadline, submission.lastUpdatedAt),
              }
            : null,
          feedback: feedback
            ? {
                id: feedback.id,
                text: feedback.text,
                recordedAt: feedback.recordedAt.toISOString(),
              }
            : null,
        };
      });

      return res.status(200).json({
        project: {
          id: project.id,
          name: project.name,
          description: project.description,
          teamId: project.teamId,
          teamName: project.team.name,
        },
        milestones: mappedMilestones,
      });
    } catch (err) {
      next(err);
    }
  });

  // GET /api/projects/:id/milestones — list project milestones with status
  router.get("/:id/milestones", async (req: Request, res: Response, next: NextFunction) => {
    try {
      const user = req.user!;
      const project = await prisma.project.findUnique({
        where: { id: req.params.id },
        include: { team: true },
      });

      if (!project) {
        throw new NotFoundError("Project not found");
      }

      if (user.role === Role.STUDENT && project.teamId !== user.teamId) {
        throw new NotFoundError("Project not found");
      }
      if (user.role === Role.SUPERVISOR && project.team.supervisorId !== user.id) {
        throw new NotFoundError("Project not found");
      }

      const milestones = await prisma.milestone.findMany({
        where: { projectId: project.id },
        orderBy: { deadline: "asc" },
        include: {
          submissions: {
            where: { teamId: project.teamId },
          },
          feedbacks: {
            where: { teamId: project.teamId },
          },
        },
      });

      const now = clock.now();
      const result = milestones.map((m) => {
        const submission = m.submissions[0] || null;
        const feedback = m.feedbacks[0] || null;
        const status = deriveStatus(
          {
            hasSubmission: !!submission,
            hasFeedback: !!feedback,
            deadline: m.deadline,
            gracePeriodHours: m.gracePeriodHours,
          },
          now
        );

        return {
          id: m.id,
          projectId: m.projectId,
          name: m.name,
          description: m.description,
          deadline: m.deadline.toISOString(),
          gracePeriodHours: m.gracePeriodHours,
          submissionCutoff: submissionCutoff(m.deadline, m.gracePeriodHours).toISOString(),
          status,
        };
      });

      return res.status(200).json({ milestones: result });
    } catch (err) {
      next(err);
    }
  });

  // POST /api/projects/:id/milestones — create milestone (SUPERVISOR only)
  router.post("/:id/milestones", async (req: Request, res: Response, next: NextFunction) => {
    try {
      const user = req.user!;

      // Role check: Only SUPERVISOR
      if (user.role !== Role.SUPERVISOR) {
        throw new ForbiddenError("Only supervisors can create milestones");
      }

      const project = await prisma.project.findUnique({
        where: { id: req.params.id },
        include: { team: true },
      });

      if (!project) {
        throw new NotFoundError("Project not found");
      }

      // Ownership check: must supervise this project's team
      if (project.team.supervisorId !== user.id) {
        throw new NotFoundError("Project not found");
      }

      const { name, description, deadline, gracePeriodHours } = createMilestoneSchema.parse(req.body);

      // BR-03: deadline strictly in the future
      if (!isFutureDeadline(deadline, clock.now())) {
        throw new ValidationError("Milestone deadline must be in the future");
      }

      // BR-04: name unique within project
      const existing = await prisma.milestone.findUnique({
        where: {
          projectId_name: {
            projectId: project.id,
            name: name.trim(),
          },
        },
      });

      if (existing) {
        throw new ConflictError("A milestone with this name already exists in this project");
      }

      const milestone = await prisma.milestone.create({
        data: {
          projectId: project.id,
          name: name.trim(),
          description: description.trim(),
          deadline: new Date(deadline),
          gracePeriodHours,
          createdById: user.id,
        },
      });

      return res.status(201).json({
        milestone: {
          id: milestone.id,
          projectId: milestone.projectId,
          name: milestone.name,
          description: milestone.description,
          deadline: milestone.deadline.toISOString(),
          gracePeriodHours: milestone.gracePeriodHours,
          submissionCutoff: submissionCutoff(milestone.deadline, milestone.gracePeriodHours).toISOString(),
          createdById: milestone.createdById,
          createdAt: milestone.createdAt.toISOString(),
        },
      });
    } catch (err) {
      next(err);
    }
  });

  return router;
}

