import { test, expect } from "@playwright/test";
import http from "http";
import { AddressInfo } from "net";
import { PrismaClient } from "@prisma/client";
import { createApp } from "../../src/app";
import { DEMO_PASSWORD } from "../helpers/demo";

/**
 * TEST-E2E-04 (Sprint 3, F-15 S3, #80): Supervisor edits an unlocked Milestone (persisted after reload),
 * deletes another one (gone from the Project), and sees a submitted Milestone as Locked with no
 * Edit/Delete controls (AC-15-01, AC-15-02, AC-15-03 in the UI).
 */
test.describe("Sprint 3 UI / E2E journeys", () => {
  const prisma = new PrismaClient();
  let server: http.Server;
  let baseUrl: string;
  const ids = { project: "", editable: "", deletable: "", locked: "" };
  const stamp = Date.now();

  test.beforeAll(async () => {
    const app = createApp({ prisma });
    server = http.createServer(app);
    await new Promise<void>((resolve) => server.listen(0, resolve));
    baseUrl = `http://localhost:${(server.address() as AddressInfo).port}`;

    // A fresh Team + Project for Dr. Ann (never touches seeded data used by other suites).
    const ann = await prisma.user.findUniqueOrThrow({ where: { email: "dr.ann@university.ac.th" } });
    const team = await prisma.team.create({ data: { name: `E2E F15 Team ${stamp}`, supervisorId: ann.id } });
    const project = await prisma.project.create({
      data: { name: `E2E F15 Project ${stamp}`, description: "F-15 E2E journey", teamId: team.id },
    });
    ids.project = project.id;
    const student = await prisma.user.create({
      data: { email: `e2e-f15-${stamp}@student.university.ac.th`, name: "E2E F15 Student", role: "STUDENT" },
    });
    await prisma.membership.create({ data: { userId: student.id, teamId: team.id } });

    const deadline = new Date(Date.now() + 7 * 24 * 3_600_000);
    const mk = (name: string) =>
      prisma.milestone.create({
        data: { projectId: project.id, name, description: "F-15 E2E", deadline, createdById: ann.id },
      });
    ids.editable = (await mk("F15 Editable")).id;
    ids.deletable = (await mk("F15 Deletable")).id;
    ids.locked = (await mk("F15 Locked")).id;
    const now = new Date();
    await prisma.submission.create({
      data: {
        milestoneId: ids.locked,
        teamId: team.id,
        title: "Locked submission",
        description: "",
        link: "https://example.com/f15",
        firstSubmittedById: student.id,
        firstSubmittedAt: now,
        lastUpdatedById: student.id,
        lastUpdatedAt: now,
      },
    });
  });

  test.afterAll(async () => {
    if (server) await new Promise<void>((resolve) => server.close(() => resolve()));
    await prisma.$disconnect();
  });

  test("TEST-E2E-04: Supervisor edits and deletes unlocked milestones; a submitted one is shown as Locked (AC-15-01..03)", async ({ page }) => {
    await page.goto(`${baseUrl}/login`);
    await page.fill("#email", "dr.ann@university.ac.th");
    await page.fill("#password", DEMO_PASSWORD);
    await page.click('button[type="submit"]');
    await expect(page).toHaveURL(`${baseUrl}/projects`);

    // Edit: rename + grace period, then reload to prove it was persisted
    await page.goto(`${baseUrl}/supervisor/milestones/${ids.editable}`);
    await page.click('button:has-text("Edit milestone")');
    await expect(page.locator("#editName")).toHaveValue("F15 Editable");
    await page.fill("#editName", "F15 Edited name");
    await page.fill("#editGrace", "24");
    await page.click('button:has-text("Save changes")');
    await expect(page.locator(".alert-success")).toHaveText("Milestone updated.");
    await page.reload();
    await expect(page.locator("h1.title")).toHaveText("F15 Edited name");
    await expect(page.getByText("Submission cutoff (+24h)")).toBeVisible();

    // Delete with confirmation: back on the Project page and the milestone is gone
    await page.goto(`${baseUrl}/supervisor/milestones/${ids.deletable}`);
    page.once("dialog", (d) => d.accept());
    await page.click('button:has-text("Delete milestone")');
    await expect(page).toHaveURL(`${baseUrl}/projects/${ids.project}`);
    await expect(page.getByText("F15 Edited name")).toBeVisible();
    await expect(page.getByText("F15 Deletable")).toHaveCount(0);

    // Locked: a submitted milestone has no Edit/Delete controls (BR-08)
    await page.goto(`${baseUrl}/supervisor/milestones/${ids.locked}`);
    await expect(page.locator('[data-testid="milestone-locked"]')).toContainText("Locked — the team has submitted");
    await expect(page.locator('button:has-text("Edit milestone")')).toHaveCount(0);
    await expect(page.locator('button:has-text("Delete milestone")')).toHaveCount(0);
  });
});
