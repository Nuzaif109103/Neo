// ── Memory Service ────────────────────────────────────────────────
// Adaptive memory layer for Neo. File-backed JSON storage.
// Zero dependencies beyond Node.js fs.
//
// Stores: preferences, skill level, project context, summaries.
// Transparent: user can see, edit, and delete everything.

import { logger } from "@/backend/utils/logger";
import * as fs from "fs";
import * as path from "path";

// ── Types ─────────────────────────────────────────────────────────
export interface UserMemory {
    preferences: {
        responseDepth: "short" | "detailed";
        prefersCodeFirst: boolean;
        tone: "formal" | "casual";
    };
    skillLevel: "beginner" | "intermediate" | "advanced";
    activeProject: {
        name: string;
        techStack: string[];
        goals: string[];
        constraints: string[];
    } | null;
    conversationSummaries: Array<{
        timestamp: number;
        summary: string;
    }>;
    memoryEnabled: boolean;
}

export interface SkillDetectionResult {
    level: "beginner" | "intermediate" | "advanced";
    confidence: number;
}

// ── Defaults ──────────────────────────────────────────────────────
const DEFAULT_MEMORY: UserMemory = {
    preferences: {
        responseDepth: "detailed",
        prefersCodeFirst: false,
        tone: "casual",
    },
    skillLevel: "intermediate",
    activeProject: null,
    conversationSummaries: [],
    memoryEnabled: true,
};

const MAX_SUMMARIES = 20;

// ── File Path ─────────────────────────────────────────────────────
const DATA_DIR = path.join(process.cwd(), "data");
const MEMORY_FILE = path.join(DATA_DIR, "memory.json");

function ensureDataDir(): void {
    if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
    }
}

// ── Core Functions ────────────────────────────────────────────────

export function getMemory(): UserMemory {
    try {
        ensureDataDir();
        if (!fs.existsSync(MEMORY_FILE)) {
            // First run — create with defaults
            fs.writeFileSync(MEMORY_FILE, JSON.stringify(DEFAULT_MEMORY, null, 2));
            return { ...DEFAULT_MEMORY };
        }
        const raw = fs.readFileSync(MEMORY_FILE, "utf-8");
        const parsed = JSON.parse(raw);
        // Merge with defaults to handle schema evolution
        return { ...DEFAULT_MEMORY, ...parsed };
    } catch (err) {
        logger.error("Failed to read memory", { error: (err as Error).message });
        return { ...DEFAULT_MEMORY };
    }
}

export function updateMemory(partial: Partial<UserMemory>): UserMemory {
    try {
        const current = getMemory();
        const updated: UserMemory = {
            ...current,
            ...partial,
            preferences: {
                ...current.preferences,
                ...(partial.preferences || {}),
            },
            activeProject: partial.activeProject !== undefined
                ? partial.activeProject
                : current.activeProject,
        };
        ensureDataDir();
        fs.writeFileSync(MEMORY_FILE, JSON.stringify(updated, null, 2));
        logger.info("Memory updated", { keys: Object.keys(partial) });
        return updated;
    } catch (err) {
        logger.error("Failed to update memory", { error: (err as Error).message });
        return getMemory();
    }
}

export function clearMemory(): UserMemory {
    try {
        ensureDataDir();
        fs.writeFileSync(MEMORY_FILE, JSON.stringify(DEFAULT_MEMORY, null, 2));
        logger.info("Memory cleared");
        return { ...DEFAULT_MEMORY };
    } catch (err) {
        logger.error("Failed to clear memory", { error: (err as Error).message });
        return { ...DEFAULT_MEMORY };
    }
}

export function addConversationSummary(summary: string): void {
    try {
        const memory = getMemory();
        if (!memory.memoryEnabled) return;

        memory.conversationSummaries.push({
            timestamp: Date.now(),
            summary,
        });

        // Cap at MAX_SUMMARIES — keep most recent
        if (memory.conversationSummaries.length > MAX_SUMMARIES) {
            memory.conversationSummaries = memory.conversationSummaries.slice(-MAX_SUMMARIES);
        }

        updateMemory({ conversationSummaries: memory.conversationSummaries });
    } catch (err) {
        logger.error("Failed to add conversation summary", { error: (err as Error).message });
    }
}

// ── Skill Level Detection ─────────────────────────────────────────

const BEGINNER_KEYWORDS = [
    "what is", "how to", "tutorial", "explain", "basic", "simple",
    "hello world", "console.log", "beginner", "getting started",
    "how do i", "what does", "first time", "new to",
];

const ADVANCED_KEYWORDS = [
    "optimize", "performance", "async", "closure", "event loop",
    "middleware", "memory leak", "kubernetes", "suspense", "batch",
    "concurrency", "race condition", "deadlock", "memoize", "tree shaking",
    "code splitting", "lazy load", "ssr", "hydration", "virtual dom",
    "debounce", "throttle", "websocket", "microservice", "ci/cd",
    "docker", "nginx", "redis", "graphql", "grpc",
];

export function detectSkillLevel(message: string): SkillDetectionResult {
    const lower = message.toLowerCase();
    const wordCount = message.split(/\s+/).length;

    let beginnerScore = 0;
    let advancedScore = 0;

    for (const kw of BEGINNER_KEYWORDS) {
        if (lower.includes(kw)) beginnerScore++;
    }
    for (const kw of ADVANCED_KEYWORDS) {
        if (lower.includes(kw)) advancedScore++;
    }

    // Scoring rules from spec
    if (advancedScore >= 2 || (advancedScore >= 1 && wordCount > 50)) {
        return {
            level: "advanced",
            confidence: Math.min(0.5 + advancedScore * 0.15, 1),
        };
    }

    if (beginnerScore >= 3 || (beginnerScore >= 2 && wordCount < 30)) {
        return {
            level: "beginner",
            confidence: Math.min(0.5 + beginnerScore * 0.15, 1),
        };
    }

    // Intermediate — lower confidence unless clearly neither
    const midConfidence = (beginnerScore === 0 && advancedScore === 0)
        ? 0.3  // no signals at all
        : 0.5; // some mixed signals

    return { level: "intermediate", confidence: midConfidence };
}

export function autoUpdateSkillLevel(message: string): void {
    try {
        const memory = getMemory();
        if (!memory.memoryEnabled) return;

        const detection = detectSkillLevel(message);

        // Only update if confident and different from current
        if (detection.confidence > 0.75 && detection.level !== memory.skillLevel) {
            logger.info("Skill level auto-updated", {
                from: memory.skillLevel,
                to: detection.level,
                confidence: detection.confidence,
            });
            updateMemory({ skillLevel: detection.level });
        }
    } catch (err) {
        // Never block AI response for memory errors
        logger.error("Skill auto-update failed", { error: (err as Error).message });
    }
}

// ── System Prompt Builder ─────────────────────────────────────────

export function buildMemoryPrompt(): string {
    try {
        const memory = getMemory();
        if (!memory.memoryEnabled) return "";

        const lines: string[] = [];
        lines.push("\n=== USER MEMORY CONTEXT ===");

        // Preferences
        lines.push(`Skill Level: ${memory.skillLevel}`);
        lines.push(`Response Depth: ${memory.preferences.responseDepth}`);
        lines.push(`Tone: ${memory.preferences.tone}`);
        lines.push(`Prefers: ${memory.preferences.prefersCodeFirst ? "Code first, then explanation" : "Explanation first"}`);

        // Active project
        if (memory.activeProject) {
            const p = memory.activeProject;
            lines.push(`Active Project: ${p.name} (${p.techStack.join(", ")})`);
            if (p.goals.length > 0) {
                lines.push(`Goals: ${p.goals.join("; ")}`);
            }
            if (p.constraints.length > 0) {
                lines.push(`Constraints: ${p.constraints.join("; ")}`);
            }
        }

        // Recent conversation context (last 5)
        const recentSummaries = memory.conversationSummaries.slice(-5);
        if (recentSummaries.length > 0) {
            lines.push("Recent Context:");
            recentSummaries.forEach((s, i) => {
                const ago = getTimeAgo(s.timestamp);
                lines.push(`  ${i + 1}. (${ago}) ${s.summary}`);
            });
        }

        lines.push("=== END MEMORY CONTEXT ===");
        return lines.join("\n");
    } catch (err) {
        // Never block AI response for memory errors
        logger.error("Failed to build memory prompt", { error: (err as Error).message });
        return "";
    }
}

// ── Helpers ───────────────────────────────────────────────────────

function getTimeAgo(timestamp: number): string {
    const diffMs = Date.now() - timestamp;
    const diffMin = Math.floor(diffMs / 60_000);
    if (diffMin < 1) return "just now";
    if (diffMin < 60) return `${diffMin}m ago`;
    const diffHr = Math.floor(diffMin / 60);
    if (diffHr < 24) return `${diffHr}h ago`;
    const diffDays = Math.floor(diffHr / 24);
    return `${diffDays}d ago`;
}
