"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { cn } from "@/lib/utils";
import { motion, AnimatePresence } from "framer-motion";
import {
    Share2,
    MoreHorizontal,
    Link2,
    FileText,
    FileCode2,
    Copy,
    Edit3,
    Trash2,
    RefreshCw,
    Focus,
    Settings,
    Sparkles,
} from "lucide-react";

// ── Types ─────────────────────────────────────────────────────────
interface StatusBarProps {
    systemState: "idle" | "processing" | "panel-open" | "focus" | "execution";
}

interface MenuItem {
    icon: React.ReactNode;
    label: string;
    danger?: boolean;
    onClick?: () => void;
}

// ── Dropdown Animation ────────────────────────────────────────────
const dropdownVariants = {
    hidden: { opacity: 0, scale: 0.92, y: -4 },
    visible: {
        opacity: 1,
        scale: 1,
        y: 0,
        transition: { duration: 0.15, ease: [0.23, 1, 0.32, 1] as [number, number, number, number] },
    },
    exit: {
        opacity: 0,
        scale: 0.95,
        y: -4,
        transition: { duration: 0.12, ease: [0.4, 0, 1, 1] as [number, number, number, number] },
    },
};

// ══════════════════════════════════════════════════════════════════
// ── StatusBar ─────────────────────────────────────────────────────
// ══════════════════════════════════════════════════════════════════
export default function StatusBar({ systemState }: StatusBarProps) {
    const [shareOpen, setShareOpen] = useState(false);
    const [menuOpen, setMenuOpen] = useState(false);
    const shareRef = useRef<HTMLDivElement>(null);
    const menuRef = useRef<HTMLDivElement>(null);

    // ── Close on outside click ────────────────────────────────────
    useEffect(() => {
        const handleClick = (e: MouseEvent) => {
            if (shareRef.current && !shareRef.current.contains(e.target as Node)) {
                setShareOpen(false);
            }
            if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
                setMenuOpen(false);
            }
        };
        document.addEventListener("mousedown", handleClick);
        return () => document.removeEventListener("mousedown", handleClick);
    }, []);

    // ── Close on ESC ──────────────────────────────────────────────
    useEffect(() => {
        const handleKey = (e: KeyboardEvent) => {
            if (e.key === "Escape") {
                setShareOpen(false);
                setMenuOpen(false);
            }
        };
        window.addEventListener("keydown", handleKey);
        return () => window.removeEventListener("keydown", handleKey);
    }, []);

    // ── Share Menu Items ──────────────────────────────────────────
    const shareItems: MenuItem[] = [
        { icon: <Link2 size={14} />, label: "Copy Conversation Link" },
        { icon: <FileText size={14} />, label: "Export as PDF" },
        { icon: <FileCode2 size={14} />, label: "Export as Markdown" },
        { icon: <Copy size={14} />, label: "Duplicate Workspace" },
    ];

    // ── Menu Items ────────────────────────────────────────────────
    const menuItems: MenuItem[] = [
        { icon: <Edit3 size={14} />, label: "Rename Workspace" },
        { icon: <RefreshCw size={14} />, label: "Clear Conversation" },
        { icon: <Sparkles size={14} />, label: "Switch AI Provider" },
        { icon: <Focus size={14} />, label: "Toggle Focus Mode" },
        { icon: <Settings size={14} />, label: "Settings" },
        { icon: <Trash2 size={14} />, label: "Delete Workspace", danger: true },
    ];

    const isActive = systemState === "processing" || systemState === "execution";

    return (
        <div className="fixed top-0 left-0 right-0 px-5 py-3.5 flex justify-between items-center z-50 select-none">

            {/* ── Left: spacer (N toggle lives in FloatingControls) ── */}
            <div />

            {/* ── Right: Share + Menu ──────────────────────────────── */}
            <div className="flex items-center gap-2">

                {/* ── Share Button ─────────────────────────────────── */}
                <div ref={shareRef} className="relative">
                    <button
                        onClick={() => { setShareOpen(!shareOpen); setMenuOpen(false); }}
                        className={cn(
                            "px-3 py-1.5 rounded-lg text-[12px] font-medium tracking-wide",
                            "border transition-all duration-200 cursor-pointer",
                            shareOpen
                                ? "bg-white/10 border-white/15 text-white/90"
                                : "bg-white/[0.04] border-white/8 text-white/50 hover:bg-white/[0.08] hover:text-white/70"
                        )}
                    >
                        <span className="flex items-center gap-1.5">
                            <Share2 size={12} />
                            Share
                        </span>
                    </button>

                    <AnimatePresence>
                        {shareOpen && (
                            <motion.div
                                variants={dropdownVariants}
                                initial="hidden"
                                animate="visible"
                                exit="exit"
                                className="absolute right-0 top-full mt-2 w-56 rounded-xl overflow-hidden
                                    bg-white/[0.06] backdrop-blur-2xl border border-white/10
                                    shadow-[0_8px_32px_rgba(0,0,0,0.4),0_0_1px_rgba(255,255,255,0.05)]"
                            >
                                <div className="p-1.5">
                                    {shareItems.map((item, i) => (
                                        <button
                                            key={i}
                                            onClick={() => { item.onClick?.(); setShareOpen(false); }}
                                            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg
                                                text-[12px] text-white/60 hover:text-white/90 hover:bg-white/[0.06]
                                                transition-colors duration-150 cursor-pointer"
                                        >
                                            <span className="text-white/30">{item.icon}</span>
                                            {item.label}
                                        </button>
                                    ))}
                                </div>
                            </motion.div>
                        )}
                    </AnimatePresence>
                </div>

                {/* ── 3-Dots Menu Button ──────────────────────────── */}
                <div ref={menuRef} className="relative">
                    <button
                        onClick={() => { setMenuOpen(!menuOpen); setShareOpen(false); }}
                        className={cn(
                            "p-2 rounded-lg transition-all duration-200 cursor-pointer border",
                            menuOpen
                                ? "bg-white/10 border-white/15 text-white/80"
                                : "bg-white/[0.04] border-white/8 text-white/40 hover:bg-white/[0.08] hover:text-white/60"
                        )}
                    >
                        <MoreHorizontal size={14} />
                    </button>

                    <AnimatePresence>
                        {menuOpen && (
                            <motion.div
                                variants={dropdownVariants}
                                initial="hidden"
                                animate="visible"
                                exit="exit"
                                className="absolute right-0 top-full mt-2 w-52 rounded-xl overflow-hidden
                                    bg-white/[0.06] backdrop-blur-2xl border border-white/10
                                    shadow-[0_8px_32px_rgba(0,0,0,0.4),0_0_1px_rgba(255,255,255,0.05)]"
                            >
                                <div className="p-1.5">
                                    {menuItems.map((item, i) => (
                                        <button
                                            key={i}
                                            onClick={() => { item.onClick?.(); setMenuOpen(false); }}
                                            className={cn(
                                                "w-full flex items-center gap-2.5 px-3 py-2 rounded-lg",
                                                "text-[12px] transition-colors duration-150 cursor-pointer",
                                                item.danger
                                                    ? "text-red-400/70 hover:text-red-400 hover:bg-red-500/[0.08] mt-1 border-t border-white/5 pt-2.5 rounded-t-none"
                                                    : "text-white/60 hover:text-white/90 hover:bg-white/[0.06]"
                                            )}
                                        >
                                            <span className={item.danger ? "text-red-400/40" : "text-white/30"}>
                                                {item.icon}
                                            </span>
                                            {item.label}
                                        </button>
                                    ))}
                                </div>
                            </motion.div>
                        )}
                    </AnimatePresence>
                </div>
            </div>
        </div>
    );
}
