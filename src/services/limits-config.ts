/**
 * @file limits-config.ts
 * @description Central, Redis-backed usage limits & guardrails.
 *
 * All per-person caps live here. Code ships with safe DEFAULT_LIMITS, but the
 * effective values are read from a single Redis config doc (`config:limits`),
 * so an operator can tune limits at runtime without a redeploy.
 *
 * Daily-quota resources (e.g. chats) use a per-user/per-day counter key.
 */

"use server";

import { redis } from "@/lib/upstash";

export interface Limits {
  /** Max skill tracks (distinct roles) a single user may keep at once. */
  skills: number;
  /** Max chat messages a user may send per day. */
  chatsPerDay: number;
  /** Max new AI tracks a user may set up per day. */
  tracksPerDay: number;
  /** Max saved links. */
  links: number;
  /** Max saved code snippets. */
  snippets: number;
  /** Max sticky notes. */
  stickyNotes: number;
  /** Max custom inspirational quotes. */
  customQuotes: number;
}

// NOTE: not exported — a "use server" module may only export async functions.
const DEFAULT_LIMITS: Limits = {
  skills: 10,
  chatsPerDay: 50,
  tracksPerDay: 100,
  links: 200,
  snippets: 100,
  stickyNotes: 10,
  customQuotes: 50,
};

const CONFIG_KEY = "config:limits";

const dateKey = () => new Date().toISOString().split("T")[0];
const usageKey = (userId: string, name: string) =>
  `config:usage:${userId}:${name}:${dateKey()}`;

/**
 * Effective limits = DEFAULT_LIMITS overlaid with any Redis overrides.
 */
export async function getLimits(): Promise<Limits> {
  const overrides = (await redis.get<Partial<Limits>>(CONFIG_KEY)) || {};
  return { ...DEFAULT_LIMITS, ...overrides };
}

/**
 * Persist a partial override of the limits config.
 */
export async function setLimits(partial: Partial<Limits>): Promise<Limits> {
  const current = (await redis.get<Partial<Limits>>(CONFIG_KEY)) || {};
  const merged = { ...current, ...partial };
  await redis.set(CONFIG_KEY, merged);
  return { ...DEFAULT_LIMITS, ...merged };
}

export async function getLimit(name: keyof Limits): Promise<number> {
  const limits = await getLimits();
  return limits[name];
}

export interface LimitCheck {
  allowed: boolean;
  limit: number;
  remaining: number;
  message?: string;
}

const LABELS: Record<keyof Limits, string> = {
  skills: "skill tracks",
  chatsPerDay: "chat messages today",
  tracksPerDay: "track setups today",
  links: "saved links",
  snippets: "code snippets",
  stickyNotes: "sticky notes",
  customQuotes: "custom quotes",
};

/**
 * Check whether one more item of `name` is allowed given the current count.
 * Returns a friendly markdown message when the cap is reached.
 */
export async function checkLimit(
  currentCount: number,
  name: keyof Limits
): Promise<LimitCheck> {
  const limit = await getLimit(name);
  const remaining = Math.max(0, limit - currentCount);
  const allowed = currentCount < limit;
  return {
    allowed,
    limit,
    remaining,
    message: allowed
      ? undefined
      : `### 🛑 Limit Reached\n\nYou've hit your cap of **${limit} ${LABELS[name]}**. Remove some before adding more — limits keep things fast and fair for everyone.`,
  };
}

/**
 * Consume one unit of a daily-quota resource (e.g. chats). Atomically
 * increments the per-user/per-day counter, sets a 24h TTL on first use,
 * and reports whether the action is within the cap.
 */
export async function consumeDailyQuota(
  userId: string,
  name: keyof Limits
): Promise<LimitCheck> {
  const limit = await getLimit(name);
  const key = usageKey(userId, name);
  const count = await redis.incr(key);
  if (count === 1) await redis.expire(key, 86400);
  const allowed = count <= limit;
  const remaining = Math.max(0, limit - count);
  return {
    allowed,
    limit,
    remaining,
    message: allowed
      ? undefined
      : `### 🛑 Daily Limit Reached\n\nYou've used all **${limit} ${LABELS[name]}**. Come back tomorrow — the counter resets every 24 hours.`,
  };
}

/**
 * Chat-specific convenience wrapper — consumes one chat from the daily quota.
 */
export async function consumeChatQuota(userId: string): Promise<LimitCheck> {
  if (!userId) return { allowed: true, limit: 0, remaining: 0 };
  return consumeDailyQuota(userId, "chatsPerDay");
}

/**
 * Read current daily usage without consuming.
 */
export async function getDailyUsage(
  userId: string,
  name: keyof Limits
): Promise<{ used: number; limit: number; remaining: number }> {
  const limit = await getLimit(name);
  const used = (await redis.get<number>(usageKey(userId, name))) || 0;
  return { used, limit, remaining: Math.max(0, limit - used) };
}
