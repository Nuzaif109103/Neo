// ── Groq Service ──────────────────────────────────────────────────
// Calls Groq API (OpenAI-compatible) with timeout protection.

import { logger } from "@/backend/utils/logger";
import type { AIResponse } from "./geminiService";

const GROQ_MODEL = "meta-llama/llama-4-scout-17b-16e-instruct";
const TIMEOUT_MS = 12_000;

export async function callGroq(
    message: string,
    mode: "execution" | "conversation",
    systemPrompt: string
): Promise<AIResponse> {
    const apiKey = process.env.GROQ_API_KEY;
    if (!apiKey) throw new Error("GROQ_API_KEY is not set");

    const url = "https://api.groq.com/openai/v1/chat/completions";

    const startTime = Date.now();

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), TIMEOUT_MS);

    try {
        logger.info("Calling Groq", { model: GROQ_MODEL, mode });

        const response = await fetch(url, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${apiKey}`,
            },
            signal: controller.signal,
            body: JSON.stringify({
                model: GROQ_MODEL,
                messages: [
                    { role: "system", content: systemPrompt },
                    { role: "user", content: message },
                ],
                temperature: mode === "conversation" ? 0.8 : 0.3,
                max_tokens: mode === "conversation" ? 1024 : 2048,
                top_p: 0.9,
            }),
        });

        const latencyMs = Date.now() - startTime;

        if (!response.ok) {
            const errorBody = await response.text().catch(() => "");
            logger.error("Groq API error response", { status: response.status, body: errorBody });
            const error: any = new Error(`Groq API error: ${response.status}`);
            error.status = response.status;
            error.body = errorBody;
            throw error;
        }

        const data = await response.json();

        const content =
            data?.choices?.[0]?.message?.content || "No response generated.";

        const usage = data?.usage || {};
        const tokens = {
            input: usage.prompt_tokens || 0,
            output: usage.completion_tokens || 0,
            total: usage.total_tokens || 0,
        };

        logger.info("Groq response received", { latencyMs, tokens: tokens.total });

        return { content, provider: "groq", tokens, latencyMs };
    } catch (err: any) {
        if (err.name === "AbortError") {
            const error: any = new Error(`Groq timeout after ${TIMEOUT_MS}ms`);
            error.status = 408;
            error.isTimeout = true;
            throw error;
        }
        throw err;
    } finally {
        clearTimeout(timeout);
    }
}
