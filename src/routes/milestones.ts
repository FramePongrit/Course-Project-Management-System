import { Router, Request, Response, NextFunction } from "express";
import { z } from "zod";
import { Feedback, Prisma, PrismaClient, Role, Submission } from "@prisma/client";
import { Clock } from "../lib/clock";
import {
  NotFoundError,
  ForbiddenError,
  CutoffPassedError,
  NoSubmissionError,
  ConflictError,
  FeedbackRecordedError,
  ValidationError,
  MilestoneLockedError,
} from "../errors";
import { deriveStatus } from "../services/status";
import {
  GRACE_PERIOD_MAX_HOURS,
  isBeforeCutoff,
  isFutureDeadline,
  isLateSave,
  nextRevisionNumber,
  submissionCutoff,
} from "../services/rules";

const submissionSchema = z.object({
  // Trim before the length check so a title of only spaces is rejected (AC-05-04, #34).
  title: z.string().trim().min(1).max(200),
  description: z.string().max(2000).default(""),
  link: z
    .string()
    .url()
    // URL schemes are case-insensitive: compare the parsed (lower-case) protocol, not the raw prefix (#41).
    .refine((val) => URL.canParse(val) && ["http:", "https:"].includes(new URL(val).protocol), {
      message: "Link must be an http or https URL",
    }),
});

/** F-15 (FR-13): partial edit — the same field rules as creation (F-04, BR-21); at least one field. */
const milestoneEditSchema = z
  .object({
    name: z.string().trim().min(1).max(200).optional(),
    description: z.string().max(2000).optional(),
    deadline: z
      .string()
      .refine((val) => !isNaN(Date.parse(val)), { message: "Invalid date format for deadline" })
      .optional(),
    gracePeriodHours: z.number().int().min(0).max(GRACE_PERIOD_MAX_HOURS).optional(),
  })
  .refine(
    (d) =>
      d.name !== undefined ||
      d.description !== undefined ||
      d.deadline !== undefined ||
      d.gracePeriodHours !== undefined,
    { message: "Provide at least one of name, description, deadline, gracePeriodHours" }
  );

const feedbackSchema = z.object({
  text: z.string().trim().min(1).max(4000),
});

type SubmissionWithRevision = Submission & { currentRevision?: { revisionNumber: number } | null };
type FeedbackWithRevision = Feedback & { revision?: { revisionNumber: number } | null };

/** Submission payload shared by every endpoint (BR-22 `late`, F-14 `currentRevisionNumber`). */
function serializeSubmission(submission: SubmissionWithRevision, deadline: Date) {
  return {
    id: submission.id,
    milestoneId: submission.milestoneId,
    teamId: submission.teamId,
    title: submission.title,
    description: submission.description,
    link: submission.link,
    firstSubmittedById: submission.firstSubmittedById,
    firstSubmittedAt: submission.firstSubmittedAt.toISOString(),
    lastUpdatedById: submission.lastUpdatedById,
    lastUpdatedAt: submission.lastUpdatedAt.toISOString(),
    late: isLateSave(deadline, submission.lastUpdatedAt),
    currentRevisionNumber: submission.currentRevision?.revisionNumber ?? null,
  };
}

/** Feedback payload (F-14: `revisionNumber` = the revision that was current when it was recorded, BR-18). */
function serializeFeedback(feedback: FeedbackWithRevision) {
  return {
    id: feedback.id,
    milestoneId: feedback.milestoneId,
    teamId: feedback.teamId,
    submissionId: feedback.submissionId,
    text: feedback.text,
    recordedById: feedback.recordedById,
    recordedAt: feedback.recordedAt.toISOString(),
    revisionNumber: feedback.revision?.revisionNumber ?? null,
  };
}

const withRevision = { currentRevision: { select: { revisionNumber: true } } } as const;
const withFeedbackRevision = { revision: { select: { revisionNumber: true } } } as const;

export function createMilestonesRouter(prisma: PrismaClient, clock: Clock) {
  const router = Router();

  /**
   * Team-row lock shared by every write that depends on "has the Team submitted yet?" (BR-08, BR-12):
   * PUT submission takes it before the first insert, milestone edit/delete take it before the lock check,
   * so a first Submission and an edit/delete are serialized and exactly one of them wins (AC-15-08).
   * FOR NO KEY UPDATE (not FOR UPDATE): it still conflicts with itself, but not with the FOR KEY SHARE that
   * foreign-key inserts referencing the Team take (e.g. Feedback, which holds the Submission lock) — FOR UPDATE
   * deadlocked a Feedback racing a save (TEST-14-05b).
   */
  async function lockTeam(tx: Prisma.TransactionClient, teamId: string) {
    await tx.$queryRaw`SELECT "id" FROM "Team" WHERE "id" = ${teamId} FOR NO KEY UPDATE`;
  }

  /** BR-08: true once the Team has a Submission for this Milestone (checked under the Team lock). */
  async function hasSubmission(tx: Prisma.TransactionClient, milestoneId: string, teamId: string) {
    const found = await tx.submission.findUnique({
      where: { milestoneId_teamId: { milestoneId, teamId } },
      select: { id: true },
    });
    return found !== null;
  }

  // Helper to load milestone and verify ownership
  async function loadMilestoneAndVerifyOwnership(
    req: Request,
    milestoneId: string
  ) {
    const user = req.user!;
    const milestone = await prisma.milestone.findUnique({
      where: { id: milestoneId },
      include: {
        project: {
          include: { team: true },
        },
      },
    });

    if (!milestone) {
      throw new NotFoundError("Milestone not found");
    }

    if (user.role === Role.STUDENT && milestone.project.teamId !== user.teamId) {
      throw new NotFoundError("Milestone not found");
    }

    if (
      user.role === Role.SUPERVISOR &&
      milestone.project.team.supervisorId !== user.id
    ) {
      throw new NotFoundError("Milestone not found");
    }

    return milestone;
  }

  type OwnedMilestone = Awaited<ReturnType<typeof loadMilestoneAndVerifyOwnership>>;

  /** Detail payload of GET /api/milestones/:id (also returned by PATCH, F-15). */
  async function milestoneDetail(milestone: OwnedMilestone) {
    const teamId = milestone.project.teamId;

    const submission = await prisma.submission.findUnique({
      where: {
        milestoneId_teamId: {
          milestoneId: milestone.id,
          teamId,
        },
      },
      include: withRevision,
    });

    const feedback = await prisma.feedback.findUnique({
      where: {
        milestoneId_teamId: {
          milestoneId: milestone.id,
          teamId,
        },
      },
      include: withFeedbackRevision,
    });

    const status = deriveStatus(
      {
        hasSubmission: !!submission,
        hasFeedback: !!feedback,
        deadline: milestone.deadline,
        gracePeriodHours: milestone.gracePeriodHours,
      },
      clock.now()
    );

    return {
      id: milestone.id,
      projectId: milestone.projectId,
      name: milestone.name,
      description: milestone.description,
      deadline: milestone.deadline.toISOString(),
      gracePeriodHours: milestone.gracePeriodHours,
      submissionCutoff: submissionCutoff(milestone.deadline, milestone.gracePeriodHours).toISOString(),
      status,
      submission: submission ? serializeSubmission(submission, milestone.deadline) : null,
      feedback: feedback ? serializeFeedback(feedback) : null,
    };
  }

  // GET /api/milestones/:id — detail with status, submission and feedback
  router.get("/:id", async (req: Request, res: Response, next: NextFunction) => {
    try {
      const milestone = await loadMilestoneAndVerifyOwnership(req, req.params.id);
      return res.status(200).json({ milestone: await milestoneDetail(milestone) });
    } catch (err) {
      next(err);
    }
  });

  // PATCH /api/milestones/:id — edit an unlocked Milestone (F-15, FR-13; SUPERVISOR only)
  router.patch("/:id", async (req: Request, res: Response, next: NextFunction) => {
    try {
      const user = req.user!;
      if (user.role !== Role.SUPERVISOR) {
        throw new ForbiddenError("Only supervisors can edit milestones");
      }
      const milestone = await loadMilestoneAndVerifyOwnership(req, req.params.id);
      const parsed = milestoneEditSchema.parse(req.body ?? {});

      // BR-03: a changed deadline must be in the future at the time of the edit
      if (parsed.deadline !== undefined && !isFutureDeadline(parsed.deadline, clock.now())) {
        throw new ValidationError("Milestone deadline must be in the future");
      }

      // BR-04: the name stays unique within the Project (renaming to its own name is allowed)
      if (parsed.name !== undefined) {
        const clash = await prisma.milestone.findUnique({
          where: { projectId_name: { projectId: milestone.projectId, name: parsed.name } },
        });
        if (clash && clash.id !== milestone.id) {
          throw new ConflictError("A milestone with this name already exists in this project");
        }
      }

      try {
        await prisma.$transaction(async (tx) => {
          await lockTeam(tx, milestone.project.teamId);
          if (!(await tx.milestone.findUnique({ where: { id: milestone.id }, select: { id: true } }))) {
            throw new NotFoundError("Milestone not found");
          }
          // BR-08: editable only until the Team's first Submission
          if (await hasSubmission(tx, milestone.id, milestone.project.teamId)) {
            throw new MilestoneLockedError();
          }
          await tx.milestone.update({
            where: { id: milestone.id },
            data: {
              ...(parsed.name !== undefined && { name: parsed.name }),
              ...(parsed.description !== undefined && { description: parsed.description.trim() }),
              ...(parsed.deadline !== undefined && { deadline: new Date(parsed.deadline) }),
              ...(parsed.gracePeriodHours !== undefined && { gracePeriodHours: parsed.gracePeriodHours }),
            },
          });
        });
      } catch (err) {
        // a concurrent rename won the unique (projectId, name) key
        if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
          throw new ConflictError("A milestone with this name already exists in this project");
        }
        throw err;
      }

      const updated = await loadMilestoneAndVerifyOwnership(req, milestone.id);
      return res.status(200).json({ milestone: await milestoneDetail(updated) });
    } catch (err) {
      next(err);
    }
  });

  // DELETE /api/milestones/:id — delete an unlocked Milestone (F-15, FR-14; SUPERVISOR only)
  router.delete("/:id", async (req: Request, res: Response, next: NextFunction) => {
    try {
      const user = req.user!;
      if (user.role !== Role.SUPERVISOR) {
        throw new ForbiddenError("Only supervisors can delete milestones");
      }
      const milestone = await loadMilestoneAndVerifyOwnership(req, req.params.id);
      await prisma.$transaction(async (tx) => {
        await lockTeam(tx, milestone.project.teamId);
        // BR-08: deletable only until the Team's first Submission
        if (await hasSubmission(tx, milestone.id, milestone.project.teamId)) {
          throw new MilestoneLockedError();
        }
        const removed = await tx.milestone.deleteMany({ where: { id: milestone.id } });
        if (removed.count === 0) {
          throw new NotFoundError("Milestone not found");
        }
      });
      return res.status(204).end();
    } catch (err) {
      next(err);
    }
  });

  // PUT /api/milestones/:id/submission — idempotent upsert submission (STUDENT only)
  router.put("/:id/submission", async (req: Request, res: Response, next: NextFunction) => {
    try {
      const user = req.user!;

      // Role check: Only STUDENT
      if (user.role !== Role.STUDENT) {
        throw new ForbiddenError("Only students can submit milestone work");
      }

      const milestone = await loadMilestoneAndVerifyOwnership(req, req.params.id);
      const teamId = user.teamId!;

      const parsed = submissionSchema.parse(req.body);
      const now = clock.now();

      // BR-01 (CR-01): reject at/after the submission cutoff = deadline + grace period
      if (!isBeforeCutoff(milestone.deadline, now, milestone.gracePeriodHours)) {
        throw new CutoffPassedError("Submission cutoff has passed");
      }

      // Check if feedback already recorded for this milestone (BR-20)
      const existingFeedback = await prisma.feedback.findUnique({
        where: {
          milestoneId_teamId: {
            milestoneId: milestone.id,
            teamId,
          },
        },
      });

      if (existingFeedback) {
        throw new FeedbackRecordedError(
          "Submission cannot be modified after feedback has been recorded"
        );
      }

      const data = {
        title: parsed.title.trim(),
        description: parsed.description.trim(),
        link: parsed.link.trim(),
      };

      // BR-02 + F-14 (FR-17): one transaction writes the single current Submission and appends revision #n.
      const submission = await prisma.$transaction(async (tx) => {
        // F-15 / BR-08: serialize with milestone edit/delete through the shared Team lock; a Milestone deleted
        // while this request was in flight is reported as 404 instead of a foreign-key failure (AC-15-08).
        await lockTeam(tx, teamId);
        if (!(await tx.milestone.findUnique({ where: { id: milestone.id }, select: { id: true } }))) {
          throw new NotFoundError("Milestone not found");
        }

        // First submit inserts the row; a concurrent or later save hits the unique key and does nothing
        // (INSERT … ON CONFLICT DO NOTHING — no error, so the transaction stays usable).
        await tx.submission.createMany({
          data: [
            {
              milestoneId: milestone.id,
              teamId,
              ...data,
              firstSubmittedById: user.id,
              firstSubmittedAt: now,
              lastUpdatedById: user.id,
              lastUpdatedAt: now,
            },
          ],
          skipDuplicates: true,
        });

        // Serialize saves of this Submission so revision numbers never collide.
        const locked = await tx.$queryRaw<{ id: string }[]>`
          SELECT "id" FROM "Submission"
          WHERE "milestoneId" = ${milestone.id} AND "teamId" = ${teamId}
          FOR UPDATE`;
        const submissionId = locked[0].id;

        // BR-20 re-checked under the lock (Feedback recorded concurrently).
        const feedbackNow = await tx.feedback.findUnique({
          where: { milestoneId_teamId: { milestoneId: milestone.id, teamId } },
        });
        if (feedbackNow) {
          throw new FeedbackRecordedError(
            "Submission cannot be modified after feedback has been recorded"
          );
        }

        const latest = await tx.submissionRevision.aggregate({
          where: { submissionId },
          _max: { revisionNumber: true },
        });
        const revision = await tx.submissionRevision.create({
          data: {
            submissionId,
            revisionNumber: nextRevisionNumber(
              latest._max.revisionNumber == null ? [] : [latest._max.revisionNumber]
            ),
            ...data,
            authoredById: user.id,
            authoredAt: now,
          },
        });

        return tx.submission.update({
          where: { id: submissionId },
          data: {
            ...data,
            lastUpdatedById: user.id,
            lastUpdatedAt: now,
            currentRevisionId: revision.id,
          },
          include: withRevision,
        });
      });

      return res.status(200).json({
        submission: serializeSubmission(submission, milestone.deadline),
      });
    } catch (err) {
      next(err);
    }
  });

  // GET /api/milestones/:id/submission — view current submission
  router.get("/:id/submission", async (req: Request, res: Response, next: NextFunction) => {
    try {
      const milestone = await loadMilestoneAndVerifyOwnership(req, req.params.id);
      const teamId = milestone.project.teamId;

      const submission = await prisma.submission.findUnique({
        where: {
          milestoneId_teamId: {
            milestoneId: milestone.id,
            teamId,
          },
        },
        include: withRevision,
      });

      if (!submission) {
        return res.status(200).json({ submission: null });
      }

      return res.status(200).json({
        submission: serializeSubmission(submission, milestone.deadline),
      });
    } catch (err) {
      next(err);
    }
  });

  // GET /api/milestones/:id/revisions — immutable numbered revision history, newest first (F-14, FR-17).
  // There is deliberately no route that modifies or deletes a revision (BR-07 / AC-14-07).
  router.get("/:id/revisions", async (req: Request, res: Response, next: NextFunction) => {
    try {
      const milestone = await loadMilestoneAndVerifyOwnership(req, req.params.id);
      const submission = await prisma.submission.findUnique({
        where: {
          milestoneId_teamId: { milestoneId: milestone.id, teamId: milestone.project.teamId },
        },
      });
      if (!submission) {
        return res.status(200).json({ revisions: [] });
      }

      const revisions = await prisma.submissionRevision.findMany({
        where: { submissionId: submission.id },
        orderBy: { revisionNumber: "desc" },
        include: { authoredBy: { select: { name: true } } },
      });

      return res.status(200).json({
        revisions: revisions.map((r) => ({
          id: r.id,
          revisionNumber: r.revisionNumber,
          title: r.title,
          description: r.description,
          link: r.link,
          authoredById: r.authoredById,
          authoredByName: r.authoredBy.name,
          authoredAt: r.authoredAt.toISOString(),
          late: isLateSave(milestone.deadline, r.authoredAt),
          current: r.id === submission.currentRevisionId,
        })),
      });
    } catch (err) {
      next(err);
    }
  });

  // POST /api/milestones/:id/feedback — record feedback (SUPERVISOR only)
  router.post("/:id/feedback", async (req: Request, res: Response, next: NextFunction) => {
    try {
      const user = req.user!;

      // Role check: Only SUPERVISOR
      if (user.role !== Role.SUPERVISOR) {
        throw new ForbiddenError("Only supervisors can record feedback");
      }

      const milestone = await loadMilestoneAndVerifyOwnership(req, req.params.id);
      const teamId = milestone.project.teamId;

      const parsed = feedbackSchema.parse(req.body);

      // BR-05: Submission must exist (including rejecting Missed milestone)
      const submission = await prisma.submission.findUnique({
        where: {
          milestoneId_teamId: {
            milestoneId: milestone.id,
            teamId,
          },
        },
      });

      if (!submission) {
        throw new NoSubmissionError("Feedback cannot be recorded without a submission");
      }

      // BR-06: Feedback is single and immutable
      const existingFeedback = await prisma.feedback.findUnique({
        where: {
          milestoneId_teamId: {
            milestoneId: milestone.id,
            teamId,
          },
        },
      });

      if (existingFeedback) {
        throw new ConflictError("Feedback has already been recorded for this milestone");
      }

      // BR-18 (extended by F-14): associate feedback with the current Submission and its current revision.
      // Take the same row lock as PUT submission so a concurrent save either finishes first (Feedback then
      // links to the new revision) or waits and is rejected by its BR-20 re-check (PR #69 review).
      const feedback = await prisma.$transaction(async (tx) => {
        const locked = await tx.$queryRaw<{ currentRevisionId: string | null }[]>`
          SELECT "currentRevisionId" FROM "Submission" WHERE "id" = ${submission.id} FOR UPDATE`;
        return tx.feedback.create({
          data: {
            milestoneId: milestone.id,
            teamId,
            submissionId: submission.id,
            revisionId: locked[0].currentRevisionId,
            text: parsed.text.trim(),
            recordedById: user.id,
            recordedAt: clock.now(),
          },
          include: withFeedbackRevision,
        });
      });

      return res.status(201).json({
        feedback: serializeFeedback(feedback),
      });
    } catch (err) {
      next(err);
    }
  });

  // GET /api/milestones/:id/feedback — view feedback
  router.get("/:id/feedback", async (req: Request, res: Response, next: NextFunction) => {
    try {
      const milestone = await loadMilestoneAndVerifyOwnership(req, req.params.id);
      const teamId = milestone.project.teamId;

      const feedback = await prisma.feedback.findUnique({
        where: {
          milestoneId_teamId: {
            milestoneId: milestone.id,
            teamId,
          },
        },
        include: withFeedbackRevision,
      });

      if (!feedback) {
        return res.status(200).json({ feedback: null });
      }

      return res.status(200).json({
        feedback: serializeFeedback(feedback),
      });
    } catch (err) {
      next(err);
    }
  });

  return router;
}

