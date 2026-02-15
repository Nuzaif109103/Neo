// ── Memory API Route ──────────────────────────────────────────────
// GET    /api/memory  → returns full memory state
// PUT    /api/memory  → partial update
// DELETE /api/memory  → clear all memory

import { NextRequest, NextResponse } from "next/server";
import { getMemory, updateMemory, clearMemory, type UserMemory } from "@/backend/services/memoryService";
import { logger } from "@/backend/utils/logger";

// ── GET — Read Memory ─────────────────────────────────────────────
export async function GET() {
    try {
        const memory = getMemory();
        return NextResponse.json(memory);
    } catch (err: any) {
        logger.error("Memory GET failed", { error: err?.message });
        return NextResponse.json({ error: "Failed to read memory" }, { status: 500 });
    }
}

// ── PUT — Update Memory ───────────────────────────────────────────
export async function PUT(req: NextRequest) {
    try {
        const body = await req.json().catch(() => null);
        if (!body || typeof body !== "object") {
            return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
        }

        // Validate fields if provided
        if (body.preferences) {
            const { responseDepth, prefersCodeFirst, tone } = body.preferences;
            if (responseDepth && !["short", "detailed"].includes(responseDepth)) {
                return NextResponse.json({ error: "Invalid responseDepth: must be 'short' or 'detailed'" }, { status: 400 });
            }
            if (prefersCodeFirst !== undefined && typeof prefersCodeFirst !== "boolean") {
                return NextResponse.json({ error: "Invalid prefersCodeFirst: must be boolean" }, { status: 400 });
            }
            if (tone && !["formal", "casual"].includes(tone)) {
                return NextResponse.json({ error: "Invalid tone: must be 'formal' or 'casual'" }, { status: 400 });
            }
        }

        if (body.skillLevel && !["beginner", "intermediate", "advanced"].includes(body.skillLevel)) {
            return NextResponse.json({ error: "Invalid skillLevel" }, { status: 400 });
        }

        if (body.activeProject !== undefined && body.activeProject !== null) {
            const p = body.activeProject;
            if (typeof p.name !== "string") {
                return NextResponse.json({ error: "activeProject.name must be a string" }, { status: 400 });
            }
            if (!Array.isArray(p.techStack) || !Array.isArray(p.goals) || !Array.isArray(p.constraints)) {
                return NextResponse.json({ error: "activeProject arrays must be arrays" }, { status: 400 });
            }
        }

        if (body.memoryEnabled !== undefined && typeof body.memoryEnabled !== "boolean") {
            return NextResponse.json({ error: "memoryEnabled must be boolean" }, { status: 400 });
        }

        // Build safe partial update
        const partial: Partial<UserMemory> = {};
        if (body.preferences) partial.preferences = body.preferences;
        if (body.skillLevel) partial.skillLevel = body.skillLevel;
        if (body.activeProject !== undefined) partial.activeProject = body.activeProject;
        if (body.memoryEnabled !== undefined) partial.memoryEnabled = body.memoryEnabled;
        if (body.conversationSummaries) partial.conversationSummaries = body.conversationSummaries;

        const updated = updateMemory(partial);
        return NextResponse.json(updated);
    } catch (err: any) {
        logger.error("Memory PUT failed", { error: err?.message });
        return NextResponse.json({ error: "Failed to update memory" }, { status: 500 });
    }
}

// ── DELETE — Clear Memory ─────────────────────────────────────────
export async function DELETE() {
    try {
        const reset = clearMemory();
        return NextResponse.json(reset);
    } catch (err: any) {
        logger.error("Memory DELETE failed", { error: err?.message });
        return NextResponse.json({ error: "Failed to clear memory" }, { status: 500 });
    }
}
