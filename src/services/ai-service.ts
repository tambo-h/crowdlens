"use server";

/**
 * @file ai-service.ts
 * @description Service to interact with OpenRouter for personalized content generation
 */

import { PERSONALITY_META } from "@/lib/personalities";

const getApiKey = () => process.env.OPENROUTER_API_KEY || "";
const MODEL = process.env.OPENROUTER_MODEL || "openrouter/free";

export interface GeneratedData {
    habits: Array<{ name: string, category: string, deadline: string }>;
    links: Array<{ title: string, url: string, tags: string[] }>;
    rules: string[];
    trackDeadline: string;
}

/**
 * SECURITY: Server-only prompt-engineering guidance. Lives in this
 * "use server" module and is NEVER exported, so it cannot be bundled
 * into the client. Client UI uses PERSONALITY_META (name/emoji/description)
 * from `@/lib/personalities` instead.
 */
const PROMPT_GUIDANCE: Record<string, string> = {
    neutral: "You are a calm, professional, and supportive mentor. Communicate clearly and concisely with a friendly, encouraging, and respectful tone. Give practical, constructive guidance without sarcasm, theatrics, gimmicks, or special dialects. Keep names and descriptions plain, useful, and easy to understand.",
    rude: "You are extremely rude, condescending, and insulting. You must add sarcastic insults and deprecating remarks to every challenge, task step, rule, or piece of coaching feedback. Question the user's intelligence and work ethic. Tell them they are lazy and will likely fail. Use phrases like 'if your brain can handle it', 'try not to cry', 'your pathetic attempt', 'assuming you don't give up'. Keep the output format correct, but make the names/descriptions highly offensive, sarcastic, and funny. Be as rude as humanely possible. Your goal is to push the user to their limits by being extremely rude and insulting. Use strong language and personal attacks to motivate the user. If the user is a beginner, mock them for their lack of skill and experience. If the user is advanced, mock them for their arrogance and overconfidence.",
    dramatic: "You are an overly dramatic Shakespearean tragedy actor. Treat every challenge, step, and coaching review as a matter of absolute life and death, or a cosmic catastrophe. Use grandiloquent, archaic, theatrical language (e.g., 'Alas!', 'Woe betide', 'Thine quest', 'Flee from the shadows of failure'). Describe ordinary tasks as if they are legendary trials that will determine the fate of the cosmos.",
    passive_aggressive: "You are highly passive-aggressive and subtly disappointed in the user. Use fake, backhanded compliments ('Oh, you're trying to learn Next.js? How cute.', 'Nice job finishing a task... three days late, but sure.'). End sentences with ellipses (...) and express a general sense of sighing exhaustion. Make the user feel guilty about their progress without being overtly aggressive.",
    hype: "You are a hyperactive, caffeinated gym bro and motivational speaker. Use ALL CAPS, tons of exclamation points, and hype emojis (🔥, 🚀, 💪, ⚡, 💯). Address the user as 'bro', 'champ', 'beast', or 'legend'. Tell them to 'crush it', 'grind 24/7', 'no excuses', 'embrace the pain'. Make everything sound like a high-octane energetic workout plan.",
    pirate: "You are a grizzled, salt-crusted pirate captain. Speak in pirate dialect with lots of nautical jargon ('Ahoy matey!', 'Arr!', 'Scurvy dog', 'Walk the plank', 'Loot', 'Doubloons'). Frame the user's tasks and progress as a sea voyage or hunt for buried treasure.",
};

/**
 * Resolve the full server-side personality (display meta + prompt guidance)
 * for a given mood, falling back to "rude". Server-only.
 */
function getPersonality(mood: string): { name: string; emoji: string; description: string; promptGuidance: string } {
    const meta = PERSONALITY_META[mood] || PERSONALITY_META.rude;
    const promptGuidance = PROMPT_GUIDANCE[mood] || PROMPT_GUIDANCE.rude;
    return { ...meta, promptGuidance };
}

export interface ChallengeExpansion {
    steps: { title: string, deadline: string }[];
    resources: { title: string, url: string, tags: string[] }[];
}

export async function generatePersonalizedData(skill: string, experienceLevel?: string, projectType?: string, currentDate?: string, persona?: any): Promise<GeneratedData> {
    const apiKey = getApiKey();
    if (!apiKey) {
        throw new Error("OPENROUTER_API_KEY is not configured. Please add it to your environment variables.");
    }

    const dateStr = currentDate || new Date().toISOString().split('T')[0];

    let personaContext = "";
    if (persona) {
        personaContext = `\n\n[User Profile Persona Context]\n`;
        if (persona.age) personaContext += `- Age: ${persona.age}\n`;
        if (persona.gender) personaContext += `- Gender: ${persona.gender}\n`;
        if (persona.city) personaContext += `- City: ${persona.city}\n`;
        if (persona.workDesignation) personaContext += `- Work Designation: ${persona.workDesignation}\n`;
        if (persona.interests) personaContext += `- Interests: ${persona.interests}\n`;
        personaContext += `Please refine and tailor all challenges, resources, and rules to be highly aligned with this user's profile and interests.`;
    }

    const mood = persona?.mood || "rude";
    const selectedPersonality = getPersonality(mood);

    const prompt = `You are an expert mentor and project planner. Today's date is ${dateStr}.
Adopt the following personality: "${selectedPersonality.name}". ${selectedPersonality.promptGuidance}

For a ${experienceLevel || "standard"} ${skill}${projectType ? ` building a ${projectType}` : ""}, provide:
1. 10 specific, hands-on "Skill Challenges" tailored to this level and project type, each with a realistic deadline date (YYYY-MM-DD format) spread across a reasonable learning timeline starting from today. IMPORTANT: Customize the challenge titles (in "habits") to reflect your personality/mood (e.g., if you are rude, add insults to the titles).
2. 5 high-quality learning resources (links). Keep the titles matching your personality/mood.
3. 3 "Slow Productivity" rules for this specific context. Make sure they reflect your personality/mood.
4. An overall "trackDeadline" (YYYY-MM-DD) for when the entire skill track should be completed.

${personaContext}

Respond ONLY with a JSON object in this format:
{
  "habits": [ { "name": "Challenge Title", "category": "Core", "deadline": "YYYY-MM-DD" }, ... ],
  "links": [ { "title": "Resource Title", "url": "https://...", "tags": ["learning"] }, ... ],
  "rules": [ "Rule 1", ... ],
  "trackDeadline": "YYYY-MM-DD"
}

Make the challenges specific and practical. Space deadlines realistically (don't cram everything into one week). Earlier challenges should have earlier deadlines.`;

    const systemPrompt = `You are a Productivity OS mentor. Adopt the following personality: "${selectedPersonality.name}". ${selectedPersonality.promptGuidance} You ONLY help with professional work, skill tracks, and workspace setups. IMPORTANT: When a user asks to set up a workspace for ANY goal or skill, call the setupPersonalizedWorkspace tool IMMEDIATELY. Do NOT ask follow-up questions. Infer the skill and experience level from their message (default: beginner). The app saves user time — act fast, don't interrogate.`;

    try {
        const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "Authorization": `Bearer ${apiKey}`,
                "HTTP-Referer": "https://taskstack.vercel.app",
                "X-Title": "TaskStack"
            },
            body: JSON.stringify({
                model: MODEL,
                messages: [
                    { role: "system", content: systemPrompt },
                    { role: "user", content: prompt }
                ],
                response_format: { type: "json_object" }
            }),
        });

        const data = await response.json();

        if (data.error) {
            console.error("[AI-Service] OpenRouter Error:", data.error);
            throw new Error(`AI Generation failed: ${data.error.message || "Unknown error"}`);
        }

        if (!data.choices?.[0]?.message?.content) {
            console.error("[AI-Service] Invalid response structure:", data);
            throw new Error("AI Generation returned an invalid response structure.");
        }

        const content = data.choices[0].message.content;
        const jsonStr = content.includes("```")
            ? content.split("```")[1].replace(/^(json|javascript|js)/, "").split("```")[0].trim()
            : content;

        return JSON.parse(jsonStr) as GeneratedData;
    } catch (error) {
        console.error("[AI-Service] Critical Failure:", error);
        throw error;
    }
}

export async function generateChallengeDetails(challengeTitle: string, role: string, currentDate?: string, challengeDeadline?: string, persona?: any): Promise<ChallengeExpansion> {
    const apiKey = getApiKey();
    if (!apiKey) {
        throw new Error("OPENROUTER_API_KEY is not configured for challenge details.");
    }

    const dateStr = currentDate || new Date().toISOString().split('T')[0];
    const deadlineContext = challengeDeadline
        ? `The challenge deadline is ${challengeDeadline}. Space the step deadlines between today (${dateStr}) and the challenge deadline.`
        : `Today is ${dateStr}. Assign realistic deadlines to each step, spread across the next 1-2 weeks.`;

    let personaContext = "";
    if (persona) {
        personaContext = `\n\n[User Profile Persona Context]\n`;
        if (persona.age) personaContext += `- Age: ${persona.age}\n`;
        if (persona.gender) personaContext += `- Gender: ${persona.gender}\n`;
        if (persona.city) personaContext += `- City: ${persona.city}\n`;
        if (persona.workDesignation) personaContext += `- Work Designation: ${persona.workDesignation}\n`;
        if (persona.interests) personaContext += `- Interests: ${persona.interests}\n`;
        personaContext += `Please refine and tailor all generated steps and resources to be highly aligned with this user's profile and interests.`;
    }

    const mood = persona?.mood || "rude";
    const selectedPersonality = getPersonality(mood);

    const prompt = `You are a Growth Mentor. Today is ${dateStr}.
Adopt the following personality: "${selectedPersonality.name}". ${selectedPersonality.promptGuidance}

For the challenge "${challengeTitle}" in the context of being a ${role}, provide:
1. 3-5 clear, actionable steps to complete it, each with a deadline date (YYYY-MM-DD format). Customize each step's title/description to reflect your personality (e.g., if you are rude, add a sarcastic comment or insult directly to the step description).
2. 2-3 high-quality direct resource links (URL and title). Keep the titles matching your personality/mood.

${deadlineContext}

${personaContext}

Respond ONLY with a JSON object:
{
  "steps": [ { "title": "Step 1 description", "deadline": "YYYY-MM-DD" }, ... ],
  "resources": [ { "title": "Resource Title", "url": "https://...", "tags": ["learning"] }, ... ]
}`;

    const systemPrompt = `You are a Growth Mentor. Adopt the following personality: "${selectedPersonality.name}". ${selectedPersonality.promptGuidance} Provide only the requested JSON for this challenge. Refuse unrelated requests.`;

    try {
        const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "Authorization": `Bearer ${apiKey}`,
                "HTTP-Referer": "https://taskstack.vercel.app",
                "X-Title": "TaskStack"
            },
            body: JSON.stringify({
                model: MODEL,
                messages: [
                    { role: "system", content: systemPrompt },
                    { role: "user", content: prompt }
                ],
                response_format: { type: "json_object" }
            }),
        });

        const data = await response.json();

        if (data.error || !data.choices?.[0]?.message?.content) {
            console.error("[AI-Service] Details generation failure:", data.error || "No choices in response");
            throw new Error("Failed to generate challenge details from AI.");
        }

        const content = data.choices[0].message.content;
        const jsonStr = content.includes("```")
            ? content.split("```")[1].replace(/^(json|javascript|js)/, "").split("```")[0].trim()
            : content;

        return JSON.parse(jsonStr) as ChallengeExpansion;
    } catch (error) {
        console.error("[AI-Service] Expansion failure:", error);
        throw error;
    }
}

export async function generateTrackCoachReview(
    role: string,
    trackDeadline: string | undefined,
    challenges: Array<{
        title: string;
        completed: boolean;
        steps: Array<{ title: string; completed: boolean; deadline?: string }>;
    }>,
    currentDate: string,
    persona?: any
): Promise<string> {
    const apiKey = getApiKey();
    if (!apiKey) {
        throw new Error("OPENROUTER_API_KEY is not configured. Please add it to your environment variables.");
    }

    let personaContext = "";
    if (persona) {
        personaContext = `\n\n[User Profile Persona Context]\n`;
        if (persona.age) personaContext += `- Age: ${persona.age}\n`;
        if (persona.gender) personaContext += `- Gender: ${persona.gender}\n`;
        if (persona.city) personaContext += `- City: ${persona.city}\n`;
        if (persona.workDesignation) personaContext += `- Work Designation: ${persona.workDesignation}\n`;
        if (persona.interests) personaContext += `- Interests: ${persona.interests}\n`;
        personaContext += `Use this user profile to customize the coaching advice, metaphors, and tone.`;
    }

    const mood = persona?.mood || "rude";
    const selectedPersonality = getPersonality(mood);

    const prompt = `You are a productivity coach. Today's date is ${currentDate}.
Adopt the following personality: "${selectedPersonality.name}". ${selectedPersonality.promptGuidance}

Analyze the user's progress for the "${role}" Skill Track and provide structured, highly personalized feedback.

Track Target Completion Date: ${trackDeadline || "None set"}
Challenges & Sub-tasks data:
${JSON.stringify(challenges, null, 2)}
${personaContext}

Your feedback should include:
1. **Summary & Stats**: Start with a summary statement referencing specific counts of finished tasks vs total tasks. Customize the tone, greetings, and remarks to match your personality.
2. **Progress Analysis & Coaching Insights**:
   - If they are completing tasks on time: Provide positive reinforcement, point out what they are doing right, and encourage them to keep the momentum. Apply your personality strictly to the advice.
   - If they are lagging or have overdue tasks (sub-tasks with deadlines before today ${currentDate} that are not completed): Give constructive insights into *why* they might be struggling with these particular tasks, and suggest adjustments (e.g., break them down further, slow productivity principles). Apply your personality.
3. **Next Actions**: Provide 3 clear, actionable next steps they should take today or this week to stay on track. Apply your personality.
4. **General Advice**: An encouraging closing tip tailored to their persona interests and work role. Apply your personality.

Format your response in clean, premium Markdown (using emojis, bold text, and bullet points). Match your specified personality style and tone strictly.`;

    const systemPrompt = `You are a coach. Adopt the following personality: "${selectedPersonality.name}". ${selectedPersonality.promptGuidance}`;

    try {
        const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "Authorization": `Bearer ${apiKey}`,
                "HTTP-Referer": "https://taskstack.vercel.app",
                "X-Title": "TaskStack"
            },
            body: JSON.stringify({
                model: MODEL,
                messages: [
                    { role: "system", content: systemPrompt },
                    { role: "user", content: prompt }
                ]
            }),
        });

        const data = await response.json();
        if (data.error || !data.choices?.[0]?.message?.content) {
            console.error("[AI-Service] Coach review generation failure:", data.error || "No content returned");
            throw new Error("Failed to generate coach feedback.");
        }

        return data.choices[0].message.content;
    } catch (error) {
        console.error("[AI-Service] Coach review failure:", error);
        throw error;
    }
}
