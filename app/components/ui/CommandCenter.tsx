"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { cn } from "@/lib/utils";
import { motion, AnimatePresence } from "framer-motion";
import { parseMessageContent } from "@/lib/parseMessage";
import CodePanel from "@/components/ui/CodePanel";
import {
    Terminal,
    Loader2,
    ChevronRight,
    Sparkles,
    Code2,
    BarChart3,
    Zap,
    FlaskConical,
    GraduationCap,
    ArrowUp,
    Paperclip,
    Image as ImageIcon,
    Mic,
    MoreHorizontal,
    X,
    Camera,
    AudioLines,
    Wrench,
    Copy,
    RefreshCw,
    Share2,
    Link2,
    FileCode2,
    Check,
} from "lucide-react";

// ── Command Registry ──────────────────────────────────────────────
const COMMAND_FAMILIES = [
    {
        prefix: "/build", label: "Build", icon: Code2,
        color: "text-emerald-400", bg: "bg-emerald-500/10", border: "border-emerald-500/20",
        subcommands: [
            { name: "scaffold", desc: "Generate project structure" },
            { name: "implement", desc: "Write code incrementally" },
            { name: "refactor", desc: "Improve existing work" },
            { name: "test", desc: "Generate test suites" },
            { name: "document", desc: "Generate documentation" },
        ],
    },
    {
        prefix: "/analyze", label: "Analyze", icon: BarChart3,
        color: "text-blue-400", bg: "bg-blue-500/10", border: "border-blue-500/20",
        subcommands: [
            { name: "code", desc: "Quality, performance, security" },
            { name: "data", desc: "Patterns and anomalies" },
            { name: "narrative", desc: "Comprehension & extraction" },
            { name: "performance", desc: "Benchmarking & bottlenecks" },
        ],
    },
    {
        prefix: "/optimize", label: "Optimize", icon: Zap,
        color: "text-yellow-400", bg: "bg-yellow-500/10", border: "border-yellow-500/20",
        subcommands: [
            { name: "performance", desc: "Code optimization" },
            { name: "cost", desc: "Reduce resource usage" },
            { name: "clarity", desc: "Improve readability" },
            { name: "security", desc: "Fix vulnerabilities" },
        ],
    },
    {
        prefix: "/simulate", label: "Simulate", icon: FlaskConical,
        color: "text-purple-400", bg: "bg-purple-500/10", border: "border-purple-500/20",
        subcommands: [
            { name: "scenario", desc: "Run what-if analysis" },
            { name: "model", desc: "Create system models" },
            { name: "forecast", desc: "Predict outcomes" },
            { name: "stresstest", desc: "Find breaking points" },
        ],
    },
    {
        prefix: "/learn", label: "Learn", icon: GraduationCap,
        color: "text-pink-400", bg: "bg-pink-500/10", border: "border-pink-500/20",
        subcommands: [
            { name: "explain", desc: "Break down concepts" },
            { name: "tutorial", desc: "Structured learning path" },
            { name: "quiz", desc: "Generate assessment" },
            { name: "mentor", desc: "Personalized guidance" },
        ],
    },
];

// ── Types ─────────────────────────────────────────────────────────
interface ConversationBlock {
    id: string;
    role: "user" | "system";
    responseType: "execution" | "conversation";
    command: string;
    content: string;
    status: "running" | "success" | "error";
    tokens: number;
    timeMs: number;
    timestamp: Date;
}

type UIMode = "command" | "chat";

interface CommandCenterProps {
    systemState: "idle" | "processing" | "panel-open" | "focus" | "execution";
    onStateChange: (state: "idle" | "processing" | "panel-open" | "focus" | "execution") => void;
    onModeChange?: (mode: UIMode) => void;
    activeModel: "gemini" | "groq";
    userTier: "free" | "pro";
    conversationId?: string | null;
    initialMessages?: ConversationBlock[] | null;
    onConversationCreated?: (id: string) => void;
}

// ── Component ─────────────────────────────────────────────────────
export default function CommandCenter({
    systemState,
    onStateChange,
    onModeChange,
    activeModel,
    userTier,
    conversationId: externalConversationId,
    initialMessages,
    onConversationCreated,
}: CommandCenterProps) {
    const [input, setInput] = useState("");
    const [uiMode, setUIMode] = useState<UIMode>("command");
    const [isFocused, setIsFocused] = useState(false);
    const [ghostText, setGhostText] = useState("");
    const [suggestions, setSuggestions] = useState<typeof COMMAND_FAMILIES>([]);
    const [subSuggestions, setSubSuggestions] = useState<{ name: string; desc: string }[]>([]);
    const [conversation, setConversation] = useState<ConversationBlock[]>([]);
    const [selectedSuggestion, setSelectedSuggestion] = useState(0);
    const [showOverflow, setShowOverflow] = useState(false);
    const [activeConvId, setActiveConvId] = useState<string | null>(null);
    const inputRef = useRef<HTMLTextAreaElement>(null);
    const scrollRef = useRef<HTMLDivElement>(null);
    const overflowRef = useRef<HTMLDivElement>(null);

    // ── Load conversation from history ─────────────────────────
    useEffect(() => {
        if (initialMessages !== undefined && initialMessages !== null) {
            setConversation(initialMessages);
            setActiveConvId(externalConversationId || null);
            if (initialMessages.length > 0) {
                setUIMode("chat");
                onModeChange?.("chat");
            } else {
                setUIMode("command");
                onModeChange?.("command");
            }
        }
    }, [initialMessages, externalConversationId]);

    // ── Auto-scroll conversation ──────────────────────────────────
    useEffect(() => {
        if (scrollRef.current) {
            scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
        }
    }, [conversation]);

    // ── Close overflow on outside click ───────────────────────────
    useEffect(() => {
        const handleClick = (e: MouseEvent) => {
            if (overflowRef.current && !overflowRef.current.contains(e.target as Node)) {
                setShowOverflow(false);
            }
        };
        if (showOverflow) document.addEventListener("mousedown", handleClick);
        return () => document.removeEventListener("mousedown", handleClick);
    }, [showOverflow]);

    // ── Ghost Text Logic ──────────────────────────────────────────
    useEffect(() => {
        if (!input || !input.startsWith("/")) {
            setGhostText("");
            setSuggestions([]);
            setSubSuggestions([]);
            return;
        }

        const colonIndex = input.indexOf(":");
        if (colonIndex > 0) {
            const family = COMMAND_FAMILIES.find((f) => input.startsWith(f.prefix));
            if (family) {
                const afterColon = input.slice(colonIndex + 1);
                const matching = family.subcommands.filter((s) => s.name.startsWith(afterColon));
                setSubSuggestions(matching);
                setSuggestions([]);
                if (matching.length === 1 && matching[0].name !== afterColon) {
                    setGhostText(matching[0].name.slice(afterColon.length));
                } else {
                    setGhostText("");
                }
            }
            return;
        }

        const matching = COMMAND_FAMILIES.filter((f) =>
            f.prefix.startsWith(input.toLowerCase())
        );
        setSuggestions(matching);
        setSubSuggestions([]);
        setSelectedSuggestion(0);

        if (matching.length === 1 && matching[0].prefix !== input) {
            setGhostText(matching[0].prefix.slice(input.length));
        } else {
            setGhostText("");
        }
    }, [input]);

    // ── Auto-resize textarea ──────────────────────────────────────
    useEffect(() => {
        if (inputRef.current) {
            inputRef.current.style.height = "auto";
            inputRef.current.style.height = Math.min(inputRef.current.scrollHeight, 120) + "px";
        }
    }, [input]);

    // ── Transition to Chat Mode ───────────────────────────────────
    const transitionToChat = useCallback(() => {
        if (uiMode === "command") {
            setUIMode("chat");
            onModeChange?.("chat");
        }
    }, [uiMode, onModeChange]);

    // ── Keyboard Handling ─────────────────────────────────────────
    const handleKeyDown = useCallback(
        (e: React.KeyboardEvent) => {
            if (e.key === "Tab" && ghostText) {
                e.preventDefault();
                setInput((prev) => prev + ghostText);
                setGhostText("");
                return;
            }

            if (e.key === "ArrowDown" && suggestions.length > 0) {
                e.preventDefault();
                setSelectedSuggestion((prev) => Math.min(prev + 1, suggestions.length - 1));
                return;
            }
            if (e.key === "ArrowUp" && suggestions.length > 0) {
                e.preventDefault();
                setSelectedSuggestion((prev) => Math.max(prev - 1, 0));
                return;
            }

            if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                if (suggestions.length > 0 && !input.includes(":")) {
                    setInput(suggestions[selectedSuggestion].prefix + ":");
                    setSuggestions([]);
                } else if (input.trim()) {
                    executeCommand(input.trim());
                }
                return;
            }

            if (e.key === "Escape") {
                setIsFocused(false);
                inputRef.current?.blur();
                if (uiMode === "command") onStateChange("idle");
            }
        },
        [ghostText, suggestions, selectedSuggestion, input, onStateChange, uiMode]
    );

    // ── Detect Response Mode ──────────────────────────────────────
    const isExecutionInput = (cmd: string) => cmd.trimStart().startsWith("/");

    // ── Message Actions ───────────────────────────────────────────
    const [copiedId, setCopiedId] = useState<string | null>(null);
    const [shareOpenId, setShareOpenId] = useState<string | null>(null);
    const sharePopoverRef = useRef<HTMLDivElement>(null);

    // Close share popover on outside click
    useEffect(() => {
        const handleClick = (e: MouseEvent) => {
            if (sharePopoverRef.current && !sharePopoverRef.current.contains(e.target as Node)) {
                setShareOpenId(null);
            }
        };
        document.addEventListener("mousedown", handleClick);
        return () => document.removeEventListener("mousedown", handleClick);
    }, []);

    const handleCopy = useCallback(async (blockId: string, content: string) => {
        await navigator.clipboard.writeText(content);
        setCopiedId(blockId);
        setTimeout(() => setCopiedId(null), 1500);
    }, []);

    const handleRegenerate = useCallback(async (block: ConversationBlock) => {
        // Set the block to "running" state while we re-call
        setConversation((prev) =>
            prev.map((b) =>
                b.id === block.id
                    ? { ...b, status: "running" as const, content: "" }
                    : b
            )
        );
        onStateChange("processing");

        const startTime = Date.now();
        try {
            const res = await fetch("/api/chat", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ message: block.command }),
            });
            const elapsed = Date.now() - startTime;
            if (!res.ok) {
                const errData = await res.json().catch(() => ({ error: "Request failed" }));
                throw new Error(errData.error || `HTTP ${res.status}`);
            }
            const data = await res.json();
            setConversation((prev) =>
                prev.map((b) =>
                    b.id === block.id
                        ? {
                            ...b,
                            status: "success" as const,
                            content: data.content,
                            tokens: data.tokens?.total || 0,
                            timeMs: data.latencyMs || elapsed,
                        }
                        : b
                )
            );
        } catch (err: any) {
            const elapsed = Date.now() - startTime;
            setConversation((prev) =>
                prev.map((b) =>
                    b.id === block.id
                        ? {
                            ...b,
                            status: "error" as const,
                            content: `⚠ ${err.message || "Regeneration failed."}`,
                            tokens: 0,
                            timeMs: elapsed,
                        }
                        : b
                )
            );
        } finally {
            onStateChange("idle");
        }
    }, [onStateChange]);

    // ── Execute Command ───────────────────────────────────────────
    const executeCommand = async (cmd: string) => {
        transitionToChat();
        onStateChange("processing");

        const blockId = `block-${Date.now()}`;
        const mode = isExecutionInput(cmd) ? "execution" : "conversation";

        // Add user message
        const userBlock: ConversationBlock = {
            id: `${blockId}-user`,
            role: "user",
            responseType: mode,
            command: cmd,
            content: cmd,
            status: "success",
            tokens: 0,
            timeMs: 0,
            timestamp: new Date(),
        };

        // Add system response (initially loading)
        const systemBlock: ConversationBlock = {
            id: `${blockId}-system`,
            role: "system",
            responseType: mode,
            command: cmd,
            content: "",
            status: "running",
            tokens: 0,
            timeMs: 0,
            timestamp: new Date(),
        };

        setConversation((prev) => [...prev, userBlock, systemBlock]);
        setInput("");
        setGhostText("");

        // Call real AI backend
        const startTime = Date.now();
        try {
            const res = await fetch("/api/chat", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ message: cmd, provider: activeModel, conversationId: activeConvId }),
            });

            const elapsed = Date.now() - startTime;

            if (!res.ok) {
                const errData = await res.json().catch(() => ({ error: "Request failed" }));
                throw new Error(errData.error || `HTTP ${res.status}`);
            }

            const data = await res.json();

            setConversation((prev) =>
                prev.map((b) =>
                    b.id === systemBlock.id
                        ? {
                            ...b,
                            status: "success" as const,
                            content: data.content,
                            tokens: data.tokens?.total || 0,
                            timeMs: data.latencyMs || elapsed,
                        }
                        : b
                )
            );

            // Track conversation ID
            if (data.conversationId && !activeConvId) {
                setActiveConvId(data.conversationId);
                onConversationCreated?.(data.conversationId);
            }
        } catch (err: any) {
            const elapsed = Date.now() - startTime;
            setConversation((prev) =>
                prev.map((b) =>
                    b.id === systemBlock.id
                        ? {
                            ...b,
                            status: "error" as const,
                            content: `⚠ ${err.message || "Failed to reach Neo AI backend. Please check your connection."}`,
                            tokens: 0,
                            timeMs: elapsed,
                        }
                        : b
                )
            );
        } finally {
            onStateChange("idle");
        }
    };

    // ── Focus Handling ────────────────────────────────────────────
    const handleFocus = () => {
        setIsFocused(true);
        if (systemState === "idle" && uiMode === "command") onStateChange("focus");
    };

    const handleBlur = () => {
        setTimeout(() => {
            if (!input && uiMode === "command") {
                setIsFocused(false);
                onStateChange("idle");
            }
        }, 200);
    };

    const isProcessing = systemState === "processing";
    const isCommand = uiMode === "command";

    // ── Ambient Rotating Text ─────────────────────────────────────
    const ambientLines = [
        "Awaiting input\u2026",
        "Command interface ready.",
        "What would you like to build?",
        "Analyze. Simulate. Optimize.",
        "Processing potential.",
        "Your workspace is active.",
        "Thinking begins with a prompt.",
    ];
    const [ambientIndex, setAmbientIndex] = useState(0);
    useEffect(() => {
        if (!isCommand) return;
        const timer = setInterval(() => {
            setAmbientIndex((prev) => (prev + 1) % ambientLines.length);
        }, 3000);
        return () => clearInterval(timer);
    }, [isCommand, ambientLines.length]);

    // ═══════════════════════════════════════════════════════════════
    // ── RENDER ─────────────────────────────────────────────────────
    // ═══════════════════════════════════════════════════════════════
    return (
        <div className="fixed inset-0 z-30 pointer-events-none flex flex-col">

            {/* ── Conversation Area (chat mode only) ──────────────── */}
            <AnimatePresence>
                {!isCommand && conversation.length > 0 && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        transition={{ delay: 0.2, duration: 0.4 }}
                        className="flex-1 pointer-events-auto overflow-hidden"
                    >
                        <div
                            ref={scrollRef}
                            className="h-full overflow-y-auto custom-scrollbar px-4 pt-16 pb-4"
                        >
                            <div className="max-w-3xl mx-auto space-y-4">
                                {conversation.map((block) => (
                                    <motion.div
                                        key={block.id}
                                        initial={{ opacity: 0, y: 12 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        transition={{ duration: 0.3 }}
                                    >
                                        {block.role === "user" ? (
                                            /* ── User Message ──────────── */
                                            <div className="flex justify-end">
                                                <div className={cn(
                                                    "max-w-[80%] rounded-2xl rounded-br-md px-4 py-3 border",
                                                    block.responseType === "execution"
                                                        ? "bg-brand-primary/10 border-brand-primary/20"
                                                        : "bg-white/5 border-white/8"
                                                )}>
                                                    <p className={cn(
                                                        "text-sm text-white/90 whitespace-pre-wrap",
                                                        block.responseType === "execution" && "font-mono"
                                                    )}>
                                                        {block.content}
                                                    </p>
                                                </div>
                                            </div>
                                        ) : block.responseType === "execution" ? (
                                            /* ── Execution Block ───────── */
                                            <div className="max-w-[85%] group/msg">
                                                <div className={cn(
                                                    "glass rounded-2xl rounded-bl-md overflow-hidden border transition-colors duration-500",
                                                    block.status === "running"
                                                        ? "border-brand-primary/30 shadow-[0_0_20px_rgba(139,92,246,0.08)]"
                                                        : "border-white/5"
                                                )}>
                                                    {/* Execution Header & Model Badge */}
                                                    <div className="flex items-center justify-between px-4 py-2.5 border-b border-white/5">
                                                        <div className="flex items-center gap-2">
                                                            {block.status === "running" ? (
                                                                <Loader2 size={12} className="text-brand-primary animate-spin" />
                                                            ) : (
                                                                <div className="w-2.5 h-2.5 rounded-full bg-emerald-500/80 shadow-[0_0_8px_rgba(16,185,129,0.4)]" />
                                                            )}
                                                            <span className="text-[11px] font-mono text-white/40 uppercase tracking-wider">
                                                                {block.status === "running" ? "Executing" : "Result"}
                                                            </span>
                                                        </div>

                                                        {block.status !== "running" && (
                                                            <div className="flex items-center gap-3 text-[10px] text-white/25 font-mono">
                                                                <div className="flex items-center gap-1.5 opacity-60">
                                                                    <span className={cn(
                                                                        "w-1.5 h-1.5 rounded-full",
                                                                        activeModel === "gemini" ? "bg-blue-400/60" : "bg-orange-400/60"
                                                                    )} />
                                                                    <span className={activeModel === "gemini" ? "text-blue-400/80" : "text-orange-400/80"}>
                                                                        {activeModel === "gemini" ? "Gemini" : "Groq"}
                                                                    </span>
                                                                </div>
                                                                <div className="w-px h-3 bg-white/10" />
                                                                <span>{block.tokens.toLocaleString()} tok</span>
                                                                <span>{block.timeMs}ms</span>
                                                            </div>
                                                        )}
                                                    </div>

                                                    {/* Execution Content */}
                                                    <div className="px-4 py-3">
                                                        {block.status === "running" ? (
                                                            <div className="flex items-center gap-2 text-xs text-white/30">
                                                                <div className="flex gap-1">
                                                                    <span className="w-1.5 h-1.5 rounded-full bg-brand-primary/60 animate-pulse" />
                                                                    <span className="w-1.5 h-1.5 rounded-full bg-brand-primary/40 animate-pulse [animation-delay:150ms]" />
                                                                    <span className="w-1.5 h-1.5 rounded-full bg-brand-primary/20 animate-pulse [animation-delay:300ms]" />
                                                                </div>
                                                                <span className="font-mono">Executing pipeline...</span>
                                                            </div>
                                                        ) : (
                                                            <div className="text-xs text-white/60 leading-relaxed font-mono whitespace-pre-wrap">
                                                                {parseMessageContent(block.content).map((seg, si) =>
                                                                    seg.type === "code" ? (
                                                                        <CodePanel key={si} code={seg.code} language={seg.language} />
                                                                    ) : (
                                                                        <pre key={si} className="whitespace-pre-wrap">{seg.content}</pre>
                                                                    )
                                                                )}
                                                            </div>
                                                        )}
                                                    </div>
                                                </div>

                                                {/* ── Message Actions (hover-reveal) ── */}
                                                {block.status === "success" && (
                                                    <div className="flex items-center gap-1 px-4 pb-2.5 pt-0.5 opacity-0 group-hover/msg:opacity-100 transition-opacity duration-200">
                                                        <button
                                                            onClick={() => handleCopy(block.id, block.content)}
                                                            className="p-1.5 rounded-md text-white/25 hover:text-white/60 hover:bg-white/[0.05] transition-all duration-150 cursor-pointer"
                                                            title="Copy"
                                                        >
                                                            {copiedId === block.id ? <Check size={13} className="text-emerald-400" /> : <Copy size={13} />}
                                                        </button>
                                                        <button
                                                            onClick={() => handleRegenerate(block)}
                                                            className="p-1.5 rounded-md text-white/25 hover:text-white/60 hover:bg-white/[0.05] transition-all duration-150 cursor-pointer"
                                                            title="Regenerate"
                                                        >
                                                            <RefreshCw size={13} />
                                                        </button>
                                                        <div className="relative" ref={shareOpenId === block.id ? sharePopoverRef : undefined}>
                                                            <button
                                                                onClick={() => setShareOpenId(shareOpenId === block.id ? null : block.id)}
                                                                className="p-1.5 rounded-md text-white/25 hover:text-white/60 hover:bg-white/[0.05] transition-all duration-150 cursor-pointer"
                                                                title="Share"
                                                            >
                                                                <Share2 size={13} />
                                                            </button>
                                                            <AnimatePresence>
                                                                {shareOpenId === block.id && (
                                                                    <motion.div
                                                                        initial={{ opacity: 0, scale: 0.92, y: 4 }}
                                                                        animate={{ opacity: 1, scale: 1, y: 0 }}
                                                                        exit={{ opacity: 0, scale: 0.95, y: 4 }}
                                                                        transition={{ duration: 0.13 }}
                                                                        className="absolute left-0 bottom-full mb-2 w-40 rounded-xl overflow-hidden bg-white/[0.06] backdrop-blur-2xl border border-white/10 shadow-[0_8px_32px_rgba(0,0,0,0.4)] z-10"
                                                                    >
                                                                        <div className="p-1">
                                                                            <button
                                                                                onClick={() => { handleCopy(block.id, block.content); setShareOpenId(null); }}
                                                                                className="w-full flex items-center gap-2 px-3 py-1.5 rounded-lg text-[11px] text-white/55 hover:text-white/85 hover:bg-white/[0.06] transition-colors cursor-pointer"
                                                                            >
                                                                                <Link2 size={12} className="text-white/30" /> Copy link
                                                                            </button>
                                                                            <button
                                                                                onClick={() => { handleCopy(block.id, block.content); setShareOpenId(null); }}
                                                                                className="w-full flex items-center gap-2 px-3 py-1.5 rounded-lg text-[11px] text-white/55 hover:text-white/85 hover:bg-white/[0.06] transition-colors cursor-pointer"
                                                                            >
                                                                                <FileCode2 size={12} className="text-white/30" /> Export snippet
                                                                            </button>
                                                                        </div>
                                                                    </motion.div>
                                                                )}
                                                            </AnimatePresence>
                                                        </div>
                                                    </div>
                                                )}
                                            </div>
                                        ) : (
                                            /* ── Conversation Block ─────── */
                                            <div className="max-w-[85%] group/msg">
                                                <div className={cn(
                                                    "rounded-2xl rounded-bl-md overflow-hidden transition-colors duration-500",
                                                    block.status === "running"
                                                        ? "bg-white/[0.03]"
                                                        : "bg-white/[0.02]"
                                                )}>
                                                    {/* Neo Label & Model Badge */}
                                                    <div className="flex items-center gap-3 px-4 pt-3 pb-1">
                                                        <div className="flex items-center gap-2">
                                                            <Sparkles size={11} className="text-brand-primary/60" />
                                                            <span className="text-[11px] font-medium text-brand-primary/60 tracking-wide">
                                                                Neo
                                                            </span>
                                                        </div>
                                                        <div className="flex items-center gap-1.5 opacity-40">
                                                            <span className="w-0.5 h-0.5 rounded-full bg-white/50" />
                                                            <span className={cn(
                                                                "text-[10px] font-mono",
                                                                activeModel === "gemini" ? "text-blue-400" : "text-orange-400"
                                                            )}>
                                                                {activeModel === "gemini" ? "Gemini" : "Groq"}
                                                            </span>
                                                            <span className="text-[9px] text-white/30 font-mono">
                                                                {block.timeMs ? `· ${block.timeMs}ms` : ""}
                                                            </span>
                                                        </div>
                                                    </div>

                                                    {/* Conversation Content */}
                                                    <div className="px-4 pb-4 pt-1">
                                                        {block.status === "running" ? (
                                                            <div className="flex items-center gap-2 text-xs text-white/30">
                                                                <div className="flex gap-1">
                                                                    <span className="w-1.5 h-1.5 rounded-full bg-brand-primary/60 animate-pulse" />
                                                                    <span className="w-1.5 h-1.5 rounded-full bg-brand-primary/40 animate-pulse [animation-delay:150ms]" />
                                                                    <span className="w-1.5 h-1.5 rounded-full bg-brand-primary/20 animate-pulse [animation-delay:300ms]" />
                                                                </div>
                                                                <span>Thinking...</span>
                                                            </div>
                                                        ) : (
                                                            <div className="text-[13px] text-white/70 leading-relaxed">
                                                                {parseMessageContent(block.content).map((seg, si) =>
                                                                    seg.type === "code" ? (
                                                                        <CodePanel key={si} code={seg.code} language={seg.language} />
                                                                    ) : (
                                                                        <p key={si} className="whitespace-pre-wrap">{seg.content}</p>
                                                                    )
                                                                )}
                                                            </div>
                                                        )}
                                                    </div>
                                                </div>

                                                {/* ── Message Actions (hover-reveal) ── */}
                                                {block.status === "success" && (
                                                    <div className="flex items-center gap-1 px-4 pb-2.5 pt-0.5 opacity-0 group-hover/msg:opacity-100 transition-opacity duration-200">
                                                        <button
                                                            onClick={() => handleCopy(block.id, block.content)}
                                                            className="p-1.5 rounded-md text-white/25 hover:text-white/60 hover:bg-white/[0.05] transition-all duration-150 cursor-pointer"
                                                            title="Copy"
                                                        >
                                                            {copiedId === block.id ? <Check size={13} className="text-emerald-400" /> : <Copy size={13} />}
                                                        </button>
                                                        <button
                                                            onClick={() => handleRegenerate(block)}
                                                            className="p-1.5 rounded-md text-white/25 hover:text-white/60 hover:bg-white/[0.05] transition-all duration-150 cursor-pointer"
                                                            title="Regenerate"
                                                        >
                                                            <RefreshCw size={13} />
                                                        </button>
                                                        <div className="relative" ref={shareOpenId === block.id ? sharePopoverRef : undefined}>
                                                            <button
                                                                onClick={() => setShareOpenId(shareOpenId === block.id ? null : block.id)}
                                                                className="p-1.5 rounded-md text-white/25 hover:text-white/60 hover:bg-white/[0.05] transition-all duration-150 cursor-pointer"
                                                                title="Share"
                                                            >
                                                                <Share2 size={13} />
                                                            </button>
                                                            <AnimatePresence>
                                                                {shareOpenId === block.id && (
                                                                    <motion.div
                                                                        initial={{ opacity: 0, scale: 0.92, y: 4 }}
                                                                        animate={{ opacity: 1, scale: 1, y: 0 }}
                                                                        exit={{ opacity: 0, scale: 0.95, y: 4 }}
                                                                        transition={{ duration: 0.13 }}
                                                                        className="absolute left-0 bottom-full mb-2 w-40 rounded-xl overflow-hidden bg-white/[0.06] backdrop-blur-2xl border border-white/10 shadow-[0_8px_32px_rgba(0,0,0,0.4)] z-10"
                                                                    >
                                                                        <div className="p-1">
                                                                            <button
                                                                                onClick={() => { handleCopy(block.id, block.content); setShareOpenId(null); }}
                                                                                className="w-full flex items-center gap-2 px-3 py-1.5 rounded-lg text-[11px] text-white/55 hover:text-white/85 hover:bg-white/[0.06] transition-colors cursor-pointer"
                                                                            >
                                                                                <Link2 size={12} className="text-white/30" /> Copy link
                                                                            </button>
                                                                            <button
                                                                                onClick={() => { handleCopy(block.id, block.content); setShareOpenId(null); }}
                                                                                className="w-full flex items-center gap-2 px-3 py-1.5 rounded-lg text-[11px] text-white/55 hover:text-white/85 hover:bg-white/[0.06] transition-colors cursor-pointer"
                                                                            >
                                                                                <FileCode2 size={12} className="text-white/30" /> Export snippet
                                                                            </button>
                                                                        </div>
                                                                    </motion.div>
                                                                )}
                                                            </AnimatePresence>
                                                        </div>
                                                    </div>
                                                )}
                                            </div>
                                        )}
                                    </motion.div>
                                ))}
                            </div>
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>

            {/* ── Ambient Center Text (command mode only) ──────── */}
            {isCommand && (
                <div className="flex-1 flex items-center justify-center pointer-events-none">
                    <AnimatePresence mode="wait">
                        <motion.p
                            key={ambientIndex}
                            initial={{ opacity: 0, y: 8 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -8 }}
                            transition={{ duration: 0.25, ease: "easeInOut" }}
                            className="text-xl text-white/20 tracking-wide font-light select-none"
                        >
                            {ambientLines[ambientIndex]}
                        </motion.p>
                    </AnimatePresence>
                </div>
            )}

            {/* ── Input Bar Area ───────────────────────────────────── */}
            <div
                className={cn(
                    "pointer-events-auto w-full shrink-0 pb-8 pt-2",
                    !isCommand && "pb-6"
                )}
            >
                <div className="w-full max-w-[44rem] mx-auto px-4">
                    {/* Ambient Glow */}
                    <motion.div
                        animate={{
                            opacity: isCommand ? (isFocused ? 0.8 : 0.3) : 0.15,
                            scale: isCommand ? 1 : 0.9,
                        }}
                        transition={{ duration: 0.5 }}
                        className={cn(
                            "absolute -inset-6 rounded-[28px] pointer-events-none",
                            isProcessing
                                ? "bg-brand-primary/10 blur-3xl animate-glow-pulse"
                                : "bg-brand-primary/6 blur-2xl"
                        )}
                        style={{ position: "relative", margin: "-24px", marginBottom: "0", height: "0" }}
                    />

                    {/* ── Suggestion Dropdowns (above input) ───────── */}
                    <AnimatePresence>
                        {isFocused && (suggestions.length > 0 || subSuggestions.length > 0) && (
                            <motion.div
                                initial={{ opacity: 0, y: 8 }}
                                animate={{ opacity: 1, y: 0 }}
                                exit={{ opacity: 0, y: 8 }}
                                className="mb-2 glass-strong rounded-xl overflow-hidden border border-white/5"
                            >
                                {/* Family suggestions */}
                                {suggestions.map((family, i) => (
                                    <button
                                        key={family.prefix}
                                        onMouseDown={() => {
                                            setInput(family.prefix + ":");
                                            setSuggestions([]);
                                        }}
                                        className={cn(
                                            "w-full flex items-center gap-3 px-5 py-3 text-left transition-colors",
                                            i === selectedSuggestion ? "bg-white/5" : "hover:bg-white/3"
                                        )}
                                    >
                                        <div className={cn("w-8 h-8 rounded-lg flex items-center justify-center border", family.bg, family.border)}>
                                            <family.icon size={14} className={family.color} />
                                        </div>
                                        <div className="flex-1">
                                            <div className="text-sm font-mono text-white/90">{family.prefix}</div>
                                            <div className="text-xs text-white/40">{family.subcommands.length} subcommands</div>
                                        </div>
                                        <ChevronRight size={14} className="text-white/20" />
                                    </button>
                                ))}

                                {/* Subcommand suggestions */}
                                {subSuggestions.map((sub) => {
                                    const colonIdx = input.indexOf(":");
                                    const familyPrefix = input.slice(0, colonIdx);
                                    return (
                                        <button
                                            key={sub.name}
                                            onMouseDown={() => {
                                                setInput(`${familyPrefix}:${sub.name}`);
                                                setSubSuggestions([]);
                                            }}
                                            className="w-full flex items-center gap-3 px-5 py-2.5 text-left hover:bg-white/3 transition-colors"
                                        >
                                            <span className="text-xs font-mono text-brand-secondary">:{sub.name}</span>
                                            <span className="text-xs text-white/30">— {sub.desc}</span>
                                        </button>
                                    );
                                })}
                            </motion.div>
                        )}
                    </AnimatePresence>

                    {/* ── Main Input Container ─────────────────────── */}
                    <motion.div
                        layout
                        className={cn(
                            "relative rounded-2xl transition-shadow duration-300 border",
                            isProcessing
                                ? "glass-strong glow-border shadow-[0_0_50px_rgba(139,92,246,0.12)]"
                                : isFocused
                                    ? "glass-strong glow-border shadow-[0_0_30px_rgba(139,92,246,0.1)]"
                                    : "glass border-white/5 hover:border-white/10"
                        )}
                    >
                        {/* Typing indicator */}
                        <AnimatePresence>
                            {isProcessing && !isCommand && (
                                <motion.div
                                    initial={{ opacity: 0, height: 0 }}
                                    animate={{ opacity: 1, height: "auto" }}
                                    exit={{ opacity: 0, height: 0 }}
                                    className="px-5 pt-3 pb-1 flex items-center gap-2 text-xs text-brand-secondary/50 font-mono"
                                >
                                    <Sparkles size={11} className="animate-pulse" />
                                    Neo is reasoning...
                                </motion.div>
                            )}
                        </AnimatePresence>

                        {/* Input Row */}
                        <div className="flex items-end gap-2 px-4 py-3">
                            {/* Left: Terminal icon (command mode) or action icons (chat mode) */}
                            {isCommand ? (
                                <Terminal
                                    size={18}
                                    className={cn(
                                        "shrink-0 mb-1 transition-colors duration-300",
                                        isFocused ? "text-brand-primary" : "text-white/25"
                                    )}
                                />
                            ) : (
                                <div className="flex items-center gap-1 shrink-0 mb-0.5">
                                    <button
                                        className="w-8 h-8 rounded-lg flex items-center justify-center text-white/30 hover:text-white/60 hover:bg-white/5 transition-colors"
                                        title="Upload file"
                                    >
                                        <Paperclip size={16} />
                                    </button>
                                    <button
                                        className="w-8 h-8 rounded-lg flex items-center justify-center text-white/30 hover:text-white/60 hover:bg-white/5 transition-colors"
                                        title="Upload image"
                                    >
                                        <ImageIcon size={16} />
                                    </button>
                                    <button
                                        className="w-8 h-8 rounded-lg flex items-center justify-center text-white/30 hover:text-white/60 hover:bg-white/5 transition-colors"
                                        title="Microphone"
                                    >
                                        <Mic size={16} />
                                    </button>

                                    {/* Overflow Menu */}
                                    <div className="relative" ref={overflowRef}>
                                        <button
                                            onClick={() => setShowOverflow(!showOverflow)}
                                            className={cn(
                                                "w-8 h-8 rounded-lg flex items-center justify-center transition-colors",
                                                showOverflow
                                                    ? "text-brand-primary bg-brand-primary/10"
                                                    : "text-white/30 hover:text-white/60 hover:bg-white/5"
                                            )}
                                            title="More options"
                                        >
                                            <MoreHorizontal size={16} />
                                        </button>

                                        {/* Overflow Popover */}
                                        <AnimatePresence>
                                            {showOverflow && (
                                                <motion.div
                                                    initial={{ opacity: 0, y: 8, scale: 0.95 }}
                                                    animate={{ opacity: 1, y: 0, scale: 1 }}
                                                    exit={{ opacity: 0, y: 8, scale: 0.95 }}
                                                    transition={{ duration: 0.15 }}
                                                    className="absolute bottom-full left-0 mb-2 w-52 glass-strong rounded-xl border border-white/10 overflow-hidden shadow-2xl shadow-black/40 z-50"
                                                >
                                                    <div className="py-1.5">
                                                        {[
                                                            { icon: Camera, label: "Camera capture", desc: "Take a photo" },
                                                            { icon: AudioLines, label: "Voice mode", desc: "Toggle voice input" },
                                                            { icon: Wrench, label: "Advanced tools", desc: "DAG editor, sandbox" },
                                                        ].map((item) => (
                                                            <button
                                                                key={item.label}
                                                                onClick={() => setShowOverflow(false)}
                                                                className="w-full flex items-center gap-3 px-4 py-2.5 hover:bg-white/5 text-left transition-colors"
                                                            >
                                                                <item.icon size={15} className="text-white/40 shrink-0" />
                                                                <div>
                                                                    <div className="text-xs text-white/80">{item.label}</div>
                                                                    <div className="text-[10px] text-white/30">{item.desc}</div>
                                                                </div>
                                                            </button>
                                                        ))}
                                                    </div>
                                                </motion.div>
                                            )}
                                        </AnimatePresence>
                                    </div>
                                </div>
                            )}

                            {/* Textarea Input */}
                            <div className="relative flex-1">
                                <textarea
                                    ref={inputRef}
                                    value={input}
                                    onChange={(e) => setInput(e.target.value)}
                                    onFocus={handleFocus}
                                    onBlur={handleBlur}
                                    onKeyDown={handleKeyDown}
                                    placeholder={
                                        isProcessing
                                            ? "Executing..."
                                            : "Hi. How can I help you?"
                                    }
                                    disabled={isProcessing}
                                    rows={1}
                                    className={cn(
                                        "w-full bg-transparent outline-none font-mono resize-none",
                                        "placeholder:text-white/20 leading-relaxed",
                                        isCommand
                                            ? (isFocused ? "text-[15px]" : "text-sm")
                                            : "text-sm",
                                        isProcessing ? "text-white/40" : "text-white",
                                    )}
                                />
                                {/* Ghost Text (single-line only) */}
                                {ghostText && !input.includes("\n") && (
                                    <span className={cn(
                                        "absolute top-0 left-0 font-mono pointer-events-none text-white/20 leading-relaxed",
                                        isCommand ? (isFocused ? "text-[15px]" : "text-sm") : "text-sm"
                                    )}>
                                        <span className="invisible">{input}</span>
                                        <span>{ghostText}</span>
                                        <span className="text-white/10 text-[10px] ml-2">TAB</span>
                                    </span>
                                )}
                            </div>

                            {/* Submit Button */}
                            <AnimatePresence>
                                {input.trim() && !isProcessing && (
                                    <motion.button
                                        initial={{ opacity: 0, scale: 0.8 }}
                                        animate={{ opacity: 1, scale: 1 }}
                                        exit={{ opacity: 0, scale: 0.8 }}
                                        onClick={() => input.trim() && executeCommand(input.trim())}
                                        className="w-8 h-8 rounded-lg bg-brand-primary/20 hover:bg-brand-primary/30 flex items-center justify-center text-brand-primary transition-colors shrink-0 mb-0.5"
                                    >
                                        <ArrowUp size={16} />
                                    </motion.button>
                                )}
                            </AnimatePresence>
                        </div>
                    </motion.div>

                    {/* ── Processing Indicator (command mode) ──────── */}
                    <AnimatePresence>
                        {isProcessing && isCommand && (
                            <motion.div
                                initial={{ opacity: 0, y: 5 }}
                                animate={{ opacity: 1, y: 0 }}
                                exit={{ opacity: 0, y: -5 }}
                                className="flex items-center justify-center gap-2 mt-4 text-xs text-brand-secondary/50 font-mono"
                            >
                                <Sparkles size={12} className="animate-pulse" />
                                Neo is reasoning...
                                <span className="flex gap-1 ml-1">
                                    <span className="w-1 h-1 rounded-full bg-brand-primary/60 animate-pulse" />
                                    <span className="w-1 h-1 rounded-full bg-brand-primary/40 animate-pulse [animation-delay:150ms]" />
                                    <span className="w-1 h-1 rounded-full bg-brand-primary/20 animate-pulse [animation-delay:300ms]" />
                                </span>
                            </motion.div>
                        )}
                    </AnimatePresence>
                </div>
            </div>
        </div>
    );
}
