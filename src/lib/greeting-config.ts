/**
 * @file greeting-config.ts
 * @description Config for the dashboard greeting. When a user has been sitting
 * on their challenges for a while WITHOUT finishing a single one, we strike
 * through the polite greeting and throw a dramatic, savage line instead.
 *
 * Rules (tweak via GREETING_CONFIG):
 *  - Finish even ONE challenge → always greeted nicely (no roast).
 *  - Brand-new users get a grace period — no roast until their tasks have
 *    aged past `graceHours`, so first-timers are never insulted on day one.
 *  - Only judged once they have at least `minChallenges` challenges.
 */

export const GREETING_CONFIG = {
  /** Only judge once the user has at least this many challenges. */
  minChallenges: 4,
  /** Grace window (hours) after a user's first task before roasting kicks in. */
  graceHours: 24,
};

/**
 * Savage, dramatic roast lines shown in place of the greeting. The greeting
 * itself gets struck through above one of these.
 */
export const SAVAGE_GREETINGS: string[] = [
  "I refuse to wish a good afternoon to someone this allergic to finishing tasks.",
  "Greetings are earned, not given. Come back when you've actually done something.",
  "A pleasant day? For you? The tasks are gathering dust and so is your potential.",
  "I'd say good afternoon, but we both know you haven't done anything to deserve it.",
  "Behold — a to-do list longer than your attention span. Tragic.",
  "Your challenges are filing a missing-person report. Where have you been?",
  "I had a kind greeting ready. Then I saw your completion rate. Never mind.",
];

export interface GreetingState {
  /** True when the user is being roasted instead of greeted. */
  lazy: boolean;
  /** The savage line to show (only when lazy). */
  roast?: string;
}

/**
 * Extract the creation timestamp (ms epoch) embedded in a challenge id
 * (e.g. "c_1718200000000" / "ac_1718200000000_3"). Returns null if absent.
 */
function parseCreatedAt(id: string): number | null {
  const m = id?.match(/(\d{13})/);
  return m ? parseInt(m[1], 10) : null;
}

/**
 * Oldest challenge creation time across the list, or null if none parseable.
 */
export function oldestChallengeTimestamp(challenges: { id: string }[]): number | null {
  return challenges.reduce<number | null>((min, c) => {
    const t = parseCreatedAt(c.id);
    if (t === null) return min;
    return min === null || t < min ? t : min;
  }, null);
}

/**
 * Decide whether to greet politely or roast the user.
 *
 * @param completed       number of fully-completed challenges
 * @param total           total number of challenges
 * @param oldestCreatedAt ms epoch of the user's first challenge (for grace)
 * @param now             current ms epoch
 */
export function getGreetingState(
  completed: number,
  total: number,
  oldestCreatedAt: number | null,
  now: number
): GreetingState {
  // Finished at least one challenge → always be kind.
  if (completed >= 1) return { lazy: false };
  // Not enough to judge yet.
  if (total < GREETING_CONFIG.minChallenges) return { lazy: false };
  // Grace period — never roast a first-timer whose tasks are still fresh.
  if (oldestCreatedAt === null) return { lazy: false };
  const ageHours = (now - oldestCreatedAt) / 3_600_000;
  if (ageHours < GREETING_CONFIG.graceHours) return { lazy: false };
  // Officially lazy. Rotate the roast deterministically (no randomness → SSR-safe).
  const roast = SAVAGE_GREETINGS[total % SAVAGE_GREETINGS.length];
  return { lazy: true, roast };
}
