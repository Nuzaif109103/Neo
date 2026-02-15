// ── Chat API Route ────────────────────────────────────────────────
// POST /api/chat
// Accepts { message: string } and returns AI response.

import { NextRequest, NextResponse } from "next/server";
import { validateChatRequest } from "@/backend/middleware/validation";
import { routeAIRequest, getUsageStats } from "@/backend/services/aiRouter";
import { getUserTier, getTierInfo } from "@/backend/services/userContext";
import { historyService } from "@/backend/services/historyService";
import { logger } from "@/backend/utils/logger";

export async function POST(req: NextRequest) {
    const requestId = `req-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

    try {
        // ── Parse body ────────────────────────────────────────────
        const body = await req.json().catch(() => null);
        if (!body) {
            return NextResponse.json(
                { error: "Invalid JSON body" },
                { status: 400 }
            );
        }

        // ── Validate ──────────────────────────────────────────────
        const validation = validateChatRequest(body.message);
        if (!validation.valid) {
            return NextResponse.json(
                { error: validation.error },
                { status: 400 }
            );
        }

        logger.info("Chat request received", {
            requestId,
            mode: validation.mode,
            inputLength: validation.sanitizedInput.length,
        });

        // ── Route to AI ───────────────────────────────────────────
        const requestedProvider = body.provider; // frontend may send preference
        const result = await routeAIRequest(
            validation.sanitizedInput,
            validation.mode,
            requestedProvider
        );

        logger.info("Chat response sent", {
            requestId,
            provider: result.provider,
            tokens: result.tokens.total,
            latencyMs: result.latencyMs,
        });

        // ── Persist to History ───────────────────────────────────
        let conversationId = body.conversationId || null;
        try {
            // Create conversation if none provided
            if (!conversationId) {
                const resolvedModel = (result.resolvedProvider === "gemini" || result.resolvedProvider === "groq")
                    ? result.resolvedProvider
                    : "groq";
                const conv = historyService.createConversation(resolvedModel);
                conversationId = conv.id;
            }
            // Save user message
            historyService.addMessage(conversationId, "user", validation.sanitizedInput, "system");

            // Save assistant message
            const provider = (result.provider === "gemini" || result.provider === "groq")
                ? result.provider as "groq" | "gemini"
                : "system";
            historyService.addMessage(conversationId, "assistant", result.content, provider);
        } catch (histErr) {
            // Never block AI response for history errors
            console.error("History save failed", histErr);
        }

        return NextResponse.json({
            content: result.content,
            provider: result.provider,
            mode: validation.mode,
            tokens: result.tokens,
            latencyMs: result.latencyMs,
            tier: result.tier,
            resolvedProvider: result.resolvedProvider,
            fallbackTriggered: result.fallbackTriggered,
            conversationId,
        });
    } catch (err: any) {
        logger.error("Chat request failed", {
            requestId,
            error: err?.message,
            status: err?.status,
        });

        // Distinguish between known and unknown errors
        const status = err?.status || 500;
        const message =
            status >= 500
                ? "AI service is temporarily unavailable. Please try again."
                : err?.message || "An unexpected error occurred.";

        return NextResponse.json(
            { error: message },
            { status }
        );
    }
}

// GET /api/chat — Returns usage stats + tier info
export async function GET() {
    const tier = getUserTier();
    return NextResponse.json({
        ...getUsageStats(),
        ...getTierInfo(tier),
    });
}
