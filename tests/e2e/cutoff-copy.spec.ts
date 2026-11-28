import { test, expect } from "@playwright/test";
import http from "http";
import { AddressInfo } from "net";
import { PrismaClient } from "@prisma/client";
import { createApp } from "../../src/app";
import { DEMO_PASSWORD } from "../helpers/demo";

/**
 * Issue #61 (CR-01 follow-up): once a Milestone with a grace period is past its submission cutoff, the
 * student and supervisor pages must name the *submission cutoff*, not the deadline (CONTEXT.md term).
 */
test.describe("#61 cutoff wording", () => {
  const prisma = new PrismaClient();
  let server: http.Server;
  let baseUrl: string;
  let milestoneId: string;

  test.beforeAll(async () => {
    server = http.createServer(createApp({ prisma }));
    await new Promise<void>((resolve) => server.listen(0, resolve));
    baseUrl = `http://localhost:${(server.address() as AddressInfo).port}`;

    const project = await prisma.project.findFirstOrThrow({ where: { name: "Course Project Management System" } });
    const somchai = await prisma.user.findUniqueOrThrow({ where: { email: "prof.somchai@university.ac.th" } });
    // Deadline 30 h ago with a 24 h grace period: the cutoff passed 6 h ago and there is no Submission (Missed).
    const m = await prisma.milestone.create({
      data: {
        projectId: project.id,
        name: `Cutoff copy ${Date.now()}`,
        description: "#61 wording check",
        deadline: new Date(Date.now() - 30 * 3_600_000),
        gracePeriodHours: 24,
        createdById: somchai.id,
      },
    });
    milestoneId = m.id;
  });

  test.afterAll(async () => {
    if (server) await new Promise<void>((resolve) => server.close(() => resolve()));
    await prisma.$disconnect();
  });

  async function login(page: import("@playwright/test").Page, email: string) {
    await page.goto(`${baseUrl}/login`);
    await page.fill("#email", email);
    await page.fill("#password", DEMO_PASSWORD);
    await page.click('button[type="submit"]');
  }

  test("TEST-61-01: student page after the cutoff names the submission cutoff", async ({ page }) => {
    await login(page, "alice@student.university.ac.th");
    await expect(page).toHaveURL(`${baseUrl}/dashboard`);
    await page.goto(`${baseUrl}/milestones/${milestoneId}`);
    const alert = page.locator(".alert", { hasText: "no longer accepted" });
    await expect(alert).toContainText("submission cutoff");
    await expect(alert).not.toContainText("deadline for this milestone has passed");
  });

  test("TEST-61-02: supervisor page for a Missed milestone names the submission cutoff", async ({ page }) => {
    await login(page, "prof.somchai@university.ac.th");
    await expect(page).toHaveURL(`${baseUrl}/projects`);
    await page.goto(`${baseUrl}/supervisor/milestones/${milestoneId}`);
    const alert = page.locator(".alert", { hasText: "(Missed)" });
    await expect(alert).toContainText("submission cutoff");
    await expect(alert).not.toContainText("passed its deadline");
  });
});
