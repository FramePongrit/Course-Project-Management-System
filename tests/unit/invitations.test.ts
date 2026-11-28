import { describe, it, expect } from "vitest";
import * as inv from "../../src/services/invitations";

type Mod = {
  isUniversityEmail: (email: string, domain: string) => boolean;
  invitationDisplayStatus: (status: string, expiresAt: Date, now: Date) => string;
  invitationExpiry: (createdAt: Date) => Date;
};

describe("F-09 invitation rules (BR-09, BR-10)", () => {
  const m = inv as unknown as Mod;

  it("TEST-09-02 (Unit): BR-10 exact university domain, case-insensitive", () => {
    const d = "student.university.ac.th";
    expect(m.isUniversityEmail("a@student.university.ac.th", d)).toBe(true);
    expect(m.isUniversityEmail("A@STUDENT.University.ac.th", d)).toBe(true);
    expect(m.isUniversityEmail("a@gmail.com", d)).toBe(false);
    expect(m.isUniversityEmail("a@student.university.ac.th.evil.com", d)).toBe(false);
    expect(m.isUniversityEmail("a@evil-student.university.ac.th", d)).toBe(false);
    expect(m.isUniversityEmail("a@x.student.university.ac.th", d)).toBe(false);
  });

  it("TEST-09-08 (Unit): BR-09 expiry is 48 h; EXPIRED is derived at/after expiresAt", () => {
    const created = new Date("2026-12-05T03:00:00.000Z");
    const exp = m.invitationExpiry(created);
    expect(exp.toISOString()).toBe("2026-12-07T03:00:00.000Z");
    expect(m.invitationDisplayStatus("PENDING", exp, new Date(exp.getTime() - 1))).toBe("PENDING");
    expect(m.invitationDisplayStatus("PENDING", exp, exp)).toBe("EXPIRED");
    expect(m.invitationDisplayStatus("ACCEPTED", exp, new Date(exp.getTime() + 1))).toBe("ACCEPTED");
    expect(m.invitationDisplayStatus("REVOKED", exp, created)).toBe("REVOKED");
  });
});
