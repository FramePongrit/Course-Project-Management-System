import crypto from "crypto";

/** BR-09: an Invitation is valid for 48 hours after it is created. */
export const INVITATION_TTL_MS = 48 * 3_600_000;

/** Default university domain when UNIVERSITY_EMAIL_DOMAIN is not set (BR-10). */
export const DEFAULT_UNIVERSITY_EMAIL_DOMAIN = "student.university.ac.th";

export type InvitationDisplayStatus = "PENDING" | "ACCEPTED" | "REVOKED" | "EXPIRED";

/** BR-10: the email's domain must be exactly the configured university domain (case-insensitive). */
export function isUniversityEmail(email: string, domain: string): boolean {
  const at = email.lastIndexOf("@");
  if (at <= 0) return false;
  return email.slice(at + 1).toLowerCase() === domain.trim().toLowerCase();
}

/** BR-09: expiresAt = createdAt + 48 h. */
export function invitationExpiry(createdAt: Date): Date {
  return new Date(createdAt.getTime() + INVITATION_TTL_MS);
}

/** BR-09: EXPIRED is derived (stored PENDING and now >= expiresAt); it is never stored. */
export function invitationDisplayStatus(status: string, expiresAt: Date, now: Date): InvitationDisplayStatus {
  if (status === "PENDING" && now.getTime() >= expiresAt.getTime()) return "EXPIRED";
  return status as InvitationDisplayStatus;
}

/** A random single-use token (256 bits, URL-safe). Only its hash is stored. */
export function generateInvitationToken(): string {
  return crypto.randomBytes(32).toString("base64url");
}

export function hashInvitationToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}
