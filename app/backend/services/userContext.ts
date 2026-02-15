// ── User Context ──────────────────────────────────────────────────
// Tier-based provider resolution. Backend is the source of truth.
//
// Currently simulated via USER_TIER env var.
// Replace getUserTier() with real auth lookup when ready.

import { logger } from "@/backend/utils/logger";

// ── Types ─────────────────────────────────────────────────────────
export type UserTier = "free" | "pro";
export type ProviderName = "groq" | "gemini";

// ── Tier Resolution ───────────────────────────────────────────────
export function getUserTier(): UserTier {
    const tier = process.env.USER_TIER?.toLowerCase();
    if (tier === "pro") return "pro";
    return "free"; // default — safe fallback
}

// ── Provider Resolution ───────────────────────────────────────────
// This is the ONLY place provider logic exists.
// No duplicate logic anywhere else.
export function resolveProvider(
    tier: UserTier,
    requested?: ProviderName
): ProviderName {
    // Free users → always Groq. No exceptions.
    if (tier === "free") {
        return "groq";
    }

    // Pro users → honor their selection if valid
    if (requested && (requested === "groq" || requested === "gemini")) {
        return requested;
    }

    // Pro default → Gemini
    return "gemini";
}

// ── Tier Feature Gates ────────────────────────────────────────────
export function canAccessProvider(tier: UserTier, provider: ProviderName): boolean {
    if (tier === "pro") return true;
    return provider === "groq";
}

export function canUploadFiles(tier: UserTier): boolean {
    return tier === "pro";
}

export function getContextLimit(tier: UserTier): number {
    return tier === "pro" ? 4096 : 1024;
}

export function getTierInfo(tier: UserTier) {
    return {
        tier,
        allowedProviders: tier === "pro" ? ["groq", "gemini"] as const : ["groq"] as const,
        maxContextTokens: getContextLimit(tier),
        fileUpload: canUploadFiles(tier),
        features: tier === "pro"
            ? ["gemini_access", "file_analysis", "large_context", "advanced_reasoning", "priority_queue"]
            : ["groq_access", "basic_chat", "short_context"],
    };
}
