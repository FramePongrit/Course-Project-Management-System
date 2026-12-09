import { test, expect } from "@playwright/test";
import http from "http";
import fs from "fs";
import path from "path";
import { AddressInfo } from "net";
import bcrypt from "bcryptjs";
import { PrismaClient, Role, UserStatus } from "@prisma/client";
import { createApp } from "../../src/app";
import { DEMO_PASSWORD } from "../helpers/demo";

/**
 * F-R4 (AC-R-04 / TEST-R-04, #86):
 * Opens all 10 client pages at 375px mobile width, asserts no horizontal overflow
 * (scrollWidth <= clientWidth), captures screenshots into docs/final/ui-states/,
 * and verifies at least one empty state and one error state.
 */
test.describe("F-R4 UI states & 375px mobile layout (AC-R-04 / TEST-R-04)", () => {
  test.use({ viewport: { width: 375, height: 812 } });

  const prisma = new PrismaClient();
  const outDir = path.join(process.cwd(), "docs", "final", "ui-states");
  let server: http.Server;
  let baseUrl: string;
  let projectId = "";
  let milestoneId = "";
  let emptySupEmail = "";

  test.beforeAll(async () => {
    fs.mkdirSync(outDir, { recursive: true });
    const app = createApp({ prisma });
    server = http.createServer(app);
    await new Promise<void>((resolve) => server.listen(0, resolve));
    baseUrl = `http://localhost:${(server.address() as AddressInfo).port}`;

    const project = await prisma.project.findFirstOrThrow({
      where: { name: "Course Project Management System" },
      include: { milestones: { orderBy: { deadline: "asc" } } },
    });
    projectId = project.id;
    milestoneId = project.milestones[0].id;

    // Isolated supervisor with 0 projects for the empty-state check
    emptySupEmail = `fr4-empty-${Date.now()}@university.ac.th`;
    await prisma.user.create({
      data: {
        email: emptySupEmail,
        name: "FR4 Empty Supervisor",
        role: Role.SUPERVISOR,
        status: UserStatus.ACTIVE,
        passwordHash: await bcrypt.hash(DEMO_PASSWORD, 10),
      },
    });
  });

  test.afterAll(async () => {
    if (server) await new Promise<void>((resolve) => server.close(() => resolve()));
    await prisma.$disconnect();
  });

  async function check375AndCapture(page: import("@playwright/test").Page, filename: string) {
    const overflow = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
    }));
    expect(overflow.scrollWidth, `${filename}: scrollWidth <= clientWidth at 375px`).toBeLessThanOrEqual(
      overflow.clientWidth
    );
    await page.screenshot({ path: path.join(outDir, filename), fullPage: true });
  }

  test("TEST-R-04: all 10 pages have no horizontal overflow at 375px + empty & error states", async ({ page }) => {
    // 1. Login (/login)
    await page.goto(`${baseUrl}/login`);
    await expect(page.locator("#email")).toBeVisible();
    await check375AndCapture(page, "01-login-375.png");

    // 2. Activate (/activate without token -> invalid link guidance)
    await page.goto(`${baseUrl}/activate`);
    await expect(page.locator("h1.title")).toBeVisible();
    await check375AndCapture(page, "02-activate-375.png");

    // Sign in as Student (Alice)
    await page.goto(`${baseUrl}/login`);
    await page.fill("#email", "alice@student.university.ac.th");
    await page.fill("#password", DEMO_PASSWORD);
    await page.click('button[type="submit"]');
    await expect(page).toHaveURL(`${baseUrl}/dashboard`);

    // 3. Student Dashboard (/dashboard)
    await expect(page.locator("h1.title")).toBeVisible();
    await check375AndCapture(page, "03-student-dashboard-375.png");

    // 4. Student Milestone Detail (/milestones/:id)
    await page.goto(`${baseUrl}/milestones/${milestoneId}`);
    await expect(page.locator("h1.title")).toBeVisible();
    await check375AndCapture(page, "04-student-milestone-375.png");

    // Error state: unknown milestone id -> "Milestone not found"
    await page.goto(`${baseUrl}/milestones/nonexistent-id-fr4`);
    await expect(page.locator(".alert-danger")).toContainText("Milestone not found");
    await check375AndCapture(page, "11-error-milestone-not-found-375.png");

    // Sign out & sign in as Supervisor (Prof. Somchai)
    await page.click('button:has-text("Logout")');
    await expect(page).toHaveURL(`${baseUrl}/login`);
    await page.fill("#email", "prof.somchai@university.ac.th");
    await page.fill("#password", DEMO_PASSWORD);
    await page.click('button[type="submit"]');
    await expect(page).toHaveURL(`${baseUrl}/projects`);

    // 5. Supervisor Projects (/projects)
    await expect(page.locator("h1.title")).toBeVisible();
    await check375AndCapture(page, "05-supervisor-projects-375.png");

    // 6. Supervisor Project Detail (/projects/:id)
    await page.goto(`${baseUrl}/projects/${projectId}`);
    await expect(page.locator("h1.title")).toBeVisible();
    await check375AndCapture(page, "06-supervisor-project-detail-375.png");

    // 7. Supervisor Milestone Detail (/supervisor/milestones/:id)
    await page.goto(`${baseUrl}/supervisor/milestones/${milestoneId}`);
    await expect(page.locator("h1.title")).toBeVisible();
    await check375AndCapture(page, "07-supervisor-milestone-375.png");

    // 8. Supervisor Teams (/teams)
    await page.goto(`${baseUrl}/teams`);
    await expect(page.locator("h1.title")).toBeVisible();
    await check375AndCapture(page, "08-supervisor-teams-375.png");

    // 9. Supervisor Invitations (/invitations)
    await page.goto(`${baseUrl}/invitations`);
    await expect(page.locator("h1.title")).toBeVisible();
    await check375AndCapture(page, "09-supervisor-invitations-375.png");

    // 10. Supervisor Progress Board & Summary (/board)
    await page.goto(`${baseUrl}/board`);
    await expect(page.locator('[data-testid="board-summary"]')).toBeVisible();
    await check375AndCapture(page, "10-supervisor-board-375.png");

    // Empty state: supervisor with 0 projects
    await page.click('button:has-text("Logout")');
    await expect(page).toHaveURL(`${baseUrl}/login`);
    await page.fill("#email", emptySupEmail);
    await page.fill("#password", DEMO_PASSWORD);
    await page.click('button[type="submit"]');
    await expect(page).toHaveURL(`${baseUrl}/projects`);
    await expect(page.getByText(/no projects/i)).toBeVisible();
    await check375AndCapture(page, "12-empty-supervisor-projects-375.png");
  });
});
