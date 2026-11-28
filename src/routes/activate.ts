import { Router, Request, Response, NextFunction } from "express";
import { z } from "zod";
import bcrypt from "bcryptjs";
import { InvitationStatus, PrismaClient, Role, UserStatus } from "@prisma/client";
import { Clock } from "../lib/clock";
import {
  AccountExistsError,
  AlreadyInTeamError,
  InvitationInvalidError,
  MembershipLockedError,
} from "../errors";
import { hashInvitationToken } from "../services/invitations";

const activateSchema = z.object({
  token: z.string().min(1).max(200),
  // BR-15 / NFR-03: 8–128 characters, stored only as a bcrypt hash.
  password: z.string().min(8).max(128),
});

/** F-10 Student activation (FR-06). Public: the token is the credential. */
export function createActivateRouter(prisma: PrismaClient, clock: Clock) {
  const router = Router();

  router.post("/", async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { token, password } = activateSchema.parse(req.body);
      const now = clock.now();

      const invitation = await prisma.invitation.findUnique({ where: { tokenHash: hashInvitationToken(token) } });
      // BR-09: unknown, used, revoked or expired → the same answer for every case.
      if (!invitation || invitation.status !== InvitationStatus.PENDING || now.getTime() >= invitation.expiresAt.getTime()) {
        throw new InvitationInvalidError();
      }

      const passwordHash = await bcrypt.hash(password, 10);

      const result = await prisma.$transaction(async (tx) => {
        // Single use under concurrency: only one request can move this row out of PENDING.
        const claimed = await tx.invitation.updateMany({
          where: { id: invitation.id, status: InvitationStatus.PENDING, expiresAt: { gt: now } },
          data: { status: InvitationStatus.ACCEPTED, acceptedAt: now },
        });
        if (claimed.count !== 1) {
          throw new InvitationInvalidError();
        }

        // BR-12: the Team may have submitted since the invitation was created.
        if ((await tx.submission.count({ where: { teamId: invitation.teamId } })) > 0) {
          throw new MembershipLockedError();
        }

        // BR-11 / BR-14: never a duplicate account.
        const existing = await tx.user.findUnique({ where: { email: invitation.email }, include: { membership: true } });
        if (existing?.membership) {
          throw new AlreadyInTeamError();
        }
        if (existing && (existing.status === UserStatus.ACTIVE || existing.role !== Role.STUDENT)) {
          throw new AccountExistsError();
        }

        const user = existing
          ? await tx.user.update({
              where: { id: existing.id },
              data: { passwordHash, status: UserStatus.ACTIVE },
            })
          : await tx.user.create({
              data: {
                email: invitation.email,
                name: invitation.name,
                role: Role.STUDENT,
                status: UserStatus.ACTIVE,
                passwordHash,
              },
            });

        await tx.membership.create({ data: { userId: user.id, teamId: invitation.teamId } });
        return { user, teamId: invitation.teamId };
      });

      return res.status(200).json({
        user: { id: result.user.id, email: result.user.email, name: result.user.name, role: result.user.role },
        teamId: result.teamId,
      });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
