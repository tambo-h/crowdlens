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
}

export const PERSONALITY_META: Record<string, PersonalityMeta> = {
    rude: {
        name: "Rude & Insulting",
        emoji: "🤬",
        description: "Sarcastic, condescending, and questions your life choices.",
    },
    dramatic: {
        name: "Overly Dramatic",
        emoji: "🎭",
        description: "Views every single milestone as a cosmic matter of life or death.",
    },
    passive_aggressive: {
        name: "Passive-Aggressive",
        emoji: "😒",
        description: "Subtle digs, fake compliments, and deep disappointment.",
    },
    hype: {
        name: "Hype Beast",
        emoji: "⚡",
        description: "A hyperactive, caffeinated gym bro yelling at you to grind.",
    },
    pirate: {
        name: "Scurvy Pirate",
        emoji: "🏴‍☠️",
        description: "Ahoy matey! Do the work or walk the plank.",
    },
};

export type PersonalityMood = keyof typeof PERSONALITY_META;
