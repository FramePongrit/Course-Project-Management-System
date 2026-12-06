import { Prisma } from "@prisma/client";

/**
 * Team-row lock shared by every write that depends on "has the Team submitted yet?":
 * - PUT submission (first Submission) — milestones.ts
 * - Milestone edit/delete, BR-08 (F-15) — milestones.ts
 * - Membership removal, BR-12 (F-13, TD-03 #84) — memberships.ts
 * Taking it first serializes these writes, so the lock check of one always sees the other's committed result.
 * FOR NO KEY UPDATE (not FOR UPDATE): it still conflicts with itself, but not with the FOR KEY SHARE that
 * foreign-key inserts referencing the Team take (e.g. Feedback, which holds the Submission lock) — FOR UPDATE
 * deadlocked a Feedback racing a save (TEST-14-05b).
 */
export async function lockTeam(tx: Prisma.TransactionClient, teamId: string): Promise<void> {
  await tx.$queryRaw`SELECT "id" FROM "Team" WHERE "id" = ${teamId} FOR NO KEY UPDATE`;
}
