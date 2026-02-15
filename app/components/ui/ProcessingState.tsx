"use client";

import { useState, useEffect, useRef } from "react";
import { cn } from "@/lib/utils";
import { motion, AnimatePresence } from "framer-motion";
import { Loader2, X, Sparkles, Clock, Coins } from "lucide-react";

const PROCESSING_STEPS = [
    "Parsing command...",
    "Building execution graph...",
    "Allocating resources...",
    "Executing pipeline...",
    "Aggregating results...",
];

interface ProcessingStateProps {
    isActive: boolean;
    command: string;
    onCancel: () => void;
}

export default function ProcessingState({ isActive, command, onCancel }: ProcessingStateProps) {
    const [currentStep, setCurrentStep] = useState(0);
    const [elapsedMs, setElapsedMs] = useState(0);
    const [tokens, setTokens] = useState(0);
    const startRef = useRef<number>(Date.now());

    // ── Progress through steps ───────────────────────────────────
    useEffect(() => {
        if (!isActive) {
            setCurrentStep(0);
            setElapsedMs(0);
            setTokens(0);
            return;
        }

        startRef.current = Date.now();

        const stepInterval = setInterval(() => {
            setCurrentStep((prev) => {
                if (prev < PROCESSING_STEPS.length - 1) return prev + 1;
                return prev;
            });
        }, 600);

        const timerInterval = setInterval(() => {
            setElapsedMs(Date.now() - startRef.current);
        }, 50);

        const tokenInterval = setInterval(() => {
            setTokens((prev) => prev + Math.floor(Math.random() * 30 + 10));
        }, 100);

        return () => {
            clearInterval(stepInterval);
            clearInterval(timerInterval);
            clearInterval(tokenInterval);
        };
    }, [isActive]);

    const progress = Math.min(((currentStep + 1) / PROCESSING_STEPS.length) * 100, 100);

    return (
        <AnimatePresence>
            {isActive && (
                <motion.div
                    initial={{ opacity: 0, y: 20, scale: 0.98 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 10, scale: 0.98 }}
                    transition={{ duration: 0.3 }}
                    className="fixed bottom-8 left-1/2 -translate-x-1/2 w-[560px] z-40"
                >
                    <div className="glass-strong rounded-2xl overflow-hidden">
                        {/* Progress Bar */}
                        <div className="h-1 bg-white/5 relative overflow-hidden">
                            <motion.div
                                className="h-full bg-gradient-to-r from-brand-primary via-accent-cyan to-brand-primary"
                                initial={{ width: "0%" }}
                                animate={{ width: `${progress}%` }}
                                transition={{ duration: 0.5, ease: "easeOut" }}
                            />
                            {/* Shimmer */}
                            <div className="absolute inset-0 overflow-hidden">
                                <div className="w-1/3 h-full bg-gradient-to-r from-transparent via-white/20 to-transparent animate-progress-slide" />
                            </div>
                        </div>

                        {/* Content */}
                        <div className="px-5 py-4">
                            {/* Header */}
                            <div className="flex items-center justify-between mb-3">
                                <div className="flex items-center gap-2">
                                    <Loader2 size={14} className="text-brand-primary animate-spin" />
                                    <span className="text-xs font-mono text-white/70">{command}</span>
                                </div>
                                <button
                                    onClick={onCancel}
                                    className="w-6 h-6 flex items-center justify-center rounded-full hover:bg-white/10 text-white/30 hover:text-white transition-colors"
                                    title="Cancel"
                                >
                                    <X size={12} />
                                </button>
                            </div>

                            {/* Steps */}
                            <div className="space-y-1.5 mb-3">
                                {PROCESSING_STEPS.map((step, i) => (
                                    <div
                                        key={step}
                                        className={cn(
                                            "flex items-center gap-2 text-xs font-mono transition-all duration-300",
                                            i < currentStep
                                                ? "text-emerald-400/70"
                                                : i === currentStep
                                                    ? "text-brand-primary"
                                                    : "text-white/15"
                                        )}
                                    >
                                        <span className={cn(
                                            "w-1.5 h-1.5 rounded-full shrink-0",
                                            i < currentStep
                                                ? "bg-emerald-400/70"
                                                : i === currentStep
                                                    ? "bg-brand-primary animate-pulse"
                                                    : "bg-white/10"
                                        )} />
                                        {step}
                                        {i === currentStep && (
                                            <Sparkles size={10} className="animate-pulse ml-1" />
                                        )}
                                    </div>
                                ))}
                            </div>

                            {/* Stats */}
                            <div className="flex items-center gap-4 pt-2 border-t border-white/5 text-[10px] font-mono text-white/30">
                                <span className="flex items-center gap-1">
                                    <Clock size={10} />
                                    {(elapsedMs / 1000).toFixed(1)}s
                                </span>
                                <span className="flex items-center gap-1">
                                    <Coins size={10} />
                                    {tokens.toLocaleString()} tokens
                                </span>
                                <span className="ml-auto text-brand-primary/60">
                                    {Math.round(progress)}%
                                </span>
                            </div>
                        </div>
                    </div>
                </motion.div>
            )}
        </AnimatePresence>
    );
}
