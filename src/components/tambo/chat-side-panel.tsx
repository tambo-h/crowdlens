"use client";

import React, { useState } from "react";
import { MessageThreadFull } from "./message-thread-full";
import { ThreadHistory, ThreadHistoryHeader, ThreadHistoryList, ThreadHistoryNewButton, ThreadHistorySearch } from "./thread-history";
import { ChevronRight, ChevronLeft, MessageSquare, X, History, Maximize2, Minimize2, GripHorizontal, Sparkles } from "lucide-react";
import { useProductivity } from "@/context/productivity-context";
import { getAssistantName, PERSONALITY_META } from "@/lib/personalities";
import { useRipple } from "@/components/productivity/effects/task-effects";
import { cn } from "@/lib/utils";
import { motion, AnimatePresence } from "framer-motion";

export function ChatSidePanel() {
    const { isChatOpen, setIsChatOpen, persona } = useProductivity();
    const mood = persona?.mood;
    const assistantName = getAssistantName(mood);
    const assistantEmoji = mood ? PERSONALITY_META[mood]?.emoji : undefined;
    const { onPointerDown, rippleNodes } = useRipple();
    const [isFullscreen, setIsFullscreen] = useState(false);
    const [panelWidth, setPanelWidth] = useState(400);

    return (
        <div className="fixed inset-0 pointer-events-none z-50">
            {/* Floating Toggle Button */}
            <AnimatePresence>
                {!isChatOpen && (
                    <motion.button
                        initial={{ scale: 0, rotate: -45, filter: "blur(10px)" }}
                        animate={{ scale: 1, rotate: 0, filter: "blur(0px)" }}
                        exit={{ scale: 0, rotate: 45, filter: "blur(10px)" }}
                        whileHover={{ scale: 1.1, y: -5 }}
                        whileTap={{ scale: 0.9 }}
                        onClick={() => setIsChatOpen(true)}
                        onPointerDown={onPointerDown}
                        className="ripple-host fixed bottom-20 md:bottom-8 right-4 md:right-8 z-50 p-4 md:p-5 bg-primary text-primary-foreground rounded-2xl md:rounded-3xl shadow-[0_20px_50px_rgba(61,61,61,0.3)] hover:shadow-[0_25px_60px_rgba(61,61,61,0.4)] transition-all duration-500 group pointer-events-auto border border-white/20"
                    >
                        {rippleNodes}
                        <div className="relative">
                            <MessageSquare className="w-6 h-6" />
                            <motion.span
                                animate={{ scale: [1, 1.2, 1] }}
                                transition={{ repeat: Infinity, duration: 2 }}
                                className="absolute -top-1 -right-1 w-3 h-3 bg-accent rounded-full border-2 border-primary"
                            />
                        </div>
                    </motion.button>
                )}
            </AnimatePresence>

            {/* Resizable Chat Window */}
            <AnimatePresence mode="wait">
                {isChatOpen && (
                    <motion.div
                        initial={{ opacity: 0, rotateY: -95, scale: 0.92, filter: "blur(14px)" }}
                        animate={{
                            opacity: 1,
                            rotateY: 0,
                            scale: 1,
                            filter: "blur(0px)",
                        }}
                        exit={{ opacity: 0, rotateY: 95, scale: 0.92, filter: "blur(14px)" }}
                        // 3D door-swing: the panel swivels open on its right-edge hinge.
                        transition={{ type: "spring", stiffness: 260, damping: 22, mass: 0.9 }}
                        className={cn(
                            "fixed flex flex-col glass-panel border border-border/50 shadow-[0_50px_100px_-20px_rgba(0,0,0,0.1)] dark:shadow-[0_50px_100px_-20px_rgba(0,0,0,0.5)] pointer-events-auto origin-right overflow-hidden",
                            isFullscreen
                              ? "inset-0 rounded-none"
                              : "inset-0 rounded-none md:top-4 md:right-4 md:bottom-4 md:left-auto md:rounded-[2.5rem]"
                        )}
                        style={{
                            width: isFullscreen ? undefined : (typeof window !== 'undefined' && window.innerWidth >= 768 ? Math.max(350, Math.min(panelWidth, 850)) : undefined),
                            direction: "rtl",
                            transformPerspective: 1400
                        }}
                    >
                        <div style={{ direction: "ltr" }} className="w-full h-full flex flex-col overflow-hidden relative">
                            {/* Panel Header */}
                            <header className="flex items-center justify-between p-6 border-b border-border/10 bg-background/20 backdrop-blur-md">
                                <div className="flex items-center gap-4">
                                    <motion.div
                                        animate={{
                                            boxShadow: ["0 0 0 0px rgba(99,102,241,0)", "0 0 0 10px rgba(99,102,241,0.1)", "0 0 0 0px rgba(99,102,241,0)"]
                                        }}
                                        transition={{ repeat: Infinity, duration: 3 }}
                                        className="w-10 h-10 rounded-2xl bg-gradient-to-br from-primary to-indigo-600 flex items-center justify-center shadow-lg"
                                    >
                                        <Sparkles className="w-5 h-5 text-white" />
                                    </motion.div>
                                    <div>
                                        <AnimatePresence mode="wait">
                                            <motion.h2
                                                key={assistantName}
                                                initial={{ opacity: 0, y: 6, filter: "blur(4px)" }}
                                                animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                                                exit={{ opacity: 0, y: -6, filter: "blur(4px)" }}
                                                transition={{ duration: 0.25 }}
                                                className="text-sm font-black text-foreground uppercase tracking-tighter flex items-center gap-1.5"
                                            >
                                                {assistantEmoji && <span className="text-base leading-none">{assistantEmoji}</span>}
                                                {assistantName}
                                            </motion.h2>
                                        </AnimatePresence>
                                    </div>
                                </div>

                                <div className="flex items-center gap-2">
                                    {[
                                        { icon: isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />, action: () => setIsFullscreen(!isFullscreen), label: isFullscreen ? "Collapse" : "Expand" },
                                        { icon: <X className="w-4 h-4" />, action: () => setIsChatOpen(false), label: "Dismiss" }
                                    ].map((btn, i) => (
                                        <button
                                            key={i}
                                            onClick={btn.action}
                                            className={cn(
                                                "p-3 rounded-xl transition-all duration-300 flex items-center justify-center",
                                                "bg-muted/50 text-muted-foreground hover:text-foreground hover:bg-muted hover:scale-105"
                                            )}
                                        >
                                            {btn.icon}
                                        </button>
                                    ))}
                                </div>
                            </header>

                            <div className="flex-1 flex overflow-hidden">
                                <div className="flex-1 overflow-hidden h-full flex flex-col bg-background/10">
                                    <motion.div
                                        initial={{ opacity: 0 }}
                                        animate={{ opacity: 1 }}
                                        transition={{ delay: 0.3 }}
                                        className="flex-1 overflow-hidden"
                                    >
                                        <MessageThreadFull hideHeader />
                                    </motion.div>
                                </div>
                            </div>
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
}
