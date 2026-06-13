/**
 * @file greeting-config.ts
 * @description Config for the dashboard greeting. When a user is slacking
 * (lots of open challenges, very few finished), we strike through the polite
 * greeting and throw a dramatic, savage line instead. Tweak the threshold and
 * the roast lines below.
 */

export const GREETING_CONFIG = {
  /** Only judge once the user has at least this many challenges. */
  minChallenges: 4,
  /** Below this completion ratio (0–1) the user is officially "lazy". */
  lazyRatio: 0.2,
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
 * Decide whether to greet politely or roast the user, based on how many
 * challenges they've finished. Deterministic (no randomness) so the line is
 * stable across renders and SSR — it rotates by how much work is left.
 */
export function getGreetingState(completed: number, total: number): GreetingState {
  if (total < GREETING_CONFIG.minChallenges) return { lazy: false };
  const ratio = completed / total;
  if (ratio >= GREETING_CONFIG.lazyRatio) return { lazy: false };
  const remaining = total - completed;
  const roast = SAVAGE_GREETINGS[remaining % SAVAGE_GREETINGS.length];
  return { lazy: true, roast };
}
