// ── Request Validation Middleware ──────────────────────────────────
// Validates incoming chat requests before hitting the AI router.

import { logger } from "@/backend/utils/logger";

const MAX_INPUT_LENGTH = 4000;

// Patterns that suggest prompt injection or abuse
const MALICIOUS_PATTERNS = [
    /ignore\s+(all\s+)?(previous|above|prior)\s+(instructions|prompts)/i,
    /you\s+are\s+now\s+(a|an)\s+/i,
    /system\s*:\s*/i,
    /\]\]\s*>\s*/i, // XML injection
    /<\s*script/i,
];

export interface ValidationResult {
    valid: boolean;
    error?: string;
    mode: "execution" | "conversation";
    sanitizedInput: string;
}

export function validateChatRequest(message: unknown): ValidationResult {
    // ── Type check ────────────────────────────────────────────────
    if (typeof message !== "string") {
        return { valid: false, error: "Message must be a string", mode: "conversation", sanitizedInput: "" };
    }

    const trimmed = message.trim();

    // ── Empty check ───────────────────────────────────────────────
    if (!trimmed) {
        return { valid: false, error: "Message cannot be empty", mode: "conversation", sanitizedInput: "" };
    }

    // ── Length check ──────────────────────────────────────────────
    if (trimmed.length > MAX_INPUT_LENGTH) {
        return {
            valid: false,
            error: `Message exceeds maximum length of ${MAX_INPUT_LENGTH} characters`,
            mode: "conversation",
            sanitizedInput: "",
        };
    }

    // ── Malicious pattern check ───────────────────────────────────
    for (const pattern of MALICIOUS_PATTERNS) {
        if (pattern.test(trimmed)) {
            logger.warn("Malicious pattern detected in input", { pattern: pattern.source });
            return {
                valid: false,
                error: "Input contains disallowed patterns",
                mode: "conversation",
                sanitizedInput: "",
            };
        }
    }

    // ── Mode detection ────────────────────────────────────────────
    const mode = trimmed.startsWith("/") ? "execution" : "conversation";

    return {
        valid: true,
        mode,
        sanitizedInput: trimmed,
    };
}
