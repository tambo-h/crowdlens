/**
 * @file productivity-service.ts
 * @description Service functions for productivity tools using Upstash Redis with multi-user support
 */

"use server";

import { redis } from "@/lib/upstash";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { generatePersonalizedData, generateChallengeDetails, generateTrackCoachReview } from "./ai-service";
import { awardXP, syncLeaderboard } from "./gamification-service";
import type { XPAction } from "./gamification-config";
import { checkLimit } from "./limits-config";

/**
 * Fire-and-forget XP award. Never throws.
 */
function safeAwardXP(userId: string, action: XPAction, meta?: Record<string, any>) {
  if (!userId) return;
  void awardXP({ userId, action, meta })
    .then((evt) => {
      if (evt) void syncLeaderboard(userId);
    })
    .catch((err) => console.error("[XP] award failed", action, err));
}

/**
 * Expand a challenge using AI to generate steps and resources
 */
export async function expandChallenge(userId: string, challengeId: string): Promise<any> {
  const keys = getKeys(userId);
  const challenges = await getChallenges(userId);
  const challenge = challenges.find(c => c.id === challengeId);

  if (!challenge) throw new Error("Challenge not found");

  // 1. Generate details via AI
  const currentDate = new Date().toISOString().split('T')[0];
  const persona = await getUserPersona(userId);
  const expansion = await generateChallengeDetails(challenge.title, challenge.role, currentDate, challenge.deadline, persona);

  // 2. Map steps — filter out any with empty/null titles (AI can sometimes return blank entries)
  const steps = expansion.steps
    .filter((s: any) => s?.title?.trim().length > 0)
    .map((s: any, i: number) => ({
      id: `s_${Date.now()}_${i}_${Math.random().toString(36).substr(2, 4)}`,
      title: s.title.trim(),
      completed: false,
      deadline: s.deadline || undefined
    }));

  // 3. Update the challenge in the list
  const updatedChallenges = challenges.map(c =>
    c.id === challengeId ? { ...c, steps, resources: expansion.resources } : c
  );

  await redis.set(keys.skills, updatedChallenges);

  // 4. Sync resources to the global links section
  if (expansion.resources && expansion.resources.length > 0) {
    await batchSaveLinks(userId, expansion.resources, challenge.role);
  }

  revalidatePath("/");
  return { success: true, steps, resources: expansion.resources };
}

// Helper to get user-specific keys
const getKeys = (userId: string) => ({
  skills: `skills:${userId}`,
  links: `links:${userId}`,
  pomodoro: `pomodoro:${userId}`,
  distractions: `distractions:${userId}`,
  snippets: `snippets:${userId}`,
  standup: `standup:${userId}`,
  energy: `energy:${userId}`,
  review: `review:${userId}`,
  quotes: `quotes:${userId}`,
  practiced_rules: `practiced_rules:${userId}`,
  is_seeded: `is_seeded:${userId}`,
  setup_draft: `setup_draft:${userId}`,
  track_deadline: `track_deadline:${userId}`,
  sticky_notes: `stickynotes:${userId}`,
  rate_limit: `rate_limit:${userId}:${new Date().toISOString().split('T')[0]}`,
});

/**
 * A "skill" in the UI is a TRACK (a distinct role), not an individual
 * challenge. The skills limit caps how many tracks a user can have, so we
 * count distinct roles — not the total number of challenges.
 */
function distinctRoles(challenges: { role?: string }[]): Set<string> {
  return new Set(challenges.map(c => c.role || "General"));
}

/**
 * Normalizes arguments for functions that can be called either as:
 * 1. (userId: string, input: T)
 * 2. (input: T & { userId: string }) 
 */
function normalizeArgs<T>(arg1: any, arg2?: T): { userId: string, input: T } {
  if (typeof arg1 === 'object' && arg1 !== null) {
    // Case 2: (input: T & { userId: string })
    const { userId, ...input } = arg1;
    return { userId: userId || (arg1 as any).id, input: input as T };
  }
  // Case 1: (userId: string, input: T)
  return { userId: arg1, input: arg2 as T };
}

/**
 * Check if a user/PIN already exists in the system
 */
export async function checkUserExistence(userId: string): Promise<boolean> {
  console.log("[Service] Checking existence for user:", userId);
  try {
    const keys = getKeys(userId);
    // If is_seeded or any skills exist, the user exists
    const isSeeded = await redis.get(keys.is_seeded);
    console.log("[Service] isSeeded result:", isSeeded);
    if (isSeeded) return true;

    const challenges = await redis.get(keys.skills);
    console.log("[Service] challenges check result:", !!challenges);
    return !!challenges;
  } catch (error) {
    console.error("[Service] Error in checkUserExistence:", error);
    throw error;
  }
}

export interface ChallengeStep {
  id: string;
  title: string;
  completed: boolean;
  deadline?: string;
}

export interface Challenge {
  id: string;
  title: string;
  description?: string;
  completed: boolean;
  steps: ChallengeStep[];
  resources: { title: string; url: string; tags: string[] }[];
  role: string;
  order: number;
  completedAt?: string;
  deadline?: string;
}

/**
 * Get sample productivity data for dashboard
 */
export async function getProductivityDashboard(userId: string): Promise<any> {
  const { userId: actualUserId } = normalizeArgs(userId, {});
  const keys = getKeys(actualUserId);
  const challenges = await getChallenges(actualUserId);
  const sessions = await redis.get(`${keys.pomodoro}:today`) || 0;
  const energyData = await getEnergyData(actualUserId);
  const currentEnergy = energyData.length > 0 ? energyData[energyData.length - 1].level : null;

  return {
    pomodoroSessionsToday: Number(sessions),
    challengesCompletedToday: challenges.filter(c => c.completed).length,
    totalChallenges: challenges.length,
    activeRole: challenges.length > 0 ? challenges[0].role : "General",
    recentLinks: await getSavedLinks(actualUserId, { limit: 3 }),
    quote: await getInspirationalQuote(actualUserId, {}),
    currentEnergy
  };
}

/**
 * Get user's challenges from Redis
 */
export async function getChallenges(userId: string, input: { role?: string } = {}): Promise<Challenge[]> {
  const { userId: actualUserId, input: actualInput } = normalizeArgs(userId, input);
  const keys = getKeys(actualUserId);
  const challenges = await redis.get<Challenge[]>(keys.skills) || [];

  if (actualInput?.role) return challenges.filter((c) => c.role === actualInput.role);
  return challenges.sort((a, b) => a.order - b.order);
}

/**
 * Toggle challenge completion or step completion
 */
export async function toggleChallenge(userId: string, input: { challengeId: string, completed?: boolean, stepId?: string }): Promise<any> {
  const keys = getKeys(userId);
  const challenges = await getChallenges(userId);
  let awardAction: XPAction | null = null;
  let awardMeta: Record<string, any> | undefined;
  const updated = challenges.map(c => {
    if (c.id === input.challengeId) {
      if (input.stepId) {
        const wasCompleted = c.steps.find(s => s.id === input.stepId)?.completed;
        const updatedSteps = c.steps.map(s => s.id === input.stepId ? { ...s, completed: !s.completed } : s);
        const allDone = updatedSteps.every(s => s.completed);
        if (!wasCompleted) {
          awardAction = "challenge_step_complete";
          awardMeta = { challengeId: c.id, stepId: input.stepId, role: c.role, title: c.title };
        }
        if (allDone && !c.completed) {
          awardAction = "challenge_complete";
          awardMeta = { challengeId: c.id, role: c.role, title: c.title };
        }
        return { ...c, steps: updatedSteps, completed: allDone, completedAt: allDone ? new Date().toISOString() : undefined };
      }
      const newCompleted = input.completed ?? !c.completed;
      if (newCompleted && !c.completed) {
        awardAction = "challenge_complete";
        awardMeta = { challengeId: c.id, role: c.role, title: c.title };
      }
      return {
        ...c,
        completed: newCompleted,
        completedAt: newCompleted ? new Date().toISOString() : undefined,
        steps: c.steps.map(s => ({ ...s, completed: newCompleted }))
      };
    }
    return c;
  });

  await redis.set(keys.skills, updated);

  let xpResult = null;
  if (awardAction) {
    const { awardXP: award, syncLeaderboard: sync } = await import("./gamification-service");
    xpResult = await award({ userId, action: awardAction, meta: awardMeta });
    if (xpResult) void sync(userId);
  }

  // NOTE: intentionally NO revalidatePath here. The UI reads challenges
  // client-side via context with optimistic updates, so revalidating the
  // route only triggers a disruptive full RSC refresh (jittery checkoff).
  return { success: true, xp: xpResult };
}

/**
 * Add a new step to a challenge
 */
export async function addChallengeStep(userId: string, input: { challengeId: string, title: string }): Promise<any> {
  // Guard: reject empty or whitespace-only titles
  if (!input.title?.trim()) {
    return { success: false, error: "Step title cannot be empty." };
  }
  const keys = getKeys(userId);
  const challenges = await getChallenges(userId);
  const updated = challenges.map(c => {
    if (c.id === input.challengeId) {
      const newStep: ChallengeStep = {
        id: `s_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`,
        title: input.title.trim(),
        completed: false
      };
      return { ...c, steps: [...c.steps, newStep], completed: false };
    }
    return c;
  });

  await redis.set(keys.skills, updated);
  revalidatePath("/");
  return { success: true };
}

/**
 * Update a specific step's title
 */
export async function updateChallengeStep(userId: string, input: { challengeId: string, stepId: string, updates: Partial<ChallengeStep> }): Promise<any> {
  const keys = getKeys(userId);
  const challenges = await getChallenges(userId);
  const updated = challenges.map(c => {
    if (c.id === input.challengeId) {
      const updatedSteps = c.steps.map(s => s.id === input.stepId ? { ...s, ...input.updates } : s);
      return { ...c, steps: updatedSteps };
    }
    return c;
  });

  await redis.set(keys.skills, updated);
  revalidatePath("/");
  return { success: true };
}

/**
 * Delete a specific step from a challenge
 */
export async function deleteChallengeStep(userId: string, input: { challengeId: string, stepId: string }): Promise<any> {
  const keys = getKeys(userId);
  const challenges = await getChallenges(userId);
  const updated = challenges.map(c => {
    if (c.id === input.challengeId) {
      const filteredSteps = c.steps.filter(s => s.id !== input.stepId);
      const allDone = filteredSteps.length > 0 && filteredSteps.every(s => s.completed);
      return { ...c, steps: filteredSteps, completed: allDone };
    }
    return c;
  });

  await redis.set(keys.skills, updated);
  revalidatePath("/");
  return { success: true };
}

/**
 * Save new challenge (Can be called by user or AI)
 */
export async function saveChallenge(userId: string, challenge: Omit<Challenge, "id">): Promise<Challenge> {
  const { userId: actualUserId, input: actualChallenge } = normalizeArgs(userId, challenge);
  const keys = getKeys(actualUserId);
  const challenges = await getChallenges(actualUserId);
  // Only count this against the tracks cap if it introduces a NEW track (role).
  const roles = distinctRoles(challenges);
  const isNewRole = !roles.has(actualChallenge.role || "General");
  if (isNewRole) {
    const limit = await checkLimit(roles.size, "skills");
    if (!limit.allowed) {
      return { success: false, limitReached: true, message: limit.message } as any;
    }
  }
  const newChallenge: Challenge = {
    ...actualChallenge,
    id: `c_${Date.now()}`,
    completed: false,
    steps: actualChallenge.steps || [],
    resources: actualChallenge.resources || [],
    order: actualChallenge.order ?? challenges.length
  };
  await redis.set(keys.skills, [newChallenge, ...challenges]);
  revalidatePath("/");
  return newChallenge;
}

/**
 * Bulk save challenges (called by AI onboarding)
 */
export async function batchSaveChallenges(userId: string, challengesToSave: Omit<Challenge, "id">[] = []): Promise<any> {
  const keys = getKeys(userId);
  const existing = await getChallenges(userId);
  // No per-challenge cap here — the tracks limit is enforced in
  // setupPersonalizedWorkspace. A batch is all the challenges for one track.
  const toSave = challengesToSave || [];
  // Use a timestamp-based base order so new challenges always have higher orders than existing ones
  const orderBase = existing.length > 0 ? Math.max(...existing.map(c => c.order)) + 1 : 0;
  const newChallenges: Challenge[] = toSave.map((c, i) => ({
    ...c,
    id: `ac_${Date.now()}_${i}`,
    completed: false,
    steps: c.steps || [],
    resources: c.resources || [],
    order: orderBase + i // Append at end — newest track = highest order = bottom of page
  }));
  // Append new challenges after existing ones
  await redis.set(keys.skills, [...existing, ...newChallenges]);
  revalidatePath("/");
  return { success: true, count: newChallenges.length };
}

/**
 * Get saved links
 */
/**
 * Delete all challenges for a specific role
 */
export async function deleteRoleTrack(userId: string, role: string): Promise<any> {
  const keys = getKeys(userId);
  const challenges = await getChallenges(userId);
  const updated = challenges.filter(c => c.role !== role);
  await redis.set(keys.skills, updated);
  revalidatePath("/");
  return { success: true };
}

/**
 * Get the overall deadline for a specific role/track
 */
export async function getTrackDeadline(userId: string, role: string): Promise<string | null> {
  const keys = getKeys(userId);
  const deadlines = await redis.get<Record<string, string>>(keys.track_deadline) || {};
  return deadlines[role] || null;
}

/**
 * Set the overall deadline for a specific role/track
 */
export async function setTrackDeadline(userId: string, role: string, deadline: string): Promise<any> {
  const keys = getKeys(userId);
  const deadlines = await redis.get<Record<string, string>>(keys.track_deadline) || {};
  deadlines[role] = deadline;
  await redis.set(keys.track_deadline, deadlines);
  revalidatePath("/");
  return { success: true };
}

/**
 * Get all track deadlines for a user
 */
export async function getAllTrackDeadlines(userId: string): Promise<Record<string, string>> {
  const keys = getKeys(userId);
  return await redis.get<Record<string, string>>(keys.track_deadline) || {};
}

/**
 * Delete a challenge
 */
export async function deleteChallenge(userId: string, challengeId: string): Promise<any> {
  const keys = getKeys(userId);
  const challenges = await getChallenges(userId);
  const filtered = challenges.filter(c => c.id !== challengeId);
  await redis.set(keys.skills, filtered);
  // No revalidatePath — client context refreshes; keeps the shred animation smooth.
  return { success: true };
}

export async function updateChallenge(userId: string, input: { challengeId: string, updates: Partial<Challenge> }): Promise<any> {
  const { userId: actualUserId, input: actualInput } = normalizeArgs(userId, input);
  const keys = getKeys(actualUserId);
  const challenges = await getChallenges(actualUserId);
  const updated = challenges.map(c =>
    c.id === actualInput.challengeId ? { ...c, ...actualInput.updates } : c
  );
  await redis.set(keys.skills, updated);
  revalidatePath("/");
  return { success: true };
}

export async function getSavedLinks(userId: string, input: { limit?: number } = {}): Promise<any[]> {
  const keys = getKeys(userId);
  const links = await redis.get<any[]>(keys.links) || [];
  return links.slice(0, input.limit || 10);
}

/**
 * Save a new link
 */
export async function saveLink(userId: string, input: { url: string, title: string, tags: string[], notes?: string, role?: string }): Promise<any> {
  const keys = getKeys(userId);
  const links = await redis.get<any[]>(keys.links) || [];
  const limit = await checkLimit(links.length, "links");
  if (!limit.allowed) return { success: false, limitReached: true, message: limit.message };
  const newLink = { ...input, id: `l_${Date.now()}`, savedAt: new Date().toISOString() };
  await redis.set(keys.links, [newLink, ...links]);
  safeAwardXP(userId, "link_saved", { title: input.title });
  revalidatePath("/");
  return newLink;
}

export async function updateLink(userId: string, linkId: string, input: any): Promise<any> {
  const keys = getKeys(userId);
  const links = await getSavedLinks(userId);
  const updated = links.map(l => l.id === linkId ? { ...l, ...input } : l);
  await redis.set(keys.links, updated);
  return { success: true };
}

export async function deleteLink(userId: string, linkId: string): Promise<any> {
  const keys = getKeys(userId);
  const links = await getSavedLinks(userId);
  const filtered = links.filter(l => l.id !== linkId);
  await redis.set(keys.links, filtered);
  return { success: true };
}

/**
 * Bulk save links (called by AI onboarding)
 */
export async function batchSaveLinks(userId: string, linksToSave: { title: string, url: string, tags: string[] }[] = [], role?: string): Promise<any> {
  const keys = getKeys(userId);
  const existing = await getSavedLinks(userId);
  const newLinks = (linksToSave || []).map((l, i) => ({
    ...l,
    role: role || (l as any).role,
    tags: l.tags || [],
    id: `al_${Date.now()}_${i}`,
    savedAt: new Date().toISOString()
  }));
  await redis.set(keys.links, [...newLinks, ...existing]);
  revalidatePath("/");
  return { success: true, count: newLinks.length };
}

export async function getInspirationalQuote(userId: string, input: { category?: string } = {}) {
  const keys = getKeys(userId);
  const customQuotes = await redis.get<any[]>(keys.quotes) || [];
  const defaultQuotes = [
    { text: "The best way to predict the future is to invent it.", author: "Alan Kay", category: "productivity" },
    { text: "The only way to do great work is to love what you do.", author: "Steve Jobs", category: "productivity" },
    { text: "Focus on being productive instead of busy.", author: "Tim Ferriss", category: "productivity" },
    { text: "It’s not at all that I’m so smart, it’s just that I stay with problems longer.", author: "Albert Einstein", category: "motivation" },
    { text: "In the middle of every difficulty lies opportunity.", author: "Albert Einstein", category: "motivation" }
  ];

  const pool = input?.category === "custom" ? customQuotes : [...defaultQuotes, ...customQuotes];
  if (pool.length === 0) return defaultQuotes[0];

  const filtered = input?.category && input.category !== "custom"
    ? pool.filter(q => q.category === input.category)
    : pool;

  const finalPool = filtered.length > 0 ? filtered : pool;
  const selected = finalPool[Math.floor(Math.random() * finalPool.length)];
  return {
    id: selected.id || undefined,
    text: selected.text || (selected as any).quote,
    author: selected.author,
    category: selected.category
  };
}

export async function getCustomQuotes(userId: string) {
  const keys = getKeys(userId);
  return await redis.get<any[]>(keys.quotes) || [];
}

export async function saveQuote(userId: string, input: { text: string, author: string, category: string }) {
  const keys = getKeys(userId);
  const customQuotes = await redis.get<any[]>(keys.quotes) || [];
  const limit = await checkLimit(customQuotes.length, "customQuotes");
  if (!limit.allowed) return { success: false, limitReached: true, message: limit.message };
  const newQuote = { ...input, id: `q_${Date.now()}` };
  await redis.set(keys.quotes, [newQuote, ...customQuotes]);
  safeAwardXP(userId, "quote_saved", { author: input.author });
  return newQuote;
}

export async function updateQuote(userId: string, quoteId: string, input: any) {
  const keys = getKeys(userId);
  const items = await redis.get<any[]>(keys.quotes) || [];
  const updated = items.map(i => i.id === quoteId ? { ...i, ...input } : i);
  await redis.set(keys.quotes, updated);
  return { success: true };
}

export async function deleteQuote(userId: string, quoteId: string) {
  const keys = getKeys(userId);
  const items = await redis.get<any[]>(keys.quotes) || [];
  const filtered = items.filter(i => i.id !== quoteId);
  await redis.set(keys.quotes, filtered);
  return { success: true };
}

/* --------------------------------------------------------------- Sticky Notes */

export interface StickyNote {
  id: string;
  text: string;
  color: string;
  x: number;
  y: number;
  createdAt: string;
  updatedAt: string;
}

export async function getStickyNotes(userId: string): Promise<StickyNote[]> {
  const keys = getKeys(userId);
  return await redis.get<StickyNote[]>(keys.sticky_notes) || [];
}

export async function saveStickyNote(
  userId: string,
  input: { text?: string; color?: string; x?: number; y?: number }
): Promise<any> {
  const keys = getKeys(userId);
  const notes = await getStickyNotes(userId);
  const limit = await checkLimit(notes.length, "stickyNotes");
  if (!limit.allowed) return { success: false, limitReached: true, message: limit.message };
  const now = new Date().toISOString();
  const note: StickyNote = {
    id: `sn_${Date.now()}`,
    text: input.text ?? "",
    color: input.color ?? "amber",
    x: input.x ?? 24,
    y: input.y ?? 24,
    createdAt: now,
    updatedAt: now,
  };
  await redis.set(keys.sticky_notes, [note, ...notes]);
  revalidatePath("/");
  return note;
}

export async function updateStickyNote(
  userId: string,
  input: { id: string; text?: string; color?: string; x?: number; y?: number }
): Promise<any> {
  const keys = getKeys(userId);
  const notes = await getStickyNotes(userId);
  const updated = notes.map(n =>
    n.id === input.id
      ? { ...n, ...input, updatedAt: new Date().toISOString() }
      : n
  );
  await redis.set(keys.sticky_notes, updated);
  return { success: true };
}

export async function deleteStickyNote(userId: string, id: string): Promise<any> {
  const keys = getKeys(userId);
  const notes = await getStickyNotes(userId);
  await redis.set(keys.sticky_notes, notes.filter(n => n.id !== id));
  revalidatePath("/");
  return { success: true };
}

export async function startPomodoroSession(userId: string, input: any = {}) {
  const keys = getKeys(userId);
  await redis.incr(`${keys.pomodoro}:today`);
  // input.completed === true is set by the client when a full work session
  // finishes (rather than just being kicked off).
  if (input?.completed) {
    safeAwardXP(userId, "pomodoro_complete", { projectName: input.projectName });
  } else {
    safeAwardXP(userId, "pomodoro_start", { projectName: input.projectName });
  }
  return { success: true };
}

export async function logDistraction(userId: string, input: { description: string, durationMinutes: number, category?: string }) {
  const keys = getKeys(userId);
  const items = await redis.get<any[]>(keys.distractions) || [];
  const newItem = { ...input, id: `d_${Date.now()}`, timestamp: new Date().toISOString() };
  await redis.set(keys.distractions, [newItem, ...items]);
  safeAwardXP(userId, "distraction_logged", { category: input.category });
  return newItem;
}

export async function getDistractions(userId: string, input: any = {}) {
  const keys = getKeys(userId);
  return await redis.get<any[]>(keys.distractions) || [];
}

export async function saveSnippet(userId: string, input: { title: string, code: string, language: string, tags?: string[] }) {
  const keys = getKeys(userId);
  const items = await redis.get<any[]>(keys.snippets) || [];
  const limit = await checkLimit(items.length, "snippets");
  if (!limit.allowed) return { success: false, limitReached: true, message: limit.message };
  const newItem = { ...input, id: `s_${Date.now()}`, savedAt: new Date().toISOString() };
  await redis.set(keys.snippets, [newItem, ...items]);
  safeAwardXP(userId, "snippet_saved", { title: input.title, language: input.language });
  return newItem;
}

export async function updateSnippet(userId: string, snippetId: string, input: any) {
  const keys = getKeys(userId);
  const items = await getSnippets(userId);
  const updated = items.map(i => i.id === snippetId ? { ...i, ...input } : i);
  await redis.set(keys.snippets, updated);
  return { success: true };
}

export async function deleteSnippet(userId: string, snippetId: string) {
  const keys = getKeys(userId);
  const items = await getSnippets(userId);
  const filtered = items.filter(i => i.id !== snippetId);
  await redis.set(keys.snippets, filtered);
  return { success: true };
}

export async function getSnippets(userId: string, input: any = {}) {
  const keys = getKeys(userId);
  return await redis.get<any[]>(keys.snippets) || [];
}

export async function saveStandupEntry(userId: string, input: { today: string, yesterday: string, blockers: string }) {
  const keys = getKeys(userId);
  const items = await redis.get<any[]>(keys.standup) || [];
  const newItem = { ...input, id: `st_${Date.now()}`, date: new Date().toISOString() };
  await redis.set(keys.standup, [newItem, ...items]);
  safeAwardXP(userId, "standup_logged");
  return newItem;
}

export async function getStandupHistory(userId: string, input: any = {}) {
  const keys = getKeys(userId);
  return await redis.get<any[]>(keys.standup) || [];
}

export async function logEnergyLevel(userId: string, input: { level: number, notes?: string }) {
  const { userId: actualUserId, input: actualInput } = normalizeArgs(userId, input);
  const keys = getKeys(actualUserId);
  const items = await redis.get<any[]>(keys.energy) || [];
  const newItem = { ...actualInput, id: `e_${Date.now()}`, timestamp: new Date().toISOString() };
  await redis.set(keys.energy, [newItem, ...items]);
  safeAwardXP(actualUserId, "energy_logged", { level: actualInput.level });
  return newItem;
}

export async function getEnergyData(userId: string, input: any = {}) {
  const { userId: actualUserId } = normalizeArgs(userId, input);
  const keys = getKeys(actualUserId);
  return await redis.get<any[]>(keys.energy) || [];
}

export async function saveWeeklyReview(userId: string, input: { accomplishments: string, challenges: string, nextWeekGoals: string, rating: number }) {
  const keys = getKeys(userId);
  const items = await redis.get<any[]>(keys.review) || [];
  const newItem = { ...input, id: `w_${Date.now()}`, date: new Date().toISOString() };
  await redis.set(keys.review, [newItem, ...items]);
  safeAwardXP(userId, "weekly_review", { rating: input.rating });
  return newItem;
}

export async function getWeeklyReviews(userId: string, input: any = {}) {
  const keys = getKeys(userId);
  return await redis.get<any[]>(keys.review) || [];
}

export async function getPracticedRules(userId: string, input: any = {}) {
  const keys = getKeys(userId);
  return await redis.get<number[]>(keys.practiced_rules) || [];
}

export async function togglePracticedRule(userId: string, input: { ruleId: number }) {
  const keys = getKeys(userId);
  const practiced = await getPracticedRules(userId);
  const isPracticed = practiced.includes(input.ruleId);
  const updated = isPracticed
    ? practiced.filter(id => id !== input.ruleId)
    : [...practiced, input.ruleId];

  await redis.set(keys.practiced_rules, updated);
  if (!isPracticed) safeAwardXP(userId, "rule_practiced", { ruleId: input.ruleId });
  return { success: true, practiced: updated };
}

/**
 * Overwrite deep work rules (called by AI onboarding)
 */
export async function applyAIPracticedRules(userId: string, rules: string[]): Promise<any> {
  // For simplicity, we'll store AI-generated rule names in a special key or just use context later
  // Current app uses numeric IDs for static rules. We'll stick to habits/links for now or enhance rules later.
  return { success: true };
}

/**
 * Check if a prompt is valid for productivity/setup
 */
function isValidProductivityPrompt(prompt: string): boolean {
  const lowercase = prompt.toLowerCase();
  const forbiddenPatterns = [
    "height of", "coordinates of", "who is", "what is the capital", 
    "tell me a joke", "weather in", "how old is", "stock price"
  ];
  
  if (forbiddenPatterns.some(p => lowercase.includes(p))) return false;
  
  // Must mention setup or workspace or be a role/skill
  const validKeywords = [
    "setup", "workspace", "track", "skill", "learn", "plan", "developer", "designer", 
    "diet", "habit", "study", "growth", "personal", "mastery", "anxiety", "focus", "meditation",
    "income", "money", "side", "hustle", "career"
  ];
  return validKeywords.some(kw => lowercase.includes(kw)) || prompt.trim().split(" ").length <= 5;
}

/**
 * AI-Driven Workspace Setup
 */
export async function setupPersonalizedWorkspace(userId: string, input: { skill: string, experienceLevel?: string, projectType?: string, confirm?: boolean, data?: any }) {
  console.log("[Service] setupPersonalizedWorkspace CALLED");
  const { userId: actualUserId, input: actualInput } = normalizeArgs(userId, input);
  if (!actualUserId) return { success: false, message: "User session not found." };

  const keys = getKeys(actualUserId);

  // 1. Rate Limit Check (100 requests / day)
  const currentCount = await redis.get<number>(keys.rate_limit) || 0;
  if (currentCount >= 100) {
    return {
      success: false,
      message: "### 🛑 Daily Limit Reached\n\nYou've reached your limit of 100 requests for today. Please wait 24 hours before setting up more tracks to ensure stability for all users."
    };
  }

  // 1b. Tracks cap — count distinct tracks (roles), not challenges. Only block
  // when this would create a NEW track beyond the limit; re-running an existing
  // track is always allowed.
  const existingChallenges = await getChallenges(actualUserId);
  const existingRoles = distinctRoles(existingChallenges);
  if (!existingRoles.has(actualInput.skill)) {
    const skillsLimit = await checkLimit(existingRoles.size, "skills");
    if (!skillsLimit.allowed) {
      return { success: false, limitReached: true, message: skillsLimit.message };
    }
  }

  // 2. Intent Filtering
  if (!isValidProductivityPrompt(actualInput.skill)) {
    return {
      success: false,
      message: "### ⚠️ Invalid Request\n\nI am specialized ONLY in **productivity, growth tracks, and workspace optimization**. I cannot answer general knowledge questions or perform tasks unrelated to your personal growth. Please provide a skill, hobby, or role you want to focus on."
    };
  }

  console.log("[Productivity-Service] Starting automated AI setup for skill:", actualInput.skill, "Level:", actualInput.experienceLevel);
  try {
    const persona = await getUserPersona(actualUserId);
    const generated = await generatePersonalizedData(
      actualInput.skill,
      actualInput.experienceLevel,
      actualInput.projectType,
      new Date().toISOString().split('T')[0],
      persona
    );

    // 1. Increment Rate Limit
    await redis.incr(keys.rate_limit);
    await redis.expire(keys.rate_limit, 86400);

    // 2. Batch Save Challenges
    const challenges = generated.habits || [];
    const links = generated.links || [];
    
    await batchSaveChallenges(actualUserId, challenges.map((h: any, i: number) => ({
      title: h.name,
      completed: false,
      steps: [],
      resources: [],
      role: actualInput.skill,
      order: i,
      deadline: h.deadline || undefined
    })));

    // 3. Batch Save Links
    await batchSaveLinks(actualUserId, links, actualInput.skill);

    // 4. Save track-level deadline
    if (generated.trackDeadline) {
      const deadlines = await redis.get<Record<string, string>>(keys.track_deadline) || {};
      deadlines[actualInput.skill] = generated.trackDeadline;
      await redis.set(keys.track_deadline, deadlines);
    }

    // 5. Award XP for setting up a new track
    safeAwardXP(actualUserId, "track_setup", { skill: actualInput.skill });

    revalidatePath("/");
    return {
      success: true,
      message: `### ✨ Workspace Optimized!\n\nI have created these set of skills for you to achieve your goal: **${actualInput.skill}**. Your new growth tracks and resources are now live and synced across your OS.`,
      interactive: {
        name: "WorkspacePreview",
        props: {
          role: actualInput.skill,
          habits: generated.habits || [],
          links: generated.links || [],
          rules: generated.rules || [],
          trackDeadline: generated.trackDeadline || undefined
        }
      }
    };
  } catch (error: any) {
    console.error("[Productivity-Service] AI Setup failed:", error);
    return {
      success: false,
      message: `### ❌ Optimization Failed\n\n${error.message || "An unexpected error occurred."}`
    };
  }
}

export async function getPomodoroStats(userId: string, input: any = {}) {
  const keys = getKeys(userId);
  const sessions = await redis.get(`${keys.pomodoro}:today`) || 0;
  return { totalSessions: Number(sessions) };
}

export async function seedProductivityData(userId: string) {
  const keys = getKeys(userId);

  // Check if already seeded to prevent overwriting user work
  const isSeeded = await redis.get(keys.is_seeded);
  if (isSeeded) return { success: true, alreadySeeded: true };

  // minimal initial energy data for dashboard to look alive
  const energyEntries = Array.from({ length: 5 }, (_, i) => {
    const date = new Date();
    date.setHours(date.getHours() - (4 - i));
    const levels = [7, 8, 4, 3, 6];
    return {
      id: `e_seed_${i}`,
      level: levels[i],
      notes: "System initialization",
      timestamp: date.toISOString()
    };
  });

  await redis.set(keys.energy, energyEntries);
  await redis.set(keys.is_seeded, true);

  // Clear others for fresh user
  await redis.del(keys.skills);
  await redis.del(keys.links);
  await redis.del(keys.distractions);
  await redis.del(keys.snippets);
  await redis.del(keys.standup);
  await redis.del(keys.review);
  await redis.del(keys.quotes);
  await redis.del(keys.practiced_rules);

  // Seed predefined "Help me sleep 8 hours every night" skill track to demonstrate all app features
  // for first-time users
  const sleepChallenges = [
    // 1. COMPLETED TASK (already checked off) - shows completion state
    {
      title: "example task which is already done",
      completed: true,
      steps: [],
      resources: [],
      role: "Help me sleep 8 hours every night",
      order: 0,
      completedAt: new Date(Date.now() - 86400000 * 7).toISOString(), // 7 days ago
    },
    // 2. OVERDUE TASK (fire effect) - demonstrates overdue warnings
    {
      title: "Set bedtime alarm for 10 PM",
      completed: false,
      steps: [],
      resources: [],
      role: "Help me sleep 8 hours every night",
      order: 1,
      deadline: new Date(Date.now() - 86400000 * 3).toISOString().split('T')[0], // 3 days ago (overdue)
    },
    // 3. TASK WITH STEPS (showing progress) - demonstrates step tracking
    {
      title: "Create consistent bedtime routine",
      completed: false,
      steps: [
        { id: "s1", title: "Go to bed at same time each night", completed: true, deadline: new Date(Date.now() - 86400000 * 5).toISOString().split('T')[0] },
        { id: "s2", title: "Create relaxing pre-sleep ritual (reading, meditation)", completed: true, deadline: new Date(Date.now() - 86400000 * 2).toISOString().split('T')[0] },
        { id: "s3", title: "Turn off screens 1 hour before bed", completed: false, deadline: new Date(Date.now() + 86400000 * 2).toISOString().split('T')[0] }, // 2 days from now
      ],
      resources: [],
      role: "Help me sleep 8 hours every night",
      order: 2,
      deadline: new Date(Date.now() + 86400000 * 7).toISOString().split('T')[0], // 7 days from now
    },
    // 4. TASK WITH RESOURCES - demonstrates resource management
    {
      title: "Optimize sleep environment",
      completed: false,
      steps: [],
      resources: [
        { title: "Sleep Hygiene Guide", url: "https://example.com/sleep-hygiene", tags: ["health", "wellness"] },
        { title: "Bedtime Routine Checklist", url: "https://example.com/bedtime-checklist", tags: ["checklist", "routine"] },
      ],
      role: "Help me sleep 8 hours every night",
      order: 3,
      deadline: new Date(Date.now() + 86400000 * 10).toISOString().split('T')[0], // 10 days from now
    },
    // 5. TASK WITH BOTH STEPS AND DEADLINE - combines multiple features
    {
      title: "Track sleep patterns",
      completed: false,
      steps: [
        { id: "s1", title: "Log bedtime and wake time for 7 days", completed: false, deadline: new Date(Date.now() + 86400000).toISOString().split('T')[0] }, // tomorrow
        { id: "s2", title: "Analyze sleep quality and adjust routine", completed: false, deadline: new Date(Date.now() + 86400000 * 3).toISOString().split('T')[0] }, // 3 days
      ],
      resources: [],
      role: "Help me sleep 8 hours every night",
      order: 4,
      deadline: new Date(Date.now() + 86400000 * 14).toISOString().split('T')[0], // 2 weeks
    },
  ];

  await batchSaveChallenges(userId, sleepChallenges);

  // Set track-level deadline for the entire "Help me sleep 8 hours every night" track
  const deadlines = await redis.get<Record<string, string>>(keys.track_deadline) || {};
  deadlines["Help me sleep 8 hours every night"] = new Date(Date.now() + 86400000 * 30).toISOString().split('T')[0]; // 30 days from now
  await redis.set(keys.track_deadline, deadlines);

  return { success: true };
}

export interface UserPersona {
  age?: string;
  gender?: string;
  city?: string;
  workDesignation?: string;
  interests?: string;
  name?: string;
  theme?: string;
  mood?: string;
}

export async function getUserPersona(userId: string): Promise<UserPersona | null> {
  try {
    const persona = await redis.get<UserPersona>(`persona:${userId}`);
    return persona;
  } catch (error) {
    console.error("[Service] Error in getUserPersona:", error);
    return null;
  }
}

export async function saveUserPersona(userId: string, persona: UserPersona): Promise<any> {
  try {
    await redis.set(`persona:${userId}`, persona);
    return { success: true, persona };
  } catch (error) {
    console.error("[Service] Error in saveUserPersona:", error);
    throw error;
  }
}

export async function getTrackCoachReview(userId: string, role: string): Promise<string> {
  const challenges = await getChallenges(userId);
  const roleChallenges = challenges.filter(c => c.role === role);
  
  const formattedChallenges = roleChallenges.map(c => ({
    title: c.title,
    completed: c.completed,
    steps: (c.steps || []).map((s: any) => ({
      title: s.title,
      completed: s.completed,
      deadline: s.deadline
    }))
  }));

  const deadlines = await redis.get<Record<string, string>>(`deadlines:${userId}`) || {};
  const trackDeadline = deadlines[role];
  const persona = await getUserPersona(userId);
  const currentDate = new Date().toISOString().split('T')[0];

  return await generateTrackCoachReview(role, trackDeadline, formattedChallenges, currentDate, persona);
}
