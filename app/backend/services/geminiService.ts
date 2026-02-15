// ── Gemini Service ────────────────────────────────────────────────
// Calls Google Gemini API with timeout protection.

import { logger } from "@/backend/utils/logger";

const GEMINI_MODEL = "gemini-2.0-flash";
const TIMEOUT_MS = 12_000;

export interface AIResponse {
    content: string;
    provider: "gemini" | "groq" | "system";
    tokens: { input: number; output: number; total: number };
    latencyMs: number;
    metadata?: Record<string, any>;
}

export async function callGemini(
    message: string,
    mode: "execution" | "conversation",
    systemPrompt: string
): Promise<AIResponse> {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) throw new Error("GEMINI_API_KEY is not set");

    const url = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${apiKey}`;

    const startTime = Date.now();

    // Timeout via AbortController
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), TIMEOUT_MS);

    try {
        logger.info("Calling Gemini", { model: GEMINI_MODEL, mode });

        const response = await fetch(url, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            signal: controller.signal,
            body: JSON.stringify({
                contents: [
                    {
                        role: "user",
                        parts: [{ text: `${systemPrompt}\n\nUser: ${message}` }],
                    },
                ],
                generationConfig: {
                    temperature: mode === "conversation" ? 0.8 : 0.3,
                    maxOutputTokens: mode === "conversation" ? 1024 : 2048,
                    topP: 0.9,
                },
            }),
        });

        const latencyMs = Date.now() - startTime;

        if (!response.ok) {
            const errorBody = await response.text().catch(() => "");
            logger.error("Gemini API error response", { status: response.status, body: errorBody });
            const error: any = new Error(`Gemini API error: ${response.status}`);
            error.status = response.status;
            error.body = errorBody;
            throw error;
        }

        const data = await response.json();

        // Extract content
        const content =
            data?.candidates?.[0]?.content?.parts?.[0]?.text || "No response generated.";

        // Extract token usage
        const usage = data?.usageMetadata || {};
        const tokens = {
            input: usage.promptTokenCount || 0,
            output: usage.candidatesTokenCount || 0,
            total: (usage.promptTokenCount || 0) + (usage.candidatesTokenCount || 0),
        };

        logger.info("Gemini response received", { latencyMs, tokens: tokens.total });

        return { content, provider: "gemini", tokens, latencyMs };
    } catch (err: any) {
        if (err.name === "AbortError") {
            const error: any = new Error(`Gemini timeout after ${TIMEOUT_MS}ms`);
            error.status = 408;
            error.isTimeout = true;
            throw error;
        }
        throw err;
    } finally {
        clearTimeout(timeout);
    }
}
