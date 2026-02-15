"use client";

import { useState, useCallback } from "react";
import { cn } from "@/lib/utils";
import { motion, AnimatePresence } from "framer-motion";
import { Copy, Check, ChevronDown, ChevronUp } from "lucide-react";
import { Highlight, themes } from "prism-react-renderer";

// ── Language Display Names ────────────────────────────────────────
const LANG_LABELS: Record<string, string> = {
    js: "JavaScript",
    jsx: "JSX",
    ts: "TypeScript",
    tsx: "TSX",
    py: "Python",
    python: "Python",
    html: "HTML",
    css: "CSS",
    json: "JSON",
    bash: "Bash",
    sh: "Shell",
    sql: "SQL",
    go: "Go",
    rust: "Rust",
    java: "Java",
    cpp: "C++",
    c: "C",
    ruby: "Ruby",
    php: "PHP",
    swift: "Swift",
    kotlin: "Kotlin",
    yaml: "YAML",
    markdown: "Markdown",
    plaintext: "Code",
};

interface CodePanelProps {
    code: string;
    language: string;
}

export default function CodePanel({ code, language }: CodePanelProps) {
    const [copied, setCopied] = useState(false);
    const [collapsed, setCollapsed] = useState(false);

    const lineCount = code.split("\n").length;
    const isLong = lineCount > 15;
    const lang = language.toLowerCase();
    const displayLang = LANG_LABELS[lang] || lang.charAt(0).toUpperCase() + lang.slice(1);

    const handleCopy = useCallback(async () => {
        await navigator.clipboard.writeText(code);
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
    }, [code]);

    return (
        <div className="my-2 rounded-xl overflow-hidden border border-white/[0.06] bg-[#0d0d14]/80 backdrop-blur-md shadow-[0_4px_24px_rgba(0,0,0,0.4)]">
            {/* ── Header Bar ───────────────────────────────────────── */}
            <div className="flex items-center justify-between px-4 py-2 border-b border-white/[0.05] bg-white/[0.02]">
                <div className="flex items-center gap-2">
                    {/* Terminal dots */}
                    <div className="flex gap-1.5">
                        <span className="w-2 h-2 rounded-full bg-red-500/40" />
                        <span className="w-2 h-2 rounded-full bg-yellow-500/40" />
                        <span className="w-2 h-2 rounded-full bg-green-500/40" />
                    </div>
                    <span className="text-[10px] font-mono text-white/30 uppercase tracking-wider ml-2">
                        {displayLang}
                    </span>
                </div>

                <div className="flex items-center gap-1">
                    {/* Expand/Collapse (only for long code) */}
                    {isLong && (
                        <button
                            onClick={() => setCollapsed(!collapsed)}
                            className="p-1.5 rounded-md text-white/25 hover:text-white/60 hover:bg-white/[0.05] transition-all duration-150 cursor-pointer"
                            title={collapsed ? "Expand" : "Collapse"}
                        >
                            {collapsed ? <ChevronDown size={13} /> : <ChevronUp size={13} />}
                        </button>
                    )}

                    {/* Copy */}
                    <button
                        onClick={handleCopy}
                        className="p-1.5 rounded-md text-white/25 hover:text-white/60 hover:bg-white/[0.05] transition-all duration-150 cursor-pointer"
                        title="Copy code"
                    >
                        {copied ? (
                            <Check size={13} className="text-emerald-400" />
                        ) : (
                            <Copy size={13} />
                        )}
                    </button>
                </div>
            </div>

            {/* ── Code Body ────────────────────────────────────────── */}
            <AnimatePresence initial={false}>
                {!collapsed && (
                    <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: "auto", opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.2, ease: "easeInOut" }}
                        className="overflow-hidden"
                    >
                        <div className={cn(
                            "px-4 py-3 overflow-x-auto custom-scrollbar",
                            isLong && "max-h-[400px] overflow-y-auto"
                        )}>
                            <Highlight
                                theme={themes.nightOwl}
                                code={code}
                                language={lang as any}
                            >
                                {({ tokens, getLineProps, getTokenProps }) => (
                                    <pre className="text-[12px] leading-[1.7] font-mono">
                                        {tokens.map((line, i) => (
                                            <div key={i} {...getLineProps({ line })} className="table-row">
                                                <span className="table-cell pr-4 text-right text-white/15 select-none text-[10px] w-8">
                                                    {i + 1}
                                                </span>
                                                <span className="table-cell">
                                                    {line.map((token, key) => (
                                                        <span key={key} {...getTokenProps({ token })} />
                                                    ))}
                                                </span>
                                            </div>
                                        ))}
                                    </pre>
                                )}
                            </Highlight>
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>

            {/* Collapsed indicator */}
            {collapsed && (
                <div className="px-4 py-2 text-[10px] text-white/20 font-mono">
                    {lineCount} lines collapsed
                </div>
            )}
        </div>
    );
}
