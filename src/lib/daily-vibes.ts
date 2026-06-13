/**
 * @file daily-vibes.ts
 * @description Day-of-week messaging config. The dashboard "vibe" card pulls a
 * different headline + body depending on which day it is. Edit the entries
 * below to change the copy — index 0 = Sunday … 6 = Saturday (JS getDay()).
 */

export interface DailyVibe {
  /** Short eyebrow label shown above the headline. */
  label: string;
  emoji: string;
  /** Large headline line. */
  headline: string;
  /** Supporting paragraph. */
  body: string;
  /** Optional bold call-to-action appended under the body. */
  cta?: string;
}

export const DAILY_VIBES: Record<number, DailyVibe> = {
  0: {
    label: "Sunday Reset",
    emoji: "🌅",
    headline: "Sunday is for slowing down and setting the tone.",
    body: "Reflect on the week that was and gently map the week ahead. A calm, intentional Sunday quietly builds a strong Monday.",
    cta: "Protect your peace today — rest is part of the plan.",
  },
  1: {
    label: "Monday Momentum",
    emoji: "🚀",
    headline: "New week, clean slate — Monday is your launchpad.",
    body: "The secret of getting ahead is getting started. Don't try to do everything; pick the one thing that matters most and begin.",
    cta: "Start before you feel ready. Momentum beats motivation.",
  },
  2: {
    label: "Tuesday Traction",
    emoji: "⚙️",
    headline: "Tuesday is where momentum turns into real progress.",
    body: "Monday lit the spark; Tuesday keeps it burning. Show up, stack one more win, and let quiet consistency do the heavy lifting.",
    cta: "Prove Monday wasn't a fluke — keep the streak alive.",
  },
  3: {
    label: "Wednesday Peak",
    emoji: "🐫",
    headline: "Hump day — you're over the hill, now coast with intent.",
    body: "You're halfway there. Look at how far you've come this week, not how far is left. Trust the rhythm you've built.",
    cta: "Small steady steps today carry you down the back nine.",
  },
  4: {
    label: "Thursday Drive",
    emoji: "🔥",
    headline: "Thursday: the home stretch starts now.",
    body: "Almost-Friday energy is real. Tie up the loose ends today so tomorrow can be effortless. Finish what you started.",
    cta: "Set Friday up to win — clear the runway tonight.",
  },
  5: {
    label: "Friday Finish",
    emoji: "🎯",
    headline: "Friday — close strong and clock the win.",
    body: "Ship it, wrap it, and name what you're proud of this week. Effort over outcome. Then truly switch off and recharge.",
    cta: "End the week on purpose, not just exhausted.",
  },
  6: {
    label: "Saturday Recharge",
    emoji: "🌿",
    headline: "Saturday is for you — recharge without the guilt.",
    body: "Work can wait, but your time cannot. Rest is productive. If you do work today, let it be for your own growth — not just for others.",
    cta: "Invest in yourself today. Future-you will thank you.",
  },
};

/**
 * Resolve the vibe for a given date (defaults to today).
 */
export function getDailyVibe(date: Date = new Date()): DailyVibe {
  return DAILY_VIBES[date.getDay()] ?? DAILY_VIBES[1];
}
