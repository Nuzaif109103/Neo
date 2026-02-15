"use client";

import { useState, useCallback, useEffect } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { cn } from "@/lib/utils";
import {
    X,
    Zap,
    Shield,
    ToggleLeft,
    ToggleRight,
    Trash2,
    LogOut,
    Moon,
    Sun,
    Focus,
    RefreshCw,
    Clock,
    Database,
    User as UserIcon,
    Mail,
    Crown,
    Activity,
    Lock,
    Sparkles,
    ChevronRight,
    ChevronDown,
    Brain,
    Pencil,
    Code2,
    MessageSquare,
    FolderOpen,
    Plus,
    Cpu,
    Upload,
    Image,
    Film,
    RotateCcw,
} from "lucide-react";

// ── Types ─────────────────────────────────────────────────────────
interface OverlayPanelsProps {
    activePanel: string | null;
    onClose: () => void;
    activeModel: "gemini" | "groq";
    onModelChange: (model: "gemini" | "groq") => void;
    userTier: "free" | "pro";
    onLoadConversation?: (id: string) => void;
    onNewChat?: () => void;
    backgroundType?: "default" | "image" | "video";
    onBackgroundChange?: (type: "default" | "image" | "video", value: string | null) => void;
}

// ── Model Data ────────────────────────────────────────────────────
const MODELS = [
    {
        id: "gemini" as const,
        name: "Gemini",
        description: "Google's flagship multimodal AI",
        badge: "gemini-2.0-flash",
        color: "text-blue-400",
        borderActive: "border-blue-500/40",
        bgActive: "bg-blue-500/[0.06]",
        glowActive: "shadow-[0_0_20px_rgba(59,130,246,0.15)]",
    },
    {
        id: "groq" as const,
        name: "Groq",
        description: "Ultra-fast LPU inference engine",
        badge: "llama-4-scout",
        color: "text-orange-400",
        borderActive: "border-orange-500/40",
        bgActive: "bg-orange-500/[0.06]",
        glowActive: "shadow-[0_0_20px_rgba(249,115,22,0.15)]",
    },
];

// ══════════════════════════════════════════════════════════════════
export default function OverlayPanels({
    activePanel,
    onClose,
    activeModel,
    onModelChange,
    userTier,
    onLoadConversation,
    onNewChat,
    backgroundType = "default",
    onBackgroundChange,
}: OverlayPanelsProps) {
    // ── Local panel state ─────────────────────────────────────────
    const [darkTheme, setDarkTheme] = useState(true);
    const [focusMode, setFocusMode] = useState(false);
    const [autoFallback, setAutoFallback] = useState(true);
    const [showUpgrade, setShowUpgrade] = useState(false);

    // ── Memory state (live from API) ─────────────────────────────
    const [memory, setMemory] = useState<any>(null);
    const [memoryLoading, setMemoryLoading] = useState(false);
    const [memorySaving, setMemorySaving] = useState(false);

    const fetchMemory = useCallback(async () => {
        setMemoryLoading(true);
        try {
            const res = await fetch("/api/memory");
            const data = await res.json();
            setMemory(data);
        } catch { /* silent */ }
        setMemoryLoading(false);
    }, []);

    const saveMemory = useCallback(async (partial: any) => {
        setMemorySaving(true);
        try {
            const res = await fetch("/api/memory", {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(partial),
            });
            const data = await res.json();
            if (res.ok) setMemory(data);
        } catch { /* silent */ }
        setMemorySaving(false);
    }, []);

    const clearAllMemory = useCallback(async () => {
        setMemorySaving(true);
        try {
            const res = await fetch("/api/memory", { method: "DELETE" });
            const data = await res.json();
            if (res.ok) setMemory(data);
        } catch { /* silent */ }
        setMemorySaving(false);
    }, []);

    // Fetch memory when memory panel opens
    useEffect(() => {
        if (activePanel === "memory" && !memory) {
            fetchMemory();
        }
    }, [activePanel, memory, fetchMemory]);

    // ── History state (live from API) ───────────────────────────
    const [conversations, setConversations] = useState<any[]>([]);
    const [historyLoading, setHistoryLoading] = useState(false);

    const fetchHistory = useCallback(async () => {
        setHistoryLoading(true);
        try {
            const res = await fetch("/api/conversations");
            const data = await res.json();
            setConversations(data.conversations || []);
        } catch { /* silent */ }
        setHistoryLoading(false);
    }, []);

    const handleDeleteConversation = useCallback(async (id: string) => {
        try {
            await fetch(`/api/conversations/${id}`, { method: "DELETE" });
            setConversations((prev) => prev.filter((c) => c.id !== id));
        } catch { /* silent */ }
    }, []);

    // Fetch history when history panel opens
    useEffect(() => {
        if (activePanel === "history") {
            fetchHistory();
        }
    }, [activePanel, fetchHistory]);

    // Group conversations by date
    const groupedConversations = useCallback(() => {
        const now = new Date();
        const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
        const yesterday = today - 86400000;

        const groups: { label: string; items: any[] }[] = [
            { label: "Today", items: [] },
            { label: "Yesterday", items: [] },
            { label: "Earlier", items: [] },
        ];

        for (const conv of conversations) {
            if (conv.updatedAt >= today) groups[0].items.push(conv);
            else if (conv.updatedAt >= yesterday) groups[1].items.push(conv);
            else groups[2].items.push(conv);
        }

        return groups.filter((g) => g.items.length > 0);
    }, [conversations]);

    const panelTitle = (): string => {
        switch (activePanel) {
            case "history": return "History";
            case "models": return "Models";
            case "memory": return "Memory";
            case "profile": return "Profile";
            case "settings": return "System";
            default: return "";
        }
    };

    // ── Toggle Switch Component ───────────────────────────────────
    const Toggle = ({ on, onToggle, label }: { on: boolean; onToggle: () => void; label: string }) => (
        <button
            onClick={onToggle}
            className="w-full flex items-center justify-between px-4 py-3 rounded-xl bg-white/[0.03] border border-white/[0.05] hover:border-white/10 transition-all cursor-pointer"
        >
            <span className="text-[13px] text-white/70">{label}</span>
            {on ? (
                <ToggleRight size={22} className="text-emerald-400" />
            ) : (
                <ToggleLeft size={22} className="text-white/25" />
            )}
        </button>
    );

    // ── Panel Content ─────────────────────────────────────────────
    const renderContent = () => {
        switch (activePanel) {
            // ── HISTORY ───────────────────────────────────────────
            case "history":
                if (historyLoading) {
                    return (
                        <div className="flex items-center justify-center py-12">
                            <div className="text-[11px] text-white/25 animate-pulse">Loading history…</div>
                        </div>
                    );
                }

                return (
                    <div className="space-y-3">
                        {/* New Chat Button */}
                        <button
                            onClick={() => { onNewChat?.(); onClose(); }}
                            className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white/[0.04] border border-white/[0.08] text-white/60 hover:text-white/90 hover:bg-white/[0.08] transition-all text-[11px] font-medium cursor-pointer"
                        >
                            <Plus size={12} />
                            New Chat
                        </button>

                        {conversations.length === 0 ? (
                            <div className="text-[11px] text-white/20 italic text-center py-8">No conversations yet</div>
                        ) : (
                            <div className="space-y-4 max-h-[400px] overflow-y-auto pr-1 scrollbar-thin">
                                {groupedConversations().map((group) => (
                                    <div key={group.label} className="space-y-1.5">
                                        <span className="text-[10px] text-white/25 uppercase tracking-wider font-mono px-1">
                                            {group.label}
                                        </span>
                                        {group.items.map((conv: any) => (
                                            <div
                                                key={conv.id}
                                                onClick={() => { onLoadConversation?.(conv.id); onClose(); }}
                                                className="group flex items-center justify-between px-3 py-2.5 rounded-lg bg-white/[0.02] border border-white/[0.04] hover:bg-white/[0.05] hover:border-white/[0.08] transition-all cursor-pointer"
                                            >
                                                <div className="flex items-center gap-2.5 min-w-0">
                                                    {conv.modelUsed === "gemini" ? (
                                                        <Cpu size={11} className="text-blue-400/50 shrink-0" />
                                                    ) : (
                                                        <Zap size={11} className="text-orange-400/50 shrink-0" />
                                                    )}
                                                    <div className="min-w-0">
                                                        <div className="text-[11px] text-white/60 truncate">{conv.title}</div>
                                                        <div className="text-[9px] text-white/20 font-mono">
                                                            {new Date(conv.updatedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                                                        </div>
                                                    </div>
                                                </div>
                                                <button
                                                    onClick={(e) => { e.stopPropagation(); handleDeleteConversation(conv.id); }}
                                                    className="opacity-0 group-hover:opacity-100 text-red-400/40 hover:text-red-400 transition-all cursor-pointer p-1"
                                                >
                                                    <Trash2 size={11} />
                                                </button>
                                            </div>
                                        ))}
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                );

            // ── MODELS ────────────────────────────────────────────
            case "models":
                return (
                    <div className="space-y-3">
                        {/* Upgrade Modal */}
                        <AnimatePresence>
                            {showUpgrade && (
                                <motion.div
                                    initial={{ opacity: 0, y: -10 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    exit={{ opacity: 0, y: -10 }}
                                    className="rounded-xl border border-amber-500/20 bg-amber-500/[0.04] p-4 mb-4"
                                >
                                    <div className="flex items-center gap-2 mb-3">
                                        <Sparkles size={14} className="text-amber-400" />
                                        <span className="text-[13px] font-semibold text-amber-300">Unlock Pro</span>
                                    </div>
                                    <div className="space-y-1.5 mb-4">
                                        {[
                                            "Access Gemini",
                                            "File analysis",
                                            "Larger context window",
                                            "Advanced reasoning",
                                        ].map((benefit, i) => (
                                            <div key={i} className="flex items-center gap-2 text-[11px] text-white/50">
                                                <ChevronRight size={10} className="text-amber-400/60" />
                                                {benefit}
                                            </div>
                                        ))}
                                    </div>
                                    <div className="flex gap-2">
                                        <button className="flex-1 text-[11px] font-medium px-3 py-2 rounded-lg bg-amber-500/20 text-amber-300 hover:bg-amber-500/30 transition-all cursor-pointer">
                                            Upgrade to Pro
                                        </button>
                                        <button
                                            onClick={() => setShowUpgrade(false)}
                                            className="text-[11px] px-3 py-2 rounded-lg text-white/30 hover:text-white/50 transition-all cursor-pointer"
                                        >
                                            Later
                                        </button>
                                    </div>
                                </motion.div>
                            )}
                        </AnimatePresence>

                        {MODELS.map((model) => {
                            const isActive = activeModel === model.id;
                            const isLocked = userTier === "free" && model.id === "gemini";

                            return (
                                <div
                                    key={model.id}
                                    className={cn(
                                        "rounded-xl border p-4 transition-all duration-300",
                                        isLocked
                                            ? "border-white/[0.04] bg-white/[0.01] opacity-60"
                                            : isActive
                                                ? `${model.borderActive} ${model.bgActive} ${model.glowActive}`
                                                : "border-white/[0.06] bg-white/[0.02] hover:border-white/10"
                                    )}
                                >
                                    <div className="flex items-start justify-between">
                                        <div>
                                            <div className="flex items-center gap-2">
                                                <span className={cn("text-sm font-semibold", isActive ? model.color : "text-white/80")}>
                                                    {model.name}
                                                </span>
                                                <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-white/[0.05] text-white/30">
                                                    {model.badge}
                                                </span>
                                                {isLocked && (
                                                    <span className="flex items-center gap-1 text-[9px] font-mono px-1.5 py-0.5 rounded bg-amber-500/10 text-amber-400/70">
                                                        <Lock size={8} />
                                                        Premium
                                                    </span>
                                                )}
                                                {userTier === "free" && model.id === "groq" && (
                                                    <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-400/70">
                                                        Default
                                                    </span>
                                                )}
                                            </div>
                                            <p className="text-[11px] text-white/40 mt-1">{model.description}</p>
                                        </div>
                                        <div className={cn(
                                            "text-[9px] font-mono uppercase tracking-wider px-2 py-1 rounded-full",
                                            isLocked
                                                ? "bg-amber-500/10 text-amber-400/50"
                                                : isActive
                                                    ? "bg-emerald-500/15 text-emerald-400"
                                                    : "bg-white/[0.04] text-white/25"
                                        )}>
                                            {isLocked ? "Locked" : isActive ? "Active" : "Standby"}
                                        </div>
                                    </div>

                                    <div className="flex items-center justify-between mt-3 pt-3 border-t border-white/[0.04]">
                                        <div className="flex items-center gap-1.5 text-[10px] text-white/25 font-mono">
                                            <Clock size={10} />
                                            <span>{isActive ? "~400ms" : "—"}</span>
                                        </div>
                                        <button
                                            onClick={() => {
                                                if (isLocked) {
                                                    setShowUpgrade(true);
                                                } else if (!isActive) {
                                                    onModelChange(model.id);
                                                }
                                            }}
                                            disabled={isActive && !isLocked}
                                            className={cn(
                                                "text-[11px] font-medium px-3 py-1.5 rounded-lg transition-all cursor-pointer",
                                                isLocked
                                                    ? "bg-amber-500/10 text-amber-400/70 hover:bg-amber-500/20 hover:text-amber-300"
                                                    : isActive
                                                        ? "bg-white/[0.04] text-white/20 cursor-default"
                                                        : "bg-white/[0.06] text-white/60 hover:bg-white/[0.10] hover:text-white/90"
                                            )}
                                        >
                                            {isLocked ? "Upgrade" : isActive ? "Current" : "Set Active"}
                                        </button>
                                    </div>
                                </div>
                            );
                        })}

                        {/* Fallback toggle */}
                        <div className="mt-4 pt-2">
                            <Toggle on={autoFallback} onToggle={() => setAutoFallback(!autoFallback)} label="Auto-fallback on failure" />
                            <p className="text-[10px] text-white/20 mt-2 px-1">
                                Automatically switches to the standby model if the active one fails or is rate-limited.
                            </p>
                        </div>
                    </div>
                );

            // ── MEMORY ────────────────────────────────────────
            case "memory":
                if (memoryLoading || !memory) {
                    return (
                        <div className="flex items-center justify-center py-12">
                            <div className="text-[11px] text-white/25 animate-pulse">Loading memory…</div>
                        </div>
                    );
                }

                return (
                    <div className="space-y-4">
                        {/* Memory Toggle */}
                        <Toggle
                            on={memory.memoryEnabled}
                            onToggle={() => saveMemory({ memoryEnabled: !memory.memoryEnabled })}
                            label="Conversation Memory"
                        />
                        {memorySaving && (
                            <div className="text-[9px] text-emerald-400/50 font-mono px-1 animate-pulse">Saving…</div>
                        )}

                        {memory.memoryEnabled ? (
                            <>
                                {/* ── Preferences ───────────────────────────────── */}
                                <div className="space-y-2">
                                    <span className="text-[10px] text-white/25 uppercase tracking-wider font-mono px-1 flex items-center gap-1.5">
                                        <Pencil size={9} /> Preferences
                                    </span>

                                    {/* Response Depth */}
                                    <div className="flex items-center justify-between px-3 py-2.5 rounded-lg bg-white/[0.02] border border-white/[0.04]">
                                        <span className="text-[11px] text-white/50">Response Depth</span>
                                        <select
                                            value={memory.preferences.responseDepth}
                                            onChange={(e) => saveMemory({ preferences: { ...memory.preferences, responseDepth: e.target.value } })}
                                            className="text-[10px] bg-white/[0.05] border border-white/[0.08] rounded px-2 py-1 text-white/60 cursor-pointer outline-none"
                                        >
                                            <option value="short">Short</option>
                                            <option value="detailed">Detailed</option>
                                        </select>
                                    </div>

                                    {/* Tone */}
                                    <div className="flex items-center justify-between px-3 py-2.5 rounded-lg bg-white/[0.02] border border-white/[0.04]">
                                        <span className="text-[11px] text-white/50">Tone</span>
                                        <select
                                            value={memory.preferences.tone}
                                            onChange={(e) => saveMemory({ preferences: { ...memory.preferences, tone: e.target.value } })}
                                            className="text-[10px] bg-white/[0.05] border border-white/[0.08] rounded px-2 py-1 text-white/60 cursor-pointer outline-none"
                                        >
                                            <option value="casual">Casual</option>
                                            <option value="formal">Formal</option>
                                        </select>
                                    </div>

                                    {/* Code First */}
                                    <Toggle
                                        on={memory.preferences.prefersCodeFirst}
                                        onToggle={() => saveMemory({ preferences: { ...memory.preferences, prefersCodeFirst: !memory.preferences.prefersCodeFirst } })}
                                        label="Code First"
                                    />
                                </div>

                                {/* ── Skill Level ───────────────────────────────── */}
                                <div className="space-y-2">
                                    <span className="text-[10px] text-white/25 uppercase tracking-wider font-mono px-1 flex items-center gap-1.5">
                                        <Brain size={9} /> Skill Level
                                    </span>
                                    <div className="flex items-center justify-between px-3 py-2.5 rounded-lg bg-white/[0.02] border border-white/[0.04]">
                                        <div>
                                            <span className={cn(
                                                "text-[11px] font-medium capitalize",
                                                memory.skillLevel === "advanced" ? "text-purple-400" :
                                                    memory.skillLevel === "intermediate" ? "text-blue-400" : "text-emerald-400"
                                            )}>
                                                {memory.skillLevel}
                                            </span>
                                            <div className="text-[9px] text-white/20 mt-0.5">Auto-detected. You can override.</div>
                                        </div>
                                        <select
                                            value={memory.skillLevel}
                                            onChange={(e) => saveMemory({ skillLevel: e.target.value })}
                                            className="text-[10px] bg-white/[0.05] border border-white/[0.08] rounded px-2 py-1 text-white/60 cursor-pointer outline-none"
                                        >
                                            <option value="beginner">Beginner</option>
                                            <option value="intermediate">Intermediate</option>
                                            <option value="advanced">Advanced</option>
                                        </select>
                                    </div>
                                </div>

                                {/* ── Active Project ────────────────────────────── */}
                                <div className="space-y-2">
                                    <span className="text-[10px] text-white/25 uppercase tracking-wider font-mono px-1 flex items-center gap-1.5">
                                        <FolderOpen size={9} /> Active Project
                                    </span>
                                    {memory.activeProject ? (
                                        <div className="px-3 py-2.5 rounded-lg bg-white/[0.02] border border-white/[0.04]">
                                            <div className="text-[11px] text-white/60 font-medium">{memory.activeProject.name}</div>
                                            <div className="flex flex-wrap gap-1 mt-1.5">
                                                {memory.activeProject.techStack.map((tech: string, i: number) => (
                                                    <span key={i} className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-white/[0.05] text-white/30">
                                                        {tech}
                                                    </span>
                                                ))}
                                            </div>
                                            <button
                                                onClick={() => saveMemory({ activeProject: null })}
                                                className="text-[10px] text-red-400/50 hover:text-red-400 mt-2 cursor-pointer"
                                            >
                                                Clear Project
                                            </button>
                                        </div>
                                    ) : (
                                        <div className="text-[11px] text-white/20 italic px-3 py-2.5 rounded-lg bg-white/[0.02] border border-white/[0.04]">
                                            No active project
                                        </div>
                                    )}
                                </div>

                                {/* ── Recent Context ────────────────────────────── */}
                                <div className="space-y-2">
                                    <span className="text-[10px] text-white/25 uppercase tracking-wider font-mono px-1 flex items-center gap-1.5">
                                        <MessageSquare size={9} /> Recent Context
                                    </span>
                                    {memory.conversationSummaries.length > 0 ? (
                                        <div className="space-y-1">
                                            {memory.conversationSummaries.slice(-5).reverse().map((s: any, i: number) => (
                                                <div key={i} className="px-3 py-2 rounded-lg bg-white/[0.02] border border-white/[0.04]">
                                                    <div className="text-[10px] text-white/40">{s.summary}</div>
                                                    <div className="text-[8px] text-white/15 font-mono mt-0.5">
                                                        {new Date(s.timestamp).toLocaleTimeString()}
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    ) : (
                                        <div className="text-[11px] text-white/20 italic px-3 py-2.5 rounded-lg bg-white/[0.02] border border-white/[0.04]">
                                            No conversation history yet
                                        </div>
                                    )}
                                </div>
                            </>
                        ) : (
                            <div className="text-[11px] text-white/20 italic px-1 py-4">Memory is disabled</div>
                        )}

                        {/* Clear button */}
                        <button
                            onClick={clearAllMemory}
                            disabled={memorySaving}
                            className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-red-500/[0.06] border border-red-500/15 text-red-400/60 hover:text-red-400 hover:bg-red-500/[0.10] transition-all text-[11px] font-medium cursor-pointer disabled:opacity-30"
                        >
                            <Trash2 size={12} />
                            Clear All Memory
                        </button>
                    </div>
                );

            // ── PROFILE ───────────────────────────────────────────
            case "profile":
                return (
                    <div className="space-y-5">
                        {/* Avatar + Name */}
                        <div className="flex items-center gap-4">
                            <div className="w-14 h-14 rounded-full bg-gradient-to-tr from-brand-primary/40 to-purple-500/30 flex items-center justify-center text-white/70 text-lg font-bold border border-white/10">
                                N
                            </div>
                            <div>
                                <div className="text-sm font-semibold text-white/90">Neo User</div>
                                <div className="flex items-center gap-1.5 mt-0.5">
                                    <Crown size={10} className="text-amber-400/60" />
                                    <span className="text-[10px] text-amber-400/60 uppercase tracking-wider font-mono">Pro</span>
                                </div>
                            </div>
                        </div>

                        {/* Info fields */}
                        <div className="space-y-2">
                            {[
                                { icon: UserIcon, label: "Username", value: "neo_user" },
                                { icon: Mail, label: "Email", value: "user@neo.ai" },
                            ].map((field, i) => (
                                <div key={i} className="flex items-center gap-3 px-3 py-2.5 rounded-lg bg-white/[0.02] border border-white/[0.04]">
                                    <field.icon size={13} className="text-white/20" />
                                    <div>
                                        <div className="text-[9px] text-white/25 uppercase tracking-wider">{field.label}</div>
                                        <div className="text-[12px] text-white/60 font-mono">{field.value}</div>
                                    </div>
                                </div>
                            ))}
                        </div>

                        {/* Usage stats */}
                        <div>
                            <span className="text-[10px] text-white/25 uppercase tracking-wider font-mono px-1">Usage This Month</span>
                            <div className="grid grid-cols-2 gap-2 mt-2">
                                {[
                                    { label: "Requests", value: "1,247" },
                                    { label: "Tokens", value: "84.2k" },
                                    { label: "Avg Latency", value: "420ms" },
                                    { label: "Success Rate", value: "99.1%" },
                                ].map((stat, i) => (
                                    <div key={i} className="px-3 py-2.5 rounded-lg bg-white/[0.02] border border-white/[0.04] text-center">
                                        <div className="text-[13px] font-semibold text-white/70">{stat.value}</div>
                                        <div className="text-[9px] text-white/25 mt-0.5">{stat.label}</div>
                                    </div>
                                ))}
                            </div>
                        </div>

                        {/* Logout */}
                        <button className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white/[0.03] border border-white/[0.06] text-white/40 hover:text-white/70 hover:bg-white/[0.06] transition-all text-[11px] font-medium cursor-pointer">
                            <LogOut size={12} />
                            Sign Out
                        </button>
                    </div>
                );

            // ── SYSTEM ────────────────────────────────────────────
            case "settings":
                return (
                    <div className="space-y-3">
                        <Toggle on={darkTheme} onToggle={() => setDarkTheme(!darkTheme)} label="Dark Theme" />
                        <Toggle on={focusMode} onToggle={() => setFocusMode(!focusMode)} label="Focus Mode" />
                        <Toggle on={autoFallback} onToggle={() => setAutoFallback(!autoFallback)} label="Auto-Fallback" />

                        {/* ── Background Settings ──────────────────────── */}
                        <div className="mt-4 pt-4 border-t border-white/[0.04]">
                            <span className="text-[10px] text-white/25 uppercase tracking-wider font-mono px-1 flex items-center gap-1.5 mb-3">
                                <Image size={9} /> Background
                            </span>
                            <div className="space-y-1.5">
                                {/* Default Gradient */}
                                <button
                                    onClick={() => onBackgroundChange?.("default", null)}
                                    className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg border transition-all text-left cursor-pointer ${backgroundType === "default"
                                            ? "bg-emerald-500/[0.06] border-emerald-500/20 text-white/80"
                                            : "bg-white/[0.02] border-white/[0.04] text-white/50 hover:bg-white/[0.04]"
                                        }`}
                                >
                                    <div className={`w-5 h-5 rounded-md bg-gradient-to-br from-purple-600/40 to-blue-600/20 border ${backgroundType === "default" ? "border-emerald-500/30" : "border-white/10"
                                        }`} />
                                    <div>
                                        <div className="text-[11px]">Default Gradient</div>
                                        <div className="text-[9px] text-white/25">Particles + glow</div>
                                    </div>
                                    {backgroundType === "default" && (
                                        <div className="ml-auto w-1.5 h-1.5 rounded-full bg-emerald-400" />
                                    )}
                                </button>

                                {/* Upload Image */}
                                <label
                                    className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg border transition-all cursor-pointer ${backgroundType === "image"
                                            ? "bg-emerald-500/[0.06] border-emerald-500/20 text-white/80"
                                            : "bg-white/[0.02] border-white/[0.04] text-white/50 hover:bg-white/[0.04]"
                                        }`}
                                >
                                    <Upload size={13} className="text-white/30 shrink-0" />
                                    <div>
                                        <div className="text-[11px]">Upload Image</div>
                                        <div className="text-[9px] text-white/25">JPG, PNG, WebP</div>
                                    </div>
                                    {backgroundType === "image" && (
                                        <div className="ml-auto w-1.5 h-1.5 rounded-full bg-emerald-400" />
                                    )}
                                    <input
                                        type="file"
                                        accept="image/jpeg,image/png,image/webp"
                                        className="hidden"
                                        onChange={(e) => {
                                            const file = e.target.files?.[0];
                                            if (!file) return;
                                            const reader = new FileReader();
                                            reader.onload = () => {
                                                onBackgroundChange?.("image", reader.result as string);
                                            };
                                            reader.readAsDataURL(file);
                                        }}
                                    />
                                </label>

                                {/* Upload Video */}
                                <label
                                    className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg border transition-all cursor-pointer ${backgroundType === "video"
                                            ? "bg-emerald-500/[0.06] border-emerald-500/20 text-white/80"
                                            : "bg-white/[0.02] border-white/[0.04] text-white/50 hover:bg-white/[0.04]"
                                        }`}
                                >
                                    <Film size={13} className="text-white/30 shrink-0" />
                                    <div>
                                        <div className="text-[11px]">Upload Video</div>
                                        <div className="text-[9px] text-white/25">MP4 only</div>
                                    </div>
                                    {backgroundType === "video" && (
                                        <div className="ml-auto w-1.5 h-1.5 rounded-full bg-emerald-400" />
                                    )}
                                    <input
                                        type="file"
                                        accept="video/mp4"
                                        className="hidden"
                                        onChange={(e) => {
                                            const file = e.target.files?.[0];
                                            if (!file) return;
                                            const reader = new FileReader();
                                            reader.onload = () => {
                                                onBackgroundChange?.("video", reader.result as string);
                                            };
                                            reader.readAsDataURL(file);
                                        }}
                                    />
                                </label>

                                {/* Reset to Default */}
                                {backgroundType !== "default" && (
                                    <button
                                        onClick={() => onBackgroundChange?.("default", null)}
                                        className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-red-500/[0.04] border border-red-500/10 text-red-400/50 hover:text-red-400 hover:bg-red-500/[0.08] transition-all text-[10px] font-medium cursor-pointer mt-2"
                                    >
                                        <RotateCcw size={10} />
                                        Reset to Default
                                    </button>
                                )}
                            </div>
                        </div>

                        <div className="pt-3 space-y-2">
                            <button className="w-full flex items-center justify-between px-4 py-3 rounded-xl bg-white/[0.03] border border-white/[0.05] hover:border-white/10 transition-all text-[13px] text-white/70 cursor-pointer">
                                Reset Workspace
                                <RefreshCw size={13} className="text-white/25" />
                            </button>
                        </div>

                        {/* System info */}
                        <div className="mt-4 pt-4 border-t border-white/[0.04]">
                            <span className="text-[10px] text-white/20 uppercase tracking-wider font-mono">System</span>
                            <div className="mt-2 space-y-1.5">
                                {[
                                    { label: "Version", value: "Neo AI OS v1.0.0" },
                                    { label: "Runtime", value: "Next.js 15" },
                                    { label: "Primary Model", value: activeModel === "gemini" ? "Gemini" : "Groq" },
                                ].map((info, i) => (
                                    <div key={i} className="flex items-center justify-between text-[10px]">
                                        <span className="text-white/25">{info.label}</span>
                                        <span className="text-white/40 font-mono">{info.value}</span>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>
                );

            default:
                return null;
        }
    };

    return (
        <AnimatePresence>
            {activePanel && (
                <>
                    {/* Backdrop */}
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        onClick={onClose}
                        className="fixed inset-0 bg-black/20 backdrop-blur-xs z-40"
                    />

                    {/* Panel */}
                    <motion.div
                        initial={{ x: -100, opacity: 0, filter: "blur(10px)" }}
                        animate={{ x: 0, opacity: 1, filter: "blur(0px)" }}
                        exit={{ x: -50, opacity: 0, filter: "blur(5px)" }}
                        transition={{ type: "spring", damping: 25, stiffness: 200 }}
                        className={cn(
                            "fixed left-24 top-6 bottom-6 w-[380px] z-50",
                            "glass-strong rounded-2xl border-l border-white/10",
                            "flex flex-col overflow-hidden"
                        )}
                    >
                        {/* Header */}
                        <div className="h-14 border-b border-white/5 flex items-center justify-between px-6 shrink-0 bg-white/[0.02]">
                            <span className="uppercase text-[11px] font-bold tracking-[0.15em] text-white/35">
                                {panelTitle()}
                            </span>
                            <button
                                onClick={onClose}
                                className="w-7 h-7 flex items-center justify-center rounded-full hover:bg-white/10 text-white/30 hover:text-white transition-colors cursor-pointer"
                            >
                                <X size={14} />
                            </button>
                        </div>

                        {/* Content */}
                        <div className="flex-1 overflow-y-auto p-5 custom-scrollbar">
                            {renderContent()}
                        </div>

                        {/* Footer accent */}
                        <div className="h-[2px] bg-gradient-to-r from-brand-primary/40 to-transparent opacity-40" />
                    </motion.div>
                </>
            )}
        </AnimatePresence>
    );
}
