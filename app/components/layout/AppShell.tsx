"use client";

import { useState, useCallback, useEffect } from "react";
import { cn } from "@/lib/utils";
import Background from "@/components/ui/Background";
import StatusBar from "@/components/ui/StatusBar";
import CommandCenter from "@/components/ui/CommandCenter";
import FloatingControls from "@/components/ui/FloatingControls";
import OverlayPanels from "@/components/ui/OverlayPanels";
import CommandPalette from "@/components/ui/CommandPalette";

// ── System State Type ─────────────────────────────────────────────
export type SystemState = "idle" | "processing" | "panel-open" | "focus" | "execution";
type UIMode = "command" | "chat";
type UserTier = "free" | "pro";
export type BackgroundType = "default" | "image" | "video";

// ── AppShell ──────────────────────────────────────────────────────
export default function AppShell() {
    const [systemState, setSystemState] = useState<SystemState>("idle");
    const [activePanel, setActivePanel] = useState<string | null>(null);
    const [isPaletteOpen, setIsPaletteOpen] = useState(false);
    const [uiMode, setUIMode] = useState<UIMode>("command");

    const [activeModel, setActiveModel] = useState<"gemini" | "groq">("groq"); // default to free tier
    const [userTier, setUserTier] = useState<UserTier>("free");
    const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
    const [loadedMessages, setLoadedMessages] = useState<any[] | null>(null);
    const [backgroundType, setBackgroundType] = useState<BackgroundType>("default");
    const [backgroundValue, setBackgroundValue] = useState<string | null>(null);

    // ── Load Background Preference from localStorage ─────────────
    useEffect(() => {
        try {
            const saved = localStorage.getItem("neo-background");
            if (saved) {
                const config = JSON.parse(saved);
                if (config.type) setBackgroundType(config.type);
                if (config.value) setBackgroundValue(config.value);
            }
        } catch { /* silent */ }
    }, []);

    const handleBackgroundChange = useCallback((type: BackgroundType, value: string | null) => {
        setBackgroundType(type);
        setBackgroundValue(value);
        try {
            localStorage.setItem("neo-background", JSON.stringify({ type, value }));
        } catch { /* silent */ }
    }, []);

    // ── Fetch Tier on Mount ───────────────────────────────────────
    useEffect(() => {
        fetch("/api/chat")
            .then((res) => res.json())
            .then((data) => {
                if (data.tier) {
                    setUserTier(data.tier);
                    // Free users are locked to Groq
                    if (data.tier === "free") setActiveModel("groq");
                }
            })
            .catch(() => { }); // silently fail — defaults are safe
    }, []);

    // ── State Management ──────────────────────────────────────────
    const handleStateChange = useCallback((newState: SystemState) => {
        setSystemState(newState);
    }, []);

    const handlePanelToggle = useCallback(
        (panelId: string) => {
            if (activePanel === panelId) {
                setActivePanel(null);
                setSystemState("idle");
            } else {
                setActivePanel(panelId);
                setSystemState("panel-open");
            }
        },
        [activePanel]
    );

    const handlePanelClose = useCallback(() => {
        setActivePanel(null);
        setSystemState("idle");
    }, []);

    // ── Command Palette Execution ─────────────────────────────────
    const handlePaletteExecute = useCallback((command: string) => {
        setSystemState("processing");
        setTimeout(() => {
            setSystemState("idle");
        }, 3500);
    }, []);

    // ── Conversation History Handlers ─────────────────────────
    const handleLoadConversation = useCallback(async (id: string) => {
        try {
            const res = await fetch(`/api/conversations/${id}`);
            if (!res.ok) return;
            const data = await res.json();
            setActiveConversationId(id);
            // Map to ConversationBlock format for CommandCenter
            const blocks = data.messages.map((m: any) => ({
                id: m.id,
                role: m.role === "user" ? "user" : "system",
                responseType: "conversation" as const,
                command: m.content,
                content: m.content,
                status: "success" as const,
                tokens: 0,
                timeMs: 0,
                timestamp: new Date(m.createdAt),
            }));
            setLoadedMessages(blocks);
        } catch { /* silent */ }
    }, []);

    const handleNewChat = useCallback(() => {
        setActiveConversationId(null);
        setLoadedMessages([]);
    }, []);

    const handleConversationCreated = useCallback((id: string) => {
        setActiveConversationId(id);
    }, []);

    // ── Global Keyboard Shortcuts ─────────────────────────────────
    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if ((e.metaKey || e.ctrlKey) && e.key === "k") {
                e.preventDefault();
                setIsPaletteOpen((prev) => !prev);
            }

            if (e.key === "Escape") {
                if (isPaletteOpen) {
                    setIsPaletteOpen(false);
                } else if (activePanel) {
                    handlePanelClose();
                }
            }
        };

        window.addEventListener("keydown", handleKeyDown);
        return () => window.removeEventListener("keydown", handleKeyDown);
    }, [activePanel, isPaletteOpen, handlePanelClose]);

    return (
        <div
            className={cn(
                "relative w-screen h-screen overflow-hidden select-none",
                "transition-all duration-500"
            )}
        >
            {/* ── Layer 0: Background ──────────────────────────────── */}
            <Background backgroundType={backgroundType} backgroundValue={backgroundValue} />

            {/* ── Background Glow Reduction (chat mode) ────────────── */}
            <div
                className={cn(
                    "fixed inset-0 pointer-events-none z-[1] transition-opacity duration-700",
                    uiMode === "chat" ? "bg-black/15 opacity-100" : "opacity-0"
                )}
            />

            {/* ── Layer 1: Status Bar ──────────────────────────────── */}
            <StatusBar systemState={systemState} />

            {/* ── Layer 2: Main Content (dimmed when panel open) ──── */}
            <div
                className={cn(
                    "transition-all duration-500 h-full",
                    activePanel
                        ? "opacity-40 scale-[0.98] blur-[1px]"
                        : "opacity-100 scale-100"
                )}
            >
                <CommandCenter
                    systemState={systemState}
                    onStateChange={handleStateChange}
                    onModeChange={setUIMode}
                    activeModel={activeModel}
                    userTier={userTier}
                    conversationId={activeConversationId}
                    initialMessages={loadedMessages}
                    onConversationCreated={handleConversationCreated}
                />
            </div>

            {/* ── Layer 3: Floating Controls ───────────────────────── */}
            <FloatingControls
                activePanel={activePanel}
                onToggle={handlePanelToggle}
            />

            {/* ── Layer 4: Overlay Panels ──────────────────────────── */}
            <OverlayPanels
                activePanel={activePanel}
                onClose={handlePanelClose}
                activeModel={activeModel}
                onModelChange={setActiveModel}
                userTier={userTier}
                onLoadConversation={handleLoadConversation}
                onNewChat={handleNewChat}
                backgroundType={backgroundType}
                onBackgroundChange={handleBackgroundChange}
            />

            {/* ── Layer 5: Command Palette (Ctrl+K) ────────────────── */}
            <CommandPalette
                isOpen={isPaletteOpen}
                onClose={() => setIsPaletteOpen(false)}
                onExecute={handlePaletteExecute}
            />

            {/* ── Focus Mode Overlay ───────────────────────────────── */}
            {systemState === "focus" && (
                <div className="fixed inset-0 pointer-events-none z-20 bg-black/10 transition-opacity duration-500" />
            )}
        </div>
    );
}
