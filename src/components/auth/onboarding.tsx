"use client";

import React, { useState } from "react";
import { useProductivity } from "@/context/productivity-context";
import { ArrowRight, Sparkles, ShieldCheck, ChevronLeft } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";

export const Onboarding = () => {
    const { setUserId, onboardGuest, signInWithGoogle } = useProductivity();
    const [step, setStep] = useState<"landing" | "auth">("landing");
    const [pin, setPin] = useState(["", "", "", "", "", ""]);

    const pinRefs = [
        React.useRef<HTMLInputElement>(null),
        React.useRef<HTMLInputElement>(null),
        React.useRef<HTMLInputElement>(null),
        React.useRef<HTMLInputElement>(null),
        React.useRef<HTMLInputElement>(null),
        React.useRef<HTMLInputElement>(null),
    ];

    const handlePinChange = (index: number, value: string) => {
        if (value.length > 1) value = value[0];
        if (!/^\d*$/.test(value)) return;

        const newPin = [...pin];
        newPin[index] = value;
        setPin(newPin);

        if (value && index < 5) {
            pinRefs[index + 1].current?.focus();
        }
    };

    const handleKeyDown = (index: number, e: React.KeyboardEvent) => {
        if (e.key === "Backspace" && !pin[index] && index > 0) {
            pinRefs[index - 1].current?.focus();
        }
        if (e.key === "Enter" && pin.join("").length === 6) {
            handlePinSubmit();
        }
    };

    const handlePinSubmit = () => {
        const fullPin = pin.join("");
        if (fullPin.length === 6) {
            setUserId(`up_${fullPin}`);
        }
    };

    const copyExample = (text: string) => {
        navigator.clipboard.writeText(text);
        alert("Prompt copied! Paste it in the chat after setup.");
    };

    const setupExamples = [
        { label: "Spanish", icon: "🥘", prompt: "setup my workspace for learning Spanish" },
        { label: "Sugar-Free", icon: "🚫", prompt: "setup my workspace for quitting sugar" },
        { label: "High Protein", icon: "🥩", prompt: "setup my workspace to do high protein diet" },
    ];

    const [isLoading, setIsLoading] = useState(false);

    const handleOnboard = async () => {
        setIsLoading(true);
        try {
            await onboardGuest();
        } finally {
            setIsLoading(false);
        }
    };

    const handleNext = () => {
        if (step === "landing") setStep("auth");
    };

    const handleBack = () => {
        if (step === "auth") setStep("landing");
    };

    const steps = [
        { id: "landing", label: "Intro" },
        { id: "auth", label: "Access" }
    ];

    return (
        <div className="min-h-screen flex items-center justify-center p-4 overflow-hidden relative font-sans text-white bg-slate-950">
            {/* Background Effects */}
            <div className="absolute inset-0 overflow-hidden pointer-events-none">
                <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] blur-[120px] rounded-full bg-indigo-500/10" />
                <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] blur-[120px] rounded-full bg-purple-500/10" />
            </div>

            {/* Progress Navigation */}
            <div className="absolute top-12 left-1/2 -translate-x-1/2 flex items-center gap-3 z-50">
                {steps.map((s, i) => (
                    <React.Fragment key={s.id}>
                        <div className={cn(
                            "w-2 h-2 rounded-full transition-all duration-500 shadow-lg",
                            step === s.id ? "bg-indigo-400 scale-125" : "bg-white/10"
                        )} />
                        {i < steps.length - 1 && <div className="w-8 h-[1px] bg-white/5" />}
                    </React.Fragment>
                ))}
            </div>

            <AnimatePresence mode="wait">
                {step === "landing" && (
                    <motion.div
                        key="landing"
                        initial={{ opacity: 0, y: 30 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.95 }}
                        transition={{ duration: 0.6, ease: [0.23, 1, 0.32, 1] }}
                        className="max-w-7xl w-full grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-16 items-center z-10 px-4 py-8 lg:py-16 overflow-y-auto"
                    >
                        {/* Left Side: Hero and Access */}
                        <div className="lg:col-span-5 text-left space-y-8 flex flex-col justify-center">
                            <div className="space-y-5">
                                <motion.div
                                    initial={{ opacity: 0, x: -10 }}
                                    animate={{ opacity: 1, x: 0 }}
                                    className="inline-flex items-center px-4 py-1.5 rounded-full bg-indigo-500/10 border border-indigo-500/20 text-[10px] font-black uppercase tracking-[0.25em] text-indigo-300 w-fit"
                                >
                                    <Sparkles className="w-3.5 h-3.5 mr-2 animate-pulse" />
                                    Your Personal OS for Mastery
                                </motion.div>
                                <h1 className="text-5xl md:text-7xl font-black tracking-tighter leading-[0.95] text-white">
                                    Master your <br />
                                    <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-400 via-purple-400 to-pink-400">pursuit.</span>
                                </h1>
                                <p className="text-base text-white/50 font-medium leading-relaxed">
                                    TaskStack is a unified, cognitive environment built for artisans, creators, and builders. Design custom AI learning tracks, map your energy states, and earn XP.
                                </p>
                            </div>

                            <div className="flex flex-col sm:flex-row lg:flex-col gap-3">
                                {/* Google Sign In */}
                                <button
                                    onClick={() => signInWithGoogle()}
                                    className="flex items-center justify-center gap-3 bg-white text-slate-900 px-6 py-4.5 text-sm font-black rounded-2xl hover:scale-105 active:scale-95 transition-all shadow-xl shadow-white/5 cursor-pointer w-full sm:flex-1 lg:flex-none"
                                >
                                    <svg viewBox="0 0 24 24" width="18" height="18" xmlns="http://www.w3.org/2000/svg">
                                        <g transform="matrix(1, 0, 0, 1, 27.009001, -39.238998)">
                                            <path fill="#4285F4" d="M -3.264 51.509 C -3.264 50.719 -3.334 49.969 -3.454 49.239 L -14.754 49.239 L -14.754 53.749 L -8.284 53.749 C -8.574 55.229 -9.424 56.479 -10.684 57.329 L -10.684 60.329 L -6.824 60.329 C -4.564 58.239 -3.264 55.159 -3.264 51.509 Z" />
                                            <path fill="#34A853" d="M -14.754 63.239 C -11.514 63.239 -8.804 62.159 -6.824 60.329 L -10.684 57.329 C -11.764 58.049 -13.134 58.489 -14.754 58.489 C -17.884 58.489 -20.534 56.379 -21.484 53.529 L -25.464 53.529 L -25.464 56.619 C -23.494 60.539 -19.444 63.239 -14.754 63.239 Z" />
                                            <path fill="#FBBC05" d="M -21.484 53.529 C -21.734 52.809 -21.864 52.039 -21.864 51.239 C -21.864 50.439 -21.724 49.669 -21.484 48.949 L -21.484 45.859 L -25.464 45.859 C -26.284 47.479 -26.754 49.299 -26.754 51.239 C -26.754 53.179 -26.284 54.999 -25.464 56.619 L -21.484 53.529 Z" />
                                            <path fill="#EA4335" d="M -14.754 43.989 C -12.984 43.989 -11.404 44.599 -10.154 45.789 L -6.734 42.369 C -8.804 40.429 -11.514 39.239 -14.754 39.239 C -19.444 39.239 -23.494 41.939 -25.464 45.859 L -21.484 48.949 C -20.534 46.099 -17.884 43.989 -14.754 43.989 Z" />
                                        </g>
                                    </svg>
                                    Continue with Google
                                </button>

                                <button
                                    onClick={handleOnboard}
                                    disabled={isLoading}
                                    className="bg-white/10 border border-white/10 text-white px-6 py-4.5 text-sm font-black rounded-2xl hover:bg-white/20 active:scale-95 transition-all flex items-center justify-center shadow-lg disabled:opacity-50 cursor-pointer w-full sm:flex-1 lg:flex-none"
                                >
                                    {isLoading ? "Generating..." : "New Guest Workspace"}
                                    {!isLoading && <ArrowRight className="ml-2 w-4 h-4" />}
                                </button>
                                <button
                                    onClick={handleNext}
                                    className="bg-white/5 border border-white/5 text-white/50 px-6 py-4.5 text-sm font-bold rounded-2xl hover:bg-white/10 transition-all active:scale-95 cursor-pointer w-full sm:flex-1 lg:flex-none"
                                >
                                    Recover Session
                                </button>
                            </div>

                            {/* Prompt Examples */}
                            <div className="space-y-3 pt-4">
                                <span className="text-[10px] font-black uppercase tracking-widest text-white/30">Quick-Start Goal Prompts</span>
                                <div className="grid grid-cols-3 gap-2">
                                    {setupExamples.map((ex) => (
                                        <button
                                            key={ex.label}
                                            onClick={() => copyExample(ex.prompt)}
                                            className="p-3.5 rounded-xl bg-white/[0.02] border border-white/5 hover:border-white/15 hover:bg-white/[0.04] text-left transition-all group cursor-pointer"
                                        >
                                            <span className="text-xl mb-1 block">{ex.icon}</span>
                                            <h3 className="text-[10px] font-bold uppercase tracking-wider text-white/40 group-hover:text-white/60 transition-colors truncate">{ex.label}</h3>
                                        </button>
                                    ))}
                                </div>
                            </div>
                        </div>

                        {/* Right Side: Features Showcase Grid */}
                        <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
                            {[
                                { title: "🤖 Custom AI Personalities", desc: "Interact with companions that have character! Switch between Rude (Default) 🤬, Dramatic 🎭, Hype Beast ⚡, or Scurvy Pirate 🏴‍☠️.", color: "border-pink-500/20 hover:border-pink-500/40 bg-pink-500/[0.01]" },
                                { title: "🧠 Energy-Aware OS", desc: "Log daily energy maps. Auto-swaps to Low Energy/Recovery Mode to protect you from cognitive fatigue.", color: "border-amber-500/20 hover:border-amber-500/40 bg-amber-500/[0.01]" },
                                { title: "🎮 Level Journey & XP", desc: "Earn XP for logged standups, completed pomodoros, and finished challenges. Level up and unlock achievements!", color: "border-emerald-500/20 hover:border-emerald-500/40 bg-emerald-500/[0.01]" },
                                { title: "📈 Adaptive Skill Tracks", desc: "Describe any goal. The AI builds a complete learning roadmap with challenges, resources, and deadlines tailored to your level.", color: "border-indigo-500/20 hover:border-indigo-500/40 bg-indigo-500/[0.01]" },
                                { title: "⏱️ Deep Focus Flow", desc: "Hit the flow state with our custom Pomodoro timer. Saves complete logs of your daily focus history and momentum.", color: "border-orange-500/20 hover:border-orange-500/40 bg-orange-500/[0.01]" },
                                { title: "📝 Creative Workspace", desc: "A full productivity suite: reusable code Snippets, daily Standup logger, Distraction journals, and Weekly reviews.", color: "border-purple-500/20 hover:border-purple-500/40 bg-purple-500/[0.01]" }
                            ].map((f, i) => (
                                <motion.div
                                    key={i}
                                    initial={{ opacity: 0, y: 15 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    transition={{ delay: 0.1 * i, duration: 0.4 }}
                                    whileHover={{ y: -4, scale: 1.01 }}
                                    className={cn(
                                        "p-5 rounded-2xl border bg-slate-900/40 backdrop-blur-md text-left transition-all duration-300 shadow-lg flex flex-col justify-between min-h-[140px]",
                                        f.color
                                    )}
                                >
                                    <div className="space-y-2">
                                        <h3 className="text-sm font-bold text-white tracking-tight">{f.title}</h3>
                                        <p className="text-[11px] text-white/40 leading-relaxed font-medium">{f.desc}</p>
                                    </div>
                                </motion.div>
                            ))}
                        </div>
                    </motion.div>
                )}

                {step === "auth" && (
                    <motion.div
                        key="auth"
                        initial={{ opacity: 0, scale: 0.95 }}
                        animate={{ opacity: 1, scale: 1 }}
                        className="max-w-md w-full z-10"
                    >
                        <div className="bg-white/[0.03] border border-white/10 p-8 rounded-[3rem] backdrop-blur-3xl space-y-8">
                            <div className="text-center space-y-2">
                                <ShieldCheck className="w-10 h-10 text-indigo-400 mx-auto" />
                                <h2 className="text-4xl font-black tracking-tighter">
                                    Access PIN.
                                </h2>
                                <p className="text-white/40 font-medium italic">Enter your 6-digit workspace PIN to continue.</p>
                            </div>

                            <div className="flex justify-between gap-2 px-2">
                                {pin.map((digit, i) => (
                                    <input
                                        key={i}
                                        ref={pinRefs[i]}
                                        type="text"
                                        maxLength={1}
                                        value={digit}
                                        onPaste={(e) => {
                                            if (i === 0) {
                                                e.preventDefault();
                                                const pastedData = e.clipboardData.getData("text").trim().slice(0, 6);
                                                if (/^\d+$/.test(pastedData)) {
                                                    const newPin = [...pin];
                                                    pastedData.split("").forEach((d, idx) => {
                                                        if (idx < 6) newPin[idx] = d;
                                                    });
                                                    setPin(newPin);
                                                    const nextIndex = Math.min(pastedData.length, 5);
                                                    pinRefs[nextIndex].current?.focus();
                                                }
                                            }
                                        }}
                                        onChange={(e) => handlePinChange(i, e.target.value)}
                                        onKeyDown={(e) => handleKeyDown(i, e)}
                                        className="w-12 h-16 bg-white/5 border border-white/10 rounded-xl text-center text-2xl font-black focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 outline-none transition-all"
                                    />
                                ))}
                            </div>

                            <button
                                onClick={handlePinSubmit}
                                disabled={pin.join("").length < 6}
                                className="w-full bg-white text-slate-950 py-5 rounded-2xl font-black text-xs uppercase tracking-widest shadow-xl hover:scale-[1.02] active:scale-95 transition-all disabled:opacity-30"
                            >
                                Enter Workspace
                            </button>

                            <button
                                onClick={handleBack}
                                className="w-full text-white/20 hover:text-white/40 py-2 text-[10px] font-extrabold uppercase tracking-widest transition-colors flex items-center justify-center gap-2"
                            >
                                <ChevronLeft className="w-3 h-3" />
                                Go Back
                            </button>
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
};
