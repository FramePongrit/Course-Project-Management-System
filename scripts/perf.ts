import "dotenv/config";
import http from "http";
import { AddressInfo } from "net";
import { performance } from "perf_hooks";
import { PrismaClient } from "@prisma/client";
import { createApp } from "../src/app";

/**
 * F-R3 Performance measurement script (NFR-05, AC-R-05 / TEST-R-05). Issue #85.
 *
 * Measures read-endpoint latencies (100 sequential requests each, after 5 warmup requests)
 * on seeded data against the NFR-05 target: p95 < 300 ms.
 *
 * Usage:
 *   npm run perf                       # boots an in-process Express server against DATABASE_URL
 *   BASE_URL=http://localhost:3000 npm run perf   # measures an already-running server
 *   PERF_REQUESTS=100 npm run perf     # override request count per endpoint (default 100)
 */

export const P95_TARGET_MS = 300;
const WARMUP_REQUESTS = 5;

export interface LatencyStats {
  count: number;
  minMs: number;
  p50Ms: number;
  p95Ms: number;
  maxMs: number;
  pass: boolean;
}

/** Nearest-rank percentile (p in 0..100) on a non-empty array of durations in ms. */
export function percentile(samples: number[], p: number): number {
  if (samples.length === 0) {
    throw new Error("Cannot compute percentile of empty sample set");
  }
  const sorted = [...samples].sort((a, b) => a - b);
  const rank = Math.ceil((p / 100) * sorted.length);
  const idx = Math.min(Math.max(rank - 1, 0), sorted.length - 1);
  return sorted[idx];
}

export function summarizeLatencies(samples: number[], targetP95Ms = P95_TARGET_MS): LatencyStats {
  const sorted = [...samples].sort((a, b) => a - b);
  const p95Ms = percentile(sorted, 95);
  return {
    count: sorted.length,
    minMs: sorted[0],
    p50Ms: percentile(sorted, 50),
    p95Ms,
    maxMs: sorted[sorted.length - 1],
    pass: p95Ms < targetP95Ms,
  };
}

function fmt(ms: number): string {
  return ms.toFixed(1);
}

async function measureEndpoint(
  baseUrl: string,
  path: string,
  cookie: string,
  requests: number
): Promise<LatencyStats> {
  const url = `${baseUrl}${path}`;
  const headers = { Cookie: cookie };

  for (let i = 0; i < WARMUP_REQUESTS; i++) {
    const res = await fetch(url, { headers });
    if (res.status !== 200) {
      throw new Error(`Warmup GET ${path} returned ${res.status}`);
    }
    await res.text();
  }

  const samples: number[] = [];
  for (let i = 0; i < requests; i++) {
    const start = performance.now();
    const res = await fetch(url, { headers });
    await res.text();
    const elapsed = performance.now() - start;
    if (res.status !== 200) {
      throw new Error(`GET ${path} returned ${res.status} on request #${i + 1}`);
    }
    samples.push(elapsed);
  }

  return summarizeLatencies(samples);
}

async function main() {
  const requests = Number(process.env.PERF_REQUESTS || 100);
  const password = process.env.DEMO_USER_PASSWORD;
  if (!password) {
    throw new Error("DEMO_USER_PASSWORD must be set in .env or the environment to run scripts/perf.ts");
  }

  let prisma: PrismaClient | null = null;
  let server: http.Server | null = null;
  let baseUrl = (process.env.BASE_URL || "").replace(/\/+$/, "");

  try {
    if (!baseUrl) {
      prisma = new PrismaClient();
      const app = createApp({ prisma });
      server = http.createServer(app);
      await new Promise<void>((resolve) => server!.listen(0, resolve));
      const port = (server.address() as AddressInfo).port;
      baseUrl = `http://127.0.0.1:${port}`;
    }

    // Authenticate as seeded Supervisor Prof. Somchai
    const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "prof.somchai@university.ac.th", password }),
    });
    if (loginRes.status !== 200) {
      throw new Error(`Login failed with status ${loginRes.status}`);
    }
    const setCookie = loginRes.headers.get("set-cookie");
    if (!setCookie) {
      throw new Error("Login response did not include Set-Cookie header");
    }
    const cookie = setCookie.split(";")[0];

    // Discover a seeded project and milestone dynamically
    const projRes = await fetch(`${baseUrl}/api/projects`, { headers: { Cookie: cookie } });
    const projJson = (await projRes.json()) as { projects: Array<{ id: string; name: string }> };
    const project = projJson.projects[0];
    if (!project) {
      throw new Error("No seeded project found for prof.somchai@university.ac.th");
    }

    const progRes = await fetch(`${baseUrl}/api/projects/${project.id}/progress`, {
      headers: { Cookie: cookie },
    });
    const progJson = (await progRes.json()) as {
      milestones: Array<{ id: string; name: string; status: string }>;
    };
    // Pick a milestone that actually has a submission/revisions (not Open or Missed)
    // so GET /revisions exercises the real query path instead of returning [] early.
    const milestone =
      progJson.milestones.find((m) => m.status !== "Open" && m.status !== "Missed") ??
      progJson.milestones[0];
    if (!milestone) {
      throw new Error(`No seeded milestone found in project ${project.id}`);
    }

    const targets = [
      { label: "GET /api/projects/:id/progress", path: `/api/projects/${project.id}/progress` },
      { label: "GET /api/board", path: "/api/board" },
      { label: "GET /api/board/summary", path: "/api/board/summary" },
      { label: "GET /api/milestones/:id/revisions", path: `/api/milestones/${milestone.id}/revisions` },
    ];

    console.log(`NFR-05 Performance Benchmark — ${requests} requests/endpoint (warmup: ${WARMUP_REQUESTS})`);
    console.log(`Target: ${baseUrl} · p95 threshold: < ${P95_TARGET_MS} ms`);
    console.log(`Project: "${project.name}" · Revisions milestone: "${milestone.name}" (${milestone.status})\n`);
    console.log("| Endpoint | N | min (ms) | p50 (ms) | p95 (ms) | max (ms) | NFR-05 (< 300 ms) |");
    console.log("|----------|--:|---------:|---------:|---------:|---------:|:-----------------:|");

    let allPass = true;
    for (const t of targets) {
      const stats = await measureEndpoint(baseUrl, t.path, cookie, requests);
      if (!stats.pass) allPass = false;
      console.log(
        `| \`${t.label}\` | ${stats.count} | ${fmt(stats.minMs)} | ${fmt(stats.p50Ms)} | **${fmt(stats.p95Ms)}** | ${fmt(stats.maxMs)} | ${stats.pass ? "PASS" : "FAIL"} |`
      );
    }

    if (!allPass) {
      console.error(`\nFAIL: one or more endpoints exceeded p95 < ${P95_TARGET_MS} ms.`);
      process.exitCode = 1;
    } else {
      console.log(`\nPASS: all endpoints met p95 < ${P95_TARGET_MS} ms.`);
    }
  } finally {
    if (server) {
      await new Promise<void>((resolve) => server!.close(() => resolve()));
    }
    if (prisma) {
      await prisma.$disconnect();
    }
  }
}

const isMain = (process.argv[1] || "").replace(/\\/g, "/").endsWith("scripts/perf.ts");
if (isMain) {
  main().catch((err) => {
    console.error("Performance benchmark failed:", err);
    process.exit(1);
  });
}
