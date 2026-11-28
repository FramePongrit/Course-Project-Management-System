import { test, expect } from "@playwright/test";
import http from "http";
import { AddressInfo } from "net";
import { PrismaClient } from "@prisma/client";
import { createApp } from "../../src/app";
import { DEMO_PASSWORD } from "../helpers/demo";

/**
 * TEST-E2E-03 (Sprint 2): Supervisor invites a student → the invitee opens the activation link, sets a
 * password → logs in → sees the Team's Project (AC-09-01, AC-10-01, AC-10-02). Issue #64.
 * The Project+Team creation step (F-12) is added to this journey when F-12 lands (#65).
 */
test.describe("Sprint 2 UI / E2E journeys", () => {
  const prisma = new PrismaClient();
  let server: http.Server;
  let baseUrl: string;
  let teamName: string;
  let projectName: string;

  test.beforeAll(async () => {
    const app = createApp({ prisma });
    server = http.createServer(app);
    await new Promise<void>((resolve) => server.listen(0, resolve));
    baseUrl = `http://localhost:${(server.address() as AddressInfo).port}`;

    // A fresh Team + Project for Dr. Ann (no Submission, so Membership is not locked — BR-12).
    const ann = await prisma.user.findUniqueOrThrow({ where: { email: "dr.ann@university.ac.th" } });
    const stamp = Date.now();
    teamName = `E2E Team ${stamp}`;
    projectName = `E2E Project ${stamp}`;
    const team = await prisma.team.create({ data: { name: teamName, supervisorId: ann.id } });
    await prisma.project.create({ data: { name: projectName, description: "Sprint 2 E2E journey", teamId: team.id } });
  });

  test.afterAll(async () => {
    if (server) await new Promise<void>((resolve) => server.close(() => resolve()));
    await prisma.$disconnect();
  });

  test("TEST-E2E-03: Supervisor invites -> student activates via the link -> logs in and sees the Project (AC-09-01, AC-10-01, AC-10-02)", async ({ page }) => {
    const email = `e2e-${Date.now()}@student.university.ac.th`;
    const password = "E2e-Passw0rd!";

    // Supervisor creates the invitation and reads the one-time activation link
    await page.goto(`${baseUrl}/login`);
    await page.fill("#email", "dr.ann@university.ac.th");
    await page.fill("#password", DEMO_PASSWORD);
    await page.click('button[type="submit"]');
    await expect(page).toHaveURL(`${baseUrl}/projects`);

    await page.click("nav >> text=Invitations");
    await expect(page).toHaveURL(`${baseUrl}/invitations`);
    await page.selectOption("#inviteTeam", { label: teamName });
    await page.fill("#inviteName", "E2E Invitee");
    await page.fill("#inviteEmail", email);
    await page.click('button:has-text("Create invitation")');

    const linkBox = page.locator('[data-testid="activation-link"] input');
    await expect(linkBox).toHaveValue(/\/activate\?token=/);
    const link = await linkBox.inputValue();
    const row = page.locator("tr", { hasText: email });
    await expect(row.locator(".status-badge")).toHaveText("PENDING");

    await page.click('button:has-text("Logout")');
    await expect(page).toHaveURL(`${baseUrl}/login`);

    // Invitee activates the account through the link (no login required)
    await page.goto(link);
    await page.fill("#password", password);
    await page.fill("#confirm", password);
    await page.click('button:has-text("Activate account")');
    await expect(page.locator('[data-testid="activation-success"]')).toContainText(email);

    // Invitee logs in and sees the Team's Project (Membership persisted)
    await page.goto(`${baseUrl}/login`);
    await page.fill("#email", email);
    await page.fill("#password", password);
    await page.click('button[type="submit"]');
    await expect(page).toHaveURL(`${baseUrl}/dashboard`);
    await expect(page.locator("h1.title", { hasText: projectName })).toBeVisible();

    // The same link cannot be used twice (BR-09)
    await page.click('button:has-text("Logout")');
    await page.goto(link);
    await page.fill("#password", password);
    await page.fill("#confirm", password);
    await page.click('button:has-text("Activate account")');
    await expect(page.locator(".alert-danger")).toContainText(/invalid or has expired/i);
  });
});
