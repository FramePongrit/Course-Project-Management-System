import { Router, Request, Response, NextFunction } from "express";
import { z } from "zod";
import { PrismaClient, Role } from "@prisma/client";
import { ConflictError, ForbiddenError } from "../errors";

const createTeamSchema = z.object({
  name: z.string().trim().min(1).max(100),
});

/** F-11 Team creation & listing (FR-07, FR-10, BR-13, BR-17). Mounted behind requireAuth. */
export function createTeamsRouter(prisma: PrismaClient) {
  const router = Router();

  function requireSupervisor(req: Request) {
    if (req.user!.role !== Role.SUPERVISOR) {
      throw new ForbiddenError("Only supervisors can manage teams");
    }
    return req.user!;
  }

  // POST /api/teams — create a Team assigned to the calling Supervisor (BR-13, BR-17)
  router.post("/", async (req: Request, res: Response, next: NextFunction) => {
    try {
      const user = requireSupervisor(req);
      const { name } = createTeamSchema.parse(req.body);

      const existing = await prisma.team.findUnique({ where: { name } });
      if (existing) {
        throw new ConflictError("A team with this name already exists");
      }

      const team = await prisma.team.create({
        data: {
          name,
          supervisorId: user.id,
        },
      });

      return res.status(201).json({
        team: {
          id: team.id,
          name: team.name,
          supervisorId: team.supervisorId,
          createdAt: team.createdAt.toISOString(),
        },
      });
    } catch (err) {
      next(err);
    }
  });

  // GET /api/teams — list calling Supervisor's Teams with lock status, Project, and members (BR-17)
  router.get("/", async (req: Request, res: Response, next: NextFunction) => {
    try {
      const user = requireSupervisor(req);
      const teams = await prisma.team.findMany({
        where: { supervisorId: user.id },
        orderBy: { name: "asc" },
        include: {
          project: { select: { id: true, name: true } },
          memberships: {
            include: {
              user: { select: { id: true, name: true, email: true, studentId: true } },
            },
            orderBy: { createdAt: "asc" },
          },
          _count: { select: { submissions: true } },
        },
      });

      return res.status(200).json({
        teams: teams.map((t) => ({
          id: t.id,
          name: t.name,
          createdAt: t.createdAt.toISOString(),
          locked: t._count.submissions > 0,
          project: t.project ? { id: t.project.id, name: t.project.name } : null,
          members: t.memberships.map((m) => ({
            membershipId: m.id,
            userId: m.user.id,
            name: m.user.name,
            email: m.user.email,
            studentId: m.user.studentId,
          })),
        })),
      });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
