/**
 * @file notifications-config.ts
 * @description Mood-aware notifications for the bell. When the user is slacking
 * (lots of unfinished challenges), the bell nags them — in the voice of their
 * selected AI persona. Tweak the copy per mood here.
 */

export type AppNotificationTone = "savage" | "warn" | "info" | "success";

export interface AppNotification {
  id: string;
  emoji: string;
  title: string;
  message: string;
  tone: AppNotificationTone;
}

export const NOTIF_CONFIG = {
  /** Only nag once the user has at least this many challenges. */
  minChallenges: 3,
  /** At/under this completion ratio (0–1) the user gets the sarcastic nag. */
  lazyRatio: 0.3,
};

/**
 * Per-mood "go finish your tasks" nag. `unfinished` = open challenge count.
 * Falls back to `rude` for unknown moods.
 */
const LAZY_NAG: Record<string, (unfinished: number) => { title: string; message: string; emoji: string }> = {
  rude: (n) => ({
    emoji: "🤬",
    title: "Notifications? Really?",
    message: `You have ${n} unfinished tasks and the audacity to check the bell. Close this and go do something. Anything.`,
  }),
  dramatic: (n) => ({
    emoji: "🎭",
    title: "A Tragedy Unfolds",
    message: `Behold! ${n} noble quests lie abandoned, gathering dust whilst thou dost idly poke at notifications. Rise! The hour of reckoning is upon thee!`,
  }),
  passive_aggressive: (n) => ({
    emoji: "😒",
    title: "Oh, you're here…",
    message: `Checking notifications instead of finishing those ${n} tasks? Cute. No pressure though... they've only been waiting forever. But sure, scroll away…`,
  }),
  hype: (n) => ({
    emoji: "⚡",
    title: "YO CHAMP! 🔥",
    message: `${n} TASKS LEFT ON THE TABLE, BEAST! Stop checking notifications and GO CRUSH THEM! NO EXCUSES! LET'S GOOO! 💪🚀`,
  }),
  pirate: (n) => ({
    emoji: "🏴‍☠️",
    title: "Arr, ye slacker!",
    message: `Ye got ${n} tasks rottin' in the hold, ye scurvy dog! Quit starin' at the bell and hoist the sails — that treasure won't loot itself!`,
  }),
};

/**
 * Build the notification list from the user's progress + mood.
 *
 * @param mood        selected persona mood
 * @param completed   completed challenge count
 * @param total       total challenge count
 * @param overdue     count of overdue (past-deadline, incomplete) challenges
 */
export function getNotifications(
  mood: string | undefined | null,
  completed: number,
  total: number,
  overdue: number
): AppNotification[] {
  const notifs: AppNotification[] = [];
  const unfinished = Math.max(0, total - completed);
  const ratio = total > 0 ? completed / total : 1;
  const isLazy = total >= NOTIF_CONFIG.minChallenges && ratio <= NOTIF_CONFIG.lazyRatio;

  if (isLazy) {
    const nag = (LAZY_NAG[mood || "rude"] || LAZY_NAG.rude)(unfinished);
    notifs.push({ id: "lazy-nag", tone: "savage", ...nag });
  }

  if (overdue > 0) {
    notifs.push({
      id: "overdue",
      tone: "warn",
      emoji: "🔥",
      title: `${overdue} task${overdue > 1 ? "s" : ""} on fire`,
      message: `${overdue} challenge${overdue > 1 ? "s are" : " is"} past deadline. They're literally burning. Maybe… put them out?`,
    });
  }

  if (!isLazy && total > 0) {
    notifs.push({
      id: "on-track",
      tone: "success",
      emoji: "✅",
      title: "You're on track",
      message: `${completed}/${total} challenges done. Nothing to nag you about — keep the momentum.`,
    });
  }

  if (total === 0) {
    notifs.push({
      id: "empty",
      tone: "info",
      emoji: "✨",
      title: "Fresh start",
      message: "No skill tracks yet. Ask the assistant to set one up and your journey begins.",
    });
  }

  return notifs;
}
