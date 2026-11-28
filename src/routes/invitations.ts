import { Router, Request, Response, NextFunction } from "express";
import { z } from "zod";
import { Invitation, InvitationStatus, PrismaClient, Role, Team } from "@prisma/client";
import { Clock } from "../lib/clock";
import {
  AccountExistsError,
  AlreadyInTeamError,
  EmailDomainError,
  ForbiddenError,
  InvitationNotPendingError,
  MembershipLockedError,
  NotFoundError,
} from "../errors";
import {
  generateInvitationToken,
  hashInvitationToken,
  invitationDisplayStatus,
  invitationExpiry,
  isUniversityEmail,
} from "../services/invitations";

const createInvitationSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(254),
  name: z.string().trim().min(1).max(100),
  teamId: z.string().min(1),
});

function serializeInvitation(inv: Invitation & { team: Pick<Team, "name"> }, now: Date) {
  return {
    id: inv.id,
    email: inv.email,
    name: inv.name,
    teamId: inv.teamId,
    teamName: inv.team.name,
    status: invitationDisplayStatus(inv.status, inv.expiresAt, now),
    expiresAt: inv.expiresAt.toISOString(),
    createdAt: inv.createdAt.toISOString(),
    acceptedAt: inv.acceptedAt?.toISOString() ?? null,
    revokedAt: inv.revokedAt?.toISOString() ?? null,
  };
}

/** F-09 Supervisor Invitation (FR-04, FR-05, BR-09..BR-12). Mounted behind requireAuth. */
export function createInvitationsRouter(prisma: PrismaClient, clock: Clock, universityDomain: string) {
  const router = Router();

  function requireSupervisor(req: Request) {
    if (req.user!.role !== Role.SUPERVISOR) {
      throw new ForbiddenError("Only supervisors can manage invitations");
    }
    return req.user!;
  }

  /** The caller's own Team, or 404 (no disclosure of other Supervisors' Teams, BR-17). */
  async function ownTeam(teamId: string, supervisorId: string) {
    const team = await prisma.team.findUnique({ where: { id: teamId } });
    if (!team || team.supervisorId !== supervisorId) {
      throw new NotFoundError("Team not found");
    }
    return team;
  }

  // POST /api/invitations — create a single-use 48 h invitation (FR-04)
  router.post("/", async (req: Request, res: Response, next: NextFunction) => {
    try {
      const user = requireSupervisor(req);
      const { email, name, teamId } = createInvitationSchema.parse(req.body);
      const team = await ownTeam(teamId, user.id);

      // BR-11: never invite someone who already has a team or an account (no duplicate accounts, BR-14).
      const existing = await prisma.user.findUnique({ where: { email }, include: { membership: true } });
      if (existing?.membership) {
        throw new AlreadyInTeamError();
      }
      if (existing && (existing.status === "ACTIVE" || existing.role !== Role.STUDENT)) {
        throw new AccountExistsError();
      }

      // BR-10: university domain only.
      if (!isUniversityEmail(email, universityDomain)) {
        throw new EmailDomainError(`Email must be under @${universityDomain}`);
      }

      // BR-12: membership is locked once the Team has a Submission.
      if ((await prisma.submission.count({ where: { teamId: team.id } })) > 0) {
        throw new MembershipLockedError();
      }

      const now = clock.now();
      const token = generateInvitationToken();
      const invitation = await prisma.$transaction(async (tx) => {
        // BR-09: a new invitation for this email replaces (revokes) any earlier pending one. Already-expired
        // rows are left alone so the audit log keeps showing them as EXPIRED (PR #70 review).
        await tx.invitation.updateMany({
          where: { email, status: InvitationStatus.PENDING, expiresAt: { gt: now } },
          data: { status: InvitationStatus.REVOKED, revokedAt: now },
        });
        return tx.invitation.create({
          data: {
            email,
            name,
            teamId: team.id,
            tokenHash: hashInvitationToken(token),
            status: InvitationStatus.PENDING,
            expiresAt: invitationExpiry(now),
            createdById: user.id,
            createdAt: now,
          },
          include: { team: { select: { name: true } } },
        });
      });

      // The plaintext token leaves the server only here, once (copyable activation link, D-05).
      return res.status(201).json({
        invitation: serializeInvitation(invitation, now),
        activationPath: `/activate?token=${token}`,
      });
    } catch (err) {
      next(err);
    }
  });

  // GET /api/invitations[?teamId=] — the caller's Teams' invitations, newest first (never the token)
  router.get("/", async (req: Request, res: Response, next: NextFunction) => {
    try {
      const user = requireSupervisor(req);
      const teamId = typeof req.query.teamId === "string" && req.query.teamId ? req.query.teamId : undefined;
      if (teamId) {
        await ownTeam(teamId, user.id);
      }
      const invitations = await prisma.invitation.findMany({
        where: { team: { supervisorId: user.id }, ...(teamId ? { teamId } : {}) },
        orderBy: { createdAt: "desc" },
        include: { team: { select: { name: true } } },
      });
      const now = clock.now();
      return res.status(200).json({ invitations: invitations.map((i) => serializeInvitation(i, now)) });
    } catch (err) {
      next(err);
    }
  });

  // DELETE /api/invitations/:id — revoke a pending invitation (FR-05)
  router.delete("/:id", async (req: Request, res: Response, next: NextFunction) => {
    try {
      const user = requireSupervisor(req);
      const invitation = await prisma.invitation.findUnique({
        where: { id: req.params.id },
        include: { team: { select: { name: true, supervisorId: true } } },
      });
      if (!invitation || invitation.team.supervisorId !== user.id) {
        throw new NotFoundError("Invitation not found");
      }

      const now = clock.now();
      if (invitationDisplayStatus(invitation.status, invitation.expiresAt, now) !== "PENDING") {
        throw new InvitationNotPendingError();
      }
      // Conditional update: a concurrent activation/revoke wins cleanly.
      const updated = await prisma.invitation.updateMany({
        where: { id: invitation.id, status: InvitationStatus.PENDING },
        data: { status: InvitationStatus.REVOKED, revokedAt: now },
      });
      if (updated.count !== 1) {
        throw new InvitationNotPendingError();
      }

      const revoked = await prisma.invitation.findUniqueOrThrow({
        where: { id: invitation.id },
        include: { team: { select: { name: true } } },
      });
      return res.status(200).json({ invitation: serializeInvitation(revoked, now) });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
