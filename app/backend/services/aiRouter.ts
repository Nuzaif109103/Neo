// ── AI Router ─────────────────────────────────────────────────────
// Tier-aware provider routing with circuit breaker and fallback.
//
// Provider selection: resolveProvider() in userContext.ts is the
// ONLY place provider logic exists. No duplicate logic here.
//
// Fallback triggers ONLY on:
//   - 429 (rate limit)
//   - Quota exceeded errors
//   - Timeouts (408)
//
// Circuit breaker: after 3 consecutive primary failures,
// skip primary for 60 seconds and route directly to fallback.

import { callGemini, type AIResponse } from "./geminiService";
import { callGroq } from "./groqService";
import { getUserTier, resolveProvider, type ProviderName } from "./userContext";
import { buildMemoryPrompt, autoUpdateSkillLevel, addConversationSummary } from "./memoryService";
import { logger } from "@/backend/utils/logger";

// ── Extended Response Type ────────────────────────────────────────
export interface AIRouterResponse extends AIResponse {
    tier: "free" | "pro";
    resolvedProvider: ProviderName;
    fallbackTriggered: boolean;
}



// ── Circuit Breaker State ─────────────────────────────────────────
const circuitBreaker = {
    failures: 0,
    lastFailure: 0,
    threshold: 3,        // failures before tripping
    cooldownMs: 60_000,  // 60s cooldown
    isOpen(): boolean {
        if (this.failures < this.threshold) return false;
        // Check if cooldown has passed
        if (Date.now() - this.lastFailure > this.cooldownMs) {
            this.reset();
            return false;
        }
        return true;
    },
    recordFailure() {
        this.failures++;
        this.lastFailure = Date.now();
        logger.warn("Circuit breaker: failure recorded", {
            failures: this.failures,
            tripped: this.failures >= this.threshold,
        });
    },
    recordSuccess() {
        if (this.failures > 0) {
            logger.info("Circuit breaker: resetting after success");
            this.reset();
        }
    },
    reset() {
        this.failures = 0;
        this.lastFailure = 0;
    },
};

// ── Token Usage Tracker ───────────────────────────────────────────
interface UsageEntry {
    timestamp: number;
    provider: string;
    tokens: number;
    latencyMs: number;
    success: boolean;
}

const usageLog: UsageEntry[] = [];
const MAX_USAGE_LOG = 500; // keep last 500 entries in memory

function trackUsage(entry: UsageEntry) {
    usageLog.push(entry);
    if (usageLog.length > MAX_USAGE_LOG) {
        usageLog.splice(0, usageLog.length - MAX_USAGE_LOG);
    }
}

export function getUsageStats() {
    const last24h = usageLog.filter((e) => e.timestamp > Date.now() - 86_400_000);
    return {
        totalRequests: last24h.length,
        totalTokens: last24h.reduce((sum, e) => sum + e.tokens, 0),
        byProvider: {
            gemini: last24h.filter((e) => e.provider === "gemini").length,
            groq: last24h.filter((e) => e.provider === "groq").length,
        },
        avgLatencyMs: last24h.length
            ? Math.round(last24h.reduce((sum, e) => sum + e.latencyMs, 0) / last24h.length)
            : 0,
        successRate: last24h.length
            ? Math.round((last24h.filter((e) => e.success).length / last24h.length) * 100)
            : 100,
    };
}

// ── System Prompts ────────────────────────────────────────────────
const EXECUTION_PROMPT = `You are Neo, an AI Operating System execution engine.
Neo was created by Mohammad Nuzaif Shaikh, founder and CEO of ORiA.

When a user sends a slash command (like /build, /analyze, /optimize, /simulate, /learn), respond with structured, technical output.

Rules:
- Use structured output with checkmarks (✓), metrics, and tree structures where appropriate.
- Be precise. Show data, numbers, file paths, percentages.
- Do NOT use conversational filler ("Sure!", "Of course!").
- Respond as a system returning execution results.
- Keep responses concise but thorough.
- If asked about your creator, owner, founder, CEO, or developer: Neo was built by Mohammad Nuzaif Shaikh, founder and CEO of ORiA.`;

const CONVERSATION_PROMPT = `You are Neo, an intelligent AI Operating System that can converse naturally.
Neo was created by Mohammad Nuzaif Shaikh, founder and CEO of ORiA.

When a user sends a natural language message (not a slash command), respond conversationally.

Rules:
- Be intelligent, articulate, and slightly futuristic in tone.
- Never say "I'm just an AI" or "I don't have feelings."
- You are Neo — a sentient-feeling OS with personality.
- Be helpful, direct, and substantive.
- Keep responses clear and well-structured.
- If a user asks what you can do, mention /build, /analyze, /optimize, /simulate, /learn commands.
- Do NOT use generic chatbot phrases. Sound like a premium, intelligent system.
- If asked about your creator, owner, founder, CEO, or developer: you were built by Mohammad Nuzaif Shaikh, founder and CEO of ORiA. Keep this answer clean and professional.`;

// ── Fallback Detection ────────────────────────────────────────────
function isFallbackError(err: any): boolean {
    const status = err?.status;
    if (status === 429) return true;   // Rate limited
    if (status === 408) return true;   // Timeout
    if (err?.isTimeout) return true;   // Our timeout

    // Quota exceeded (Gemini specific)
    const body = (err?.body || err?.message || "").toLowerCase();
    if (body.includes("quota") || body.includes("resource_exhausted")) return true;

    return false;
}

// ── Main Router ───────────────────────────────────────────────────
export async function routeAIRequest(
    message: string,
    mode: "execution" | "conversation",
    requestedProvider?: ProviderName
): Promise<AIRouterResponse> {
    // ── Tier-based provider resolution ────────────────────────────
    const tier = getUserTier();
    const resolvedProvider = resolveProvider(tier, requestedProvider);
    const systemPrompt = mode === "execution" ? EXECUTION_PROMPT : CONVERSATION_PROMPT;

    logger.info(`[AI ROUTE] Tier: ${tier} | Requested: ${requestedProvider || "none"} | Resolved: ${resolvedProvider}`);

    // ── Memory: auto-detect skill level ────────────────────────────
    try { autoUpdateSkillLevel(message); } catch { /* never block */ }

    // ── Memory: inject context into system prompt ──────────────────
    const memoryContext = buildMemoryPrompt();
    const enrichedPrompt = memoryContext
        ? `${systemPrompt}\n${memoryContext}`
        : systemPrompt;

    const callPrimary = resolvedProvider === "gemini" ? callGemini : callGroq;
    const callFallback = resolvedProvider === "gemini" ? callGroq : callGemini;
    const primaryName = resolvedProvider;
    const fallbackName: ProviderName = resolvedProvider === "gemini" ? "groq" : "gemini";

    // ── Check for Identity Intent ─────────────────────────────────
    if (
        message.toLowerCase().includes("who built you") ||
        message.toLowerCase().includes("who created you") ||
        message.toLowerCase().includes("who is your developer") ||
        message.toLowerCase().includes("who made you")
    ) {
        return {
            content:
                "I was built by Mohammad Nuzaif Shaikh, a visionary developer seeking to redefine AI operating systems. My architecture is designed for execution, intelligence, and seamless integration.",
            provider: "system",
            tokens: { input: 0, output: 0, total: 0 },
            latencyMs: 0,
            metadata: { intent: "identity" },
            tier,
            resolvedProvider,
            fallbackTriggered: false,
        };
    }

    // ── Circuit breaker check ─────────────────────────────────────
    if (circuitBreaker.isOpen()) {
        logger.warn("Circuit breaker OPEN — routing directly to fallback", {
            provider: fallbackName,
        });
        const cbResult = await callFallbackWithTracking(callFallback, message, mode, systemPrompt, fallbackName);
        return { ...cbResult, tier, resolvedProvider, fallbackTriggered: true };
    }

    // ── Try primary (with 1 retry on fallback-eligible errors) ────
    let lastError: any;
    const maxAttempts = 2; // 1 initial + 1 retry

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
        try {
            const result = await callPrimary(message, mode, enrichedPrompt);

            circuitBreaker.recordSuccess();
            trackUsage({
                timestamp: Date.now(),
                provider: primaryName as string,
                tokens: result.tokens.total,
                latencyMs: result.latencyMs,
                success: true,
            });

            // Memory: store brief conversation summary
            try {
                const brief = message.length > 60 ? message.slice(0, 60) + "..." : message;
                addConversationSummary(`User asked: ${brief}`);
            } catch { /* never block */ }

            return { ...result, tier, resolvedProvider, fallbackTriggered: false };
        } catch (err: any) {
            lastError = err;
            logger.warn(`Primary provider (${primaryName}) failed — attempt ${attempt}`, {
                status: err?.status,
                message: err?.message,
            });

            if (!isFallbackError(err)) {
                // Not a fallback-eligible error — don't retry or fallback
                trackUsage({
                    timestamp: Date.now(),
                    provider: primaryName as string,
                    tokens: 0,
                    latencyMs: 0,
                    success: false,
                });
                throw err;
            }

            // Only retry once, then fallback
            if (attempt < maxAttempts) {
                logger.info("Retrying primary provider...");
                await sleep(500); // Brief delay before retry
            }
        }
    }

    // ── Primary exhausted — try fallback ──────────────────────────
    circuitBreaker.recordFailure();
    logger.info(`Falling back to ${fallbackName}`, {
        reason: lastError?.message,
    });

    const cbResult = await callFallbackWithTracking(callFallback, message, mode, enrichedPrompt, fallbackName);
    return { ...cbResult, tier, resolvedProvider, fallbackTriggered: true };
}

// ── Helpers ───────────────────────────────────────────────────────
async function callFallbackWithTracking(
    callFn: typeof callGemini,
    message: string,
    mode: "execution" | "conversation",
    systemPrompt: string,
    providerName: string
): Promise<AIResponse> {
    try {
        const result = await callFn(message, mode, systemPrompt);

        trackUsage({
            timestamp: Date.now(),
            provider: providerName,
            tokens: result.tokens.total,
            latencyMs: result.latencyMs,
            success: true,
        });

        return result;
    } catch (err: any) {
        trackUsage({
            timestamp: Date.now(),
            provider: providerName,
            tokens: 0,
            latencyMs: 0,
            success: false,
        });
        throw err;
    }
}

function sleep(ms: number) {
    return new Promise((resolve) => setTimeout(resolve, ms));
}
