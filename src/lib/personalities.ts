/**
 * @file personalities.ts
 * @description Client-safe AI personality metadata (UI display only).
 *
 * SECURITY: This file contains ONLY non-sensitive display metadata
 * (name, emoji, description) used by client UI (persona pickers).
 * The sensitive `promptGuidance` prompt-engineering lives server-side
 * only, in `src/services/ai-service.ts`, and must never be imported
 * into a client component or shared/client-bundled module.
 */

export interface PersonalityMeta {
    name: string;
    emoji: string;
    description: string;
    /** Short label shown as the live chat-assistant title for this mood. */
    assistantName: string;
}

export const PERSONALITY_META: Record<string, PersonalityMeta> = {
    neutral: {
        name: "Neutral & Helpful",
        emoji: "🙂",
        description: "Calm, professional, and straight to the point. No drama.",
        assistantName: "AI Challenge Assistant",
    },
    rude: {
        name: "Rude & Insulting",
        emoji: "🤬",
        description: "Sarcastic, condescending, and questions your life choices.",
        assistantName: "Rude Assistant",
    },
    dramatic: {
        name: "Overly Dramatic",
        emoji: "🎭",
        description: "Views every single milestone as a cosmic matter of life or death.",
        assistantName: "Dramatic Assistant",
    },
    passive_aggressive: {
        name: "Passive-Aggressive",
        emoji: "😒",
        description: "Subtle digs, fake compliments, and deep disappointment.",
        assistantName: "Passive-Aggressive Assistant",
    },
    hype: {
        name: "Hype Beast",
        emoji: "⚡",
        description: "A hyperactive, caffeinated gym bro yelling at you to grind.",
        assistantName: "Hype Beast Assistant",
    },
    pirate: {
        name: "Scurvy Pirate",
        emoji: "🏴‍☠️",
        description: "Ahoy matey! Do the work or walk the plank.",
        assistantName: "Pirate Assistant",
    },
};

export type PersonalityMood = keyof typeof PERSONALITY_META;

/** Resolve the live chat-assistant title for a mood (falls back to a neutral name). */
export function getAssistantName(mood?: string | null): string {
    if (!mood) return "AI Challenge Assistant";
    return PERSONALITY_META[mood]?.assistantName ?? "AI Challenge Assistant";
}
