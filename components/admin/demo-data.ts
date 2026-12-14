import type { OverviewMetrics } from "@/lib/admin/overview";
import { getAdminAiRateLimitDefaults } from "@/lib/admin/settings";

function days(n: number) {
  const out: { date: string; count: number }[] = [];
  const now = new Date("2026-12-10T12:00:00.000Z");
  for (let i = n - 1; i >= 0; i -= 1) {
    const d = new Date(now.getTime() - i * 86400000);
    out.push({
      date: d.toISOString().slice(0, 10),
      count: (i * 3) % 7,
    });
  }
  return out;
}

export const DEMO_OVERVIEW: OverviewMetrics = {
  totalUsers: 128,
  activeUsers7d: 42,
  activeUsers30d: 97,
  tasksCreated30d: 1540,
  tasksCompleted30d: 980,
  aiRequests30d: 3120,
  aiTokens30d: 4_820_000,
  aiCostUsd30d: "$18.42",
  aiCostMicroUsd30d: 18_420_000,
  errorRate30d: 0.024,
  signupsByDay: days(30),
  aiByDay: days(30).map((d) => ({
    date: d.date,
    requests: d.count * 12 + 4,
    tokens: d.count * 8000,
    costMicroUsd: d.count * 40_000,
    costUsd: `$${((d.count * 40_000) / 1_000_000).toFixed(2)}`,
    errors: d.count % 3,
  })),
};

export const DEMO_ACTIVITY = {
  activity: {
    calls: [
      {
        id: "1",
        feature: "plan_day" as const,
        model: "gemini-3.5-flash-lite",
        status: "success" as const,
        latencyMs: 842,
        inputTokens: 1200,
        outputTokens: 400,
        costMicroUsd: 12_000,
        costUsd: "$0.0120",
        createdAt: "2026-12-10T10:15:00.000Z",
        user: {
          userId: "u1",
          email: "ada@example.com",
          name: "Ada",
        },
      },
      {
        id: "2",
        feature: "search" as const,
        model: "gemini-3.5-flash-lite",
        status: "rate_limited" as const,
        latencyMs: 120,
        inputTokens: 200,
        outputTokens: 0,
        costMicroUsd: 0,
        costUsd: "$0.00",
        createdAt: "2026-12-10T09:50:00.000Z",
        user: {
          userId: "u2",
          email: "lin@example.com",
          name: "Lin",
        },
      },
      {
        id: "3",
        feature: "weekly_review" as const,
        model: "gemini-3.5-flash-lite",
        status: "error" as const,
        latencyMs: 2100,
        inputTokens: 3000,
        outputTokens: 0,
        costMicroUsd: 9000,
        costUsd: "$0.0090",
        createdAt: "2026-12-09T18:02:00.000Z",
        user: {
          userId: "u1",
          email: "ada@example.com",
          name: "Ada",
        },
      },
    ],
    total: 3,
    limit: 25,
    offset: 0,
  },
  stats: {
    windowDays: 30,
    users: 18,
    overall: {
      count: 3120,
      errorRate: 0.024,
      p50LatencyMs: 640,
      p95LatencyMs: 2100,
      totalTokens: 4_820_000,
      totalCostMicroUsd: 18_420_000,
    },
  },
  topUsers: [
    {
      userId: "u1",
      email: "ada@example.com",
      name: "Ada",
      requests: 420,
      tokens: 900_000,
      costUsd: "$4.10",
    },
    {
      userId: "u2",
      email: "lin@example.com",
      name: "Lin",
      requests: 210,
      tokens: 410_000,
      costUsd: "$1.80",
    },
  ],
};

export const DEMO_USERS = {
  users: [
    {
      id: "u1",
      name: "Ada Lovelace",
      email: "ada@example.com",
      role: "admin",
      emailVerified: true,
      banned: false,
      banReason: null,
      banExpires: null,
      createdAt: "2026-01-02T00:00:00.000Z",
      plan: "pro",
      taskCount: 84,
      aiRequestCount: 420,
      aiCostUsd: "$4.10",
      lastActiveAt: "2026-12-10T11:00:00.000Z",
    },
    {
      id: "u2",
      name: "Lin Chen",
      email: "lin@example.com",
      role: "user",
      emailVerified: true,
      banned: false,
      banReason: null,
      banExpires: null,
      createdAt: "2026-03-14T00:00:00.000Z",
      plan: "free",
      taskCount: 33,
      aiRequestCount: 210,
      aiCostUsd: "$1.80",
      lastActiveAt: "2026-12-09T16:20:00.000Z",
    },
    {
      id: "u3",
      name: "Sam Rivera",
      email: "sam@example.com",
      role: "user",
      emailVerified: false,
      banned: true,
      banReason: "Abuse of AI quota",
      banExpires: null,
      createdAt: "2026-06-01T00:00:00.000Z",
      plan: "free",
      taskCount: 2,
      aiRequestCount: 90,
      aiCostUsd: "$0.40",
      lastActiveAt: "2026-11-01T08:00:00.000Z",
    },
    {
      id: "u4",
      name: "Jordan Lee",
      email: "jordan@example.com",
      role: "admin",
      emailVerified: true,
      banned: false,
      banReason: null,
      banExpires: null,
      createdAt: "2026-02-20T00:00:00.000Z",
      plan: "pro",
      taskCount: 51,
      aiRequestCount: 180,
      aiCostUsd: "$2.20",
      lastActiveAt: "2026-12-10T08:30:00.000Z",
    },
  ],
  total: 4,
  limit: 50,
  offset: 0,
};

export const DEMO_USAGE = {
  month: "2026-12",
  byUser: [
    {
      userId: "u1",
      email: "ada@example.com",
      name: "Ada",
      plan: "pro",
      creditsUsed: 420,
      costMicroUsd: 4_100_000,
      costUsd: "$4.10",
      callCount: 180,
    },
    {
      userId: "u2",
      email: "lin@example.com",
      name: "Lin",
      plan: "free",
      creditsUsed: 210,
      costMicroUsd: 1_800_000,
      costUsd: "$1.80",
      callCount: 95,
    },
  ],
  byFeature: [
    {
      feature: "plan_day",
      calls: 120,
      credits: 240,
      costMicroUsd: 2_000_000,
      costUsd: "$2.00",
    },
    {
      feature: "search",
      calls: 400,
      credits: 40,
      costMicroUsd: 200_000,
      costUsd: "$0.20",
    },
  ],
  byModel: [
    {
      model: "gemini-3.8-flash",
      calls: 280,
      credits: 560,
      costMicroUsd: 5_000_000,
      costUsd: "$5.00",
    },
    {
      model: "gemini-embedding-001",
      calls: 500,
      credits: 50,
      costMicroUsd: 300_000,
      costUsd: "$0.30",
    },
  ],
  totals: {
    creditsUsed: 630,
    costMicroUsd: 5_900_000,
    costUsd: "$5.90",
    callCount: 275,
    users: 2,
  },
  freeTierToday: {
    pacificDay: "2026-12-14",
    resetsAt: "2026-12-15T08:00:00.000Z",
    byModel: [
      {
        model: "gemini-3.8-flash",
        calls: 4,
        projectRpd: 20,
        guardLimit: 18,
        rpm: 5,
        rpmGuardLimit: 4,
        tpm: 250_000,
        tpmGuardLimit: 200_000,
      },
      {
        model: "gemini-3.5-flash-lite",
        calls: 120,
        projectRpd: 500,
        guardLimit: 450,
        rpm: 15,
        rpmGuardLimit: 12,
        tpm: 250_000,
        tpmGuardLimit: 200_000,
      },
      {
        model: "gemini-embedding-001",
        calls: 88,
        projectRpd: 1000,
        guardLimit: 900,
        rpm: 100,
        rpmGuardLimit: 80,
        tpm: 30_000,
        tpmGuardLimit: 24_000,
      },
    ],
    topUsers: [
      {
        userId: "u2",
        email: "lin@example.com",
        name: "Lin",
        calls: 12,
      },
      {
        userId: "u1",
        email: "ada@example.com",
        name: "Ada",
        calls: 9,
      },
    ],
  },
};

export const DEMO_SETTINGS = {
  aiRateLimits: getAdminAiRateLimitDefaults(),
};

export const DEMO_AUDIT = {
  entries: [
    {
      id: "audit_1",
      actorEmail: "ada@example.com",
      action: "set_role",
      targetEmail: "lin@example.com",
      metadata: { from: "user", to: "admin" },
      createdAt: "2026-12-10T11:00:00.000Z",
    },
    {
      id: "audit_2",
      actorEmail: "ada@example.com",
      action: "ban",
      targetEmail: "sam@example.com",
      metadata: { reason: "Abuse of AI quota", expiresAt: null },
      createdAt: "2026-12-09T16:40:00.000Z",
    },
    {
      id: "audit_3",
      actorEmail: "ada@example.com",
      action: "revoke_sessions",
      targetEmail: "lin@example.com",
      metadata: null,
      createdAt: "2026-12-08T09:12:00.000Z",
    },
    {
      id: "audit_4",
      actorEmail: "ada@example.com",
      action: "resend_verification",
      targetEmail: "sam@example.com",
      metadata: null,
      createdAt: "2026-12-07T14:05:00.000Z",
    },
  ],
  total: 4,
};
