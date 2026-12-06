import { Router, Request, Response, NextFunction } from "express";
import { PrismaClient, Role } from "@prisma/client";
import { ForbiddenError, MembershipLockedError, NotFoundError } from "../errors";
import { lockTeam } from "../services/locks";

/** F-13 Membership management (FR-09, BR-12, BR-17). Mounted behind requireAuth. */
export function createMembershipsRouter(prisma: PrismaClient) {
  const router = Router();

  // DELETE /api/memberships/:id — remove a Student's Membership before the Team's first Submission (BR-12)
  router.delete("/:id", async (req: Request, res: Response, next: NextFunction) => {
    try {
      const user = req.user!;
      if (user.role !== Role.SUPERVISOR) {
        throw new ForbiddenError("Only supervisors can manage team memberships");
      }

      await prisma.$transaction(async (tx) => {
        const membership = await tx.membership.findUnique({
          where: { id: req.params.id },
          include: { team: { select: { id: true, supervisorId: true } } },
        });
        if (!membership || membership.team.supervisorId !== user.id) {
          throw new NotFoundError("Membership not found");
        }

        // BR-12: lock check + delete run in one transaction, after taking the Team lock that PUT submission
        // also takes — otherwise a first Submission committing between the count and the delete is missed (TD-03).
        await lockTeam(tx, membership.teamId);
        const submissionCount = await tx.submission.count({
          where: { teamId: membership.teamId },
        });
        if (submissionCount > 0) {
          throw new MembershipLockedError();
        }

        await tx.membership.delete({ where: { id: membership.id } });
      });

      return res.status(204).send();
    } catch (err) {
      next(err);
    }
  });

  return router;
}
