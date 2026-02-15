"use client";

import { useState, useRef, useEffect, useMemo, useCallback } from "react";
import { cn } from "@/lib/utils";
import { Cpu, Brain, User, Settings, Clock } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

interface FloatingControlsProps {
    activePanel: string | null;
    onToggle: (panel: string) => void;
}

export default function FloatingControls({ activePanel, onToggle }: FloatingControlsProps) {
    const [expanded, setExpanded] = useState(false);
    const containerRef = useRef<HTMLDivElement>(null);

    const controls = useMemo(
        () => [
            { id: "history", icon: Clock, label: "History" },
            { id: "models", icon: Cpu, label: "Models" },
            { id: "memory", icon: Brain, label: "Memory" },
            { id: "profile", icon: User, label: "Profile" },
            { id: "settings", icon: Settings, label: "System" },
        ],
        []
    );

    // ── Close on outside click ────────────────────────────────────
    useEffect(() => {
        const handleClick = (e: MouseEvent) => {
            if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
                setExpanded(false);
            }
        };
        document.addEventListener("mousedown", handleClick);
        return () => document.removeEventListener("mousedown", handleClick);
    }, []);

    // ── Close on ESC ──────────────────────────────────────────────
    useEffect(() => {
        const handleKey = (e: KeyboardEvent) => {
            if (e.key === "Escape") setExpanded(false);
        };
        window.addEventListener("keydown", handleKey);
        return () => window.removeEventListener("keydown", handleKey);
    }, []);

    const handleToggle = useCallback(() => {
        setExpanded((prev) => !prev);
    }, []);

    const handleIconClick = useCallback(
        (panelId: string) => {
            onToggle(panelId);
        },
        [onToggle]
    );

    return (
        <div
            ref={containerRef}
            className="fixed left-5 top-3.5 z-50 flex flex-col items-center"
        >
            {/* ── N Toggle Button ──────────────────────────────────── */}
            <button
                onClick={handleToggle}
                className={cn(
                    "w-10 h-10 rounded-full flex items-center justify-center cursor-pointer",
                    "border transition-all duration-300",
                    "hover:scale-110",
                    expanded
                        ? "bg-white/10 border-white/15 text-white/90 shadow-[0_0_15px_rgba(139,92,246,0.15)]"
                        : "bg-white/[0.04] border-white/8 text-white/40 hover:bg-white/[0.08] hover:text-white/70"
                )}
            >
                <span className="text-[13px] font-bold tracking-tight select-none">N</span>
            </button>

            {/* ── Expanded Icons ───────────────────────────────────── */}
            <AnimatePresence>
                {expanded && (
                    <>
                        {/* Vertical Line */}
                        <motion.div
                            initial={{ scaleY: 0, opacity: 0 }}
                            animate={{ scaleY: 1, opacity: 1 }}
                            exit={{ scaleY: 0, opacity: 0 }}
                            transition={{ duration: 0.2 }}
                            className="w-[1px] h-4 bg-gradient-to-b from-white/15 to-white/5 origin-top my-1"
                        />

                        {/* Icon Buttons */}
                        {controls.map((control, i) => (
                            <motion.div
                                key={control.id}
                                initial={{ opacity: 0, y: -8, scale: 0.8 }}
                                animate={{ opacity: 1, y: 0, scale: 1 }}
                                exit={{ opacity: 0, y: -6, scale: 0.85 }}
                                transition={{
                                    duration: 0.18,
                                    delay: i * 0.05,
                                    ease: [0.23, 1, 0.32, 1],
                                }}
                                className="mt-1.5"
                            >
                                <button
                                    onClick={() => handleIconClick(control.id)}
                                    className={cn(
                                        "relative w-10 h-10 rounded-full flex items-center justify-center cursor-pointer",
                                        "border transition-all duration-200 group/icon",
                                        activePanel === control.id
                                            ? "bg-brand-primary/20 border-brand-primary/30 text-brand-primary shadow-[0_0_14px_rgba(139,92,246,0.25)]"
                                            : "bg-white/[0.04] border-white/8 text-white/35 hover:bg-white/[0.08] hover:text-white/80 hover:scale-110 hover:shadow-[0_0_12px_rgba(255,255,255,0.06)]"
                                    )}
                                >
                                    <control.icon size={16} className="relative z-10" />

                                    {/* Tooltip */}
                                    <span className="absolute left-full ml-3 px-2.5 py-1 bg-white/[0.06] backdrop-blur-2xl border border-white/10 rounded-lg text-[11px] text-white/70 opacity-0 -translate-x-2 group-hover/icon:opacity-100 group-hover/icon:translate-x-0 transition-all duration-150 pointer-events-none whitespace-nowrap shadow-[0_4px_16px_rgba(0,0,0,0.3)]">
                                        {control.label}
                                    </span>
                                </button>
                            </motion.div>
                        ))}
                    </>
                )}
            </AnimatePresence>
        </div>
    );
}
