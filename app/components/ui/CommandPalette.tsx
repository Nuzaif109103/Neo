"use client";

import { useState, useRef, useEffect, useCallback, useMemo } from "react";
import { cn } from "@/lib/utils";
import { motion, AnimatePresence } from "framer-motion";
import {
    Search,
    Code2,
    BarChart3,
    Zap,
    FlaskConical,
    GraduationCap,
    ArrowRight,
    Command,
} from "lucide-react";

// ── All searchable commands ───────────────────────────────────────
const ALL_COMMANDS = [
    { family: "Build", prefix: "/build", icon: Code2, color: "text-emerald-400", bg: "bg-emerald-500/10", commands: [
        { name: "scaffold", desc: "Generate project structure", full: "/build:scaffold" },
        { name: "implement", desc: "Write code incrementally", full: "/build:implement" },
        { name: "refactor", desc: "Improve existing work", full: "/build:refactor" },
        { name: "test", desc: "Generate test suites", full: "/build:test" },
        { name: "document", desc: "Generate documentation", full: "/build:document" },
    ]},
    { family: "Analyze", prefix: "/analyze", icon: BarChart3, color: "text-blue-400", bg: "bg-blue-500/10", commands: [
        { name: "code", desc: "Quality, performance, security", full: "/analyze:code" },
        { name: "data", desc: "Patterns and anomalies", full: "/analyze:data" },
        { name: "narrative", desc: "Comprehension & extraction", full: "/analyze:narrative" },
        { name: "performance", desc: "Benchmarking & bottlenecks", full: "/analyze:performance" },
    ]},
    { family: "Optimize", prefix: "/optimize", icon: Zap, color: "text-yellow-400", bg: "bg-yellow-500/10", commands: [
        { name: "performance", desc: "Code optimization", full: "/optimize:performance" },
        { name: "cost", desc: "Reduce resource usage", full: "/optimize:cost" },
        { name: "clarity", desc: "Improve readability", full: "/optimize:clarity" },
        { name: "security", desc: "Fix vulnerabilities", full: "/optimize:security" },
    ]},
    { family: "Simulate", prefix: "/simulate", icon: FlaskConical, color: "text-purple-400", bg: "bg-purple-500/10", commands: [
        { name: "scenario", desc: "Run what-if analysis", full: "/simulate:scenario" },
        { name: "model", desc: "Create system models", full: "/simulate:model" },
        { name: "forecast", desc: "Predict outcomes", full: "/simulate:forecast" },
        { name: "stresstest", desc: "Find breaking points", full: "/simulate:stresstest" },
    ]},
    { family: "Learn", prefix: "/learn", icon: GraduationCap, color: "text-pink-400", bg: "bg-pink-500/10", commands: [
        { name: "explain", desc: "Break down concepts", full: "/learn:explain" },
        { name: "tutorial", desc: "Structured learning path", full: "/learn:tutorial" },
        { name: "quiz", desc: "Generate assessment", full: "/learn:quiz" },
        { name: "mentor", desc: "Personalized guidance", full: "/learn:mentor" },
    ]},
];

interface CommandPaletteProps {
    isOpen: boolean;
    onClose: () => void;
    onExecute: (command: string) => void;
}

export default function CommandPalette({ isOpen, onClose, onExecute }: CommandPaletteProps) {
    const [query, setQuery] = useState("");
    const [selectedIndex, setSelectedIndex] = useState(0);
    const inputRef = useRef<HTMLInputElement>(null);
    const listRef = useRef<HTMLDivElement>(null);

    // ── Filter commands by search query ──────────────────────────
    const filteredGroups = useMemo(() => {
        const q = query.toLowerCase().trim();
        if (!q) return ALL_COMMANDS;

        return ALL_COMMANDS.map((group) => ({
            ...group,
            commands: group.commands.filter(
                (cmd) =>
                    cmd.full.toLowerCase().includes(q) ||
                    cmd.name.toLowerCase().includes(q) ||
                    cmd.desc.toLowerCase().includes(q) ||
                    group.family.toLowerCase().includes(q)
            ),
        })).filter((group) => group.commands.length > 0);
    }, [query]);

    // ── Flat list for keyboard navigation ────────────────────────
    const flatCommands = useMemo(() => {
        return filteredGroups.flatMap((group) =>
            group.commands.map((cmd) => ({ ...cmd, family: group.family, icon: group.icon, color: group.color, bg: group.bg }))
        );
    }, [filteredGroups]);

    // ── Reset on open/close ──────────────────────────────────────
    useEffect(() => {
        if (isOpen) {
            setQuery("");
            setSelectedIndex(0);
            setTimeout(() => inputRef.current?.focus(), 50);
        }
    }, [isOpen]);

    // ── Ensure selected index is in range ────────────────────────
    useEffect(() => {
        if (selectedIndex >= flatCommands.length) {
            setSelectedIndex(Math.max(0, flatCommands.length - 1));
        }
    }, [flatCommands.length, selectedIndex]);

    // ── Scroll selected item into view ───────────────────────────
    useEffect(() => {
        const el = listRef.current?.querySelector(`[data-index="${selectedIndex}"]`);
        el?.scrollIntoView({ block: "nearest" });
    }, [selectedIndex]);

    // ── Keyboard handling ────────────────────────────────────────
    const handleKeyDown = useCallback(
        (e: React.KeyboardEvent) => {
            if (e.key === "ArrowDown") {
                e.preventDefault();
                setSelectedIndex((prev) => Math.min(prev + 1, flatCommands.length - 1));
            } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setSelectedIndex((prev) => Math.max(prev - 1, 0));
            } else if (e.key === "Enter" && flatCommands.length > 0) {
                e.preventDefault();
                onExecute(flatCommands[selectedIndex].full);
                onClose();
            } else if (e.key === "Escape") {
                e.preventDefault();
                onClose();
            }
        },
        [flatCommands, selectedIndex, onExecute, onClose]
    );

    // ── Track flat index across grouped rendering ────────────────
    let globalIndex = 0;

    return (
        <AnimatePresence>
            {isOpen && (
                <>
                    {/* Backdrop */}
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        onClick={onClose}
                        className="fixed inset-0 bg-black/50 backdrop-blur-sm z-[60]"
                    />

                    {/* Palette */}
                    <motion.div
                        initial={{ opacity: 0, scale: 0.95, y: -20 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.95, y: -10 }}
                        transition={{ duration: 0.15, ease: "easeOut" }}
                        className="fixed top-[15%] left-1/2 -translate-x-1/2 w-[560px] max-h-[60vh] z-[61] glass-strong rounded-2xl overflow-hidden flex flex-col shadow-2xl shadow-black/50"
                    >
                        {/* Search Input */}
                        <div className="flex items-center gap-3 px-5 py-4 border-b border-white/5">
                            <Search size={18} className="text-white/30 shrink-0" />
                            <input
                                ref={inputRef}
                                type="text"
                                value={query}
                                onChange={(e) => { setQuery(e.target.value); setSelectedIndex(0); }}
                                onKeyDown={handleKeyDown}
                                placeholder="Search commands..."
                                className="flex-1 bg-transparent outline-none text-sm font-mono text-white placeholder:text-white/20"
                            />
                            <kbd className="hidden sm:flex items-center gap-1 px-1.5 py-0.5 rounded border border-white/10 bg-white/5 text-[10px] text-white/30 font-mono">
                                ESC
                            </kbd>
                        </div>

                        {/* Results */}
                        <div ref={listRef} className="flex-1 overflow-y-auto custom-scrollbar py-2">
                            {filteredGroups.length === 0 ? (
                                <div className="py-8 text-center text-sm text-white/30">
                                    No commands found
                                </div>
                            ) : (
                                filteredGroups.map((group) => (
                                    <div key={group.family}>
                                        {/* Group Header */}
                                        <div className="px-5 py-2 text-[10px] uppercase tracking-wider text-white/25 font-bold">
                                            {group.family}
                                        </div>

                                        {/* Commands */}
                                        {group.commands.map((cmd) => {
                                            const idx = globalIndex++;
                                            const isSelected = idx === selectedIndex;
                                            return (
                                                <button
                                                    key={cmd.full}
                                                    data-index={idx}
                                                    onClick={() => {
                                                        onExecute(cmd.full);
                                                        onClose();
                                                    }}
                                                    onMouseEnter={() => setSelectedIndex(idx)}
                                                    className={cn(
                                                        "w-full flex items-center gap-3 px-5 py-2.5 text-left transition-colors",
                                                        isSelected
                                                            ? "bg-brand-primary/10"
                                                            : "hover:bg-white/3"
                                                    )}
                                                >
                                                    <div className={cn("w-7 h-7 rounded-lg flex items-center justify-center shrink-0", group.bg)}>
                                                        <group.icon size={14} className={group.color} />
                                                    </div>
                                                    <div className="flex-1 min-w-0">
                                                        <div className="text-sm font-mono text-white/90 truncate">
                                                            {cmd.full}
                                                        </div>
                                                        <div className="text-xs text-white/35 truncate">
                                                            {cmd.desc}
                                                        </div>
                                                    </div>
                                                    {isSelected && (
                                                        <ArrowRight size={14} className="text-brand-primary shrink-0" />
                                                    )}
                                                </button>
                                            );
                                        })}
                                    </div>
                                ))
                            )}
                        </div>

                        {/* Footer */}
                        <div className="border-t border-white/5 px-5 py-2.5 flex items-center justify-between text-[10px] text-white/25 font-mono">
                            <div className="flex items-center gap-3">
                                <span className="flex items-center gap-1">
                                    <kbd className="px-1 py-0.5 rounded border border-white/10 bg-white/5">↑↓</kbd>
                                    navigate
                                </span>
                                <span className="flex items-center gap-1">
                                    <kbd className="px-1 py-0.5 rounded border border-white/10 bg-white/5">↵</kbd>
                                    execute
                                </span>
                            </div>
                            <span>{flatCommands.length} commands</span>
                        </div>
                    </motion.div>
                </>
            )}
        </AnimatePresence>
    );
}
