"use client";

/**
 * @file sticky-notes.tsx
 * @description Draggable sticky-notes board backed by Redis. Spring physics on
 * drag, color picker, inline editing. Respects the `stickyNotes` limit.
 */

import React from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Plus, X, StickyNote as StickyIcon, Loader2 } from "lucide-react";
import { useProductivity } from "@/context/productivity-context";
import {
  getStickyNotes,
  saveStickyNote,
  updateStickyNote,
  deleteStickyNote,
  type StickyNote,
} from "@/services/productivity-service";
import { useRipple } from "./effects/task-effects";
import { cn } from "@/lib/utils";

const COLORS: Record<string, string> = {
  amber: "bg-amber-200 text-amber-950 shadow-amber-500/20",
  pink: "bg-pink-200 text-pink-950 shadow-pink-500/20",
  green: "bg-green-200 text-green-950 shadow-green-500/20",
  blue: "bg-sky-200 text-sky-950 shadow-sky-500/20",
  purple: "bg-purple-200 text-purple-950 shadow-purple-500/20",
};
const COLOR_KEYS = Object.keys(COLORS);

// Approximate footprint of a single note (w-48 = 192px wide, ~224px tall),
// used to grow the canvas so notes never get clipped.
const NOTE_W = 192;
const NOTE_H = 224;

export function StickyNotes() {
  const { userId } = useProductivity();
  const [notes, setNotes] = React.useState<StickyNote[]>([]);
  const [isLoading, setIsLoading] = React.useState(true);
  const [limitMsg, setLimitMsg] = React.useState<string | null>(null);
  const boardRef = React.useRef<HTMLDivElement>(null);
  const { onPointerDown, rippleNodes } = useRipple();

  React.useEffect(() => {
    if (!userId) return;
    getStickyNotes(userId)
      .then(setNotes)
      .catch((e) => console.error("[StickyNotes] load failed", e))
      .finally(() => setIsLoading(false));
  }, [userId]);

  const addNote = async () => {
    if (!userId) return;
    const i = notes.length;
    const color = COLOR_KEYS[i % COLOR_KEYS.length];
    // Lay new notes out in a tidy grid so they don't pile on top of each other.
    const col = i % 4;
    const row = Math.floor(i / 4);
    const res = await saveStickyNote(userId, {
      text: "",
      color,
      x: 24 + col * (NOTE_W + 20),
      y: 24 + row * (NOTE_H + 20),
    });
    if (res?.limitReached) {
      setLimitMsg(
        "🛑 Whoa there, note hoarder — are you actually making notes or just playing? You've maxed out at 10. Go delete some old ones, THEN come crawling back for more."
      );
      setTimeout(() => setLimitMsg(null), 6000);
      return;
    }
    setNotes((n) => [res, ...n]);
  };

  const patchNote = (id: string, patch: Partial<StickyNote>) => {
    setNotes((n) => n.map((note) => (note.id === id ? { ...note, ...patch } : note)));
    if (userId) void updateStickyNote(userId, { id, ...patch });
  };

  const removeNote = (id: string) => {
    setNotes((n) => n.filter((note) => note.id !== id));
    if (userId) void deleteStickyNote(userId, id);
  };

  // Grow the canvas vertically to contain every note (plus padding) so notes
  // are never clipped — the board expands as more notes are added/dragged down.
  const canvasHeight = React.useMemo(() => {
    const maxBottom = notes.reduce((m, n) => Math.max(m, n.y + NOTE_H), 0);
    return Math.max(460, maxBottom + 48);
  }, [notes]);

  return (
    <div className="w-full max-w-6xl mx-auto">
      <div className="flex items-center justify-between mb-6 px-1">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-amber-400/20 text-amber-600 flex items-center justify-center">
            <StickyIcon className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-lg font-black tracking-tight text-foreground">Sticky Notes</h2>
            <p className="text-[10px] uppercase font-black tracking-widest text-muted-foreground/60">
              Drag · jot · vibe
            </p>
          </div>
        </div>
        <motion.button
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.92 }}
          onClick={addNote}
          onPointerDown={onPointerDown}
          className="ripple-host relative flex items-center gap-2 px-4 py-2.5 bg-foreground text-background rounded-2xl text-xs font-black uppercase tracking-widest shadow-lg active:scale-95 transition-all"
        >
          {rippleNodes}
          <Plus className="w-4 h-4" /> Add Note
        </motion.button>
      </div>

      <AnimatePresence>
        {limitMsg && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="mb-4 px-4 py-2.5 rounded-xl bg-red-500/10 border border-red-500/30 text-red-500 text-xs font-bold leading-relaxed"
          >
            {limitMsg}
          </motion.div>
        )}
      </AnimatePresence>

      <div
        ref={boardRef}
        className="relative rounded-[2rem] border border-dashed border-border bg-muted/20 transition-[height] duration-300"
        style={{
          height: canvasHeight,
          backgroundImage:
            "radial-gradient(circle, rgba(120,120,120,0.12) 1px, transparent 1px)",
          backgroundSize: "22px 22px",
        }}
      >
        {isLoading ? (
          <div className="absolute inset-0 flex items-center justify-center text-muted-foreground">
            <Loader2 className="w-6 h-6 animate-spin" />
          </div>
        ) : notes.length === 0 ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-muted-foreground/60">
            <StickyIcon className="w-10 h-10" />
            <p className="text-xs font-bold uppercase tracking-widest">No notes yet — add one</p>
          </div>
        ) : (
          <AnimatePresence>
            {notes.map((note) => (
              <motion.div
                key={note.id}
                drag
                dragConstraints={boardRef}
                dragMomentum={false}
                dragElastic={0.12}
                onDragEnd={(_, info) =>
                  patchNote(note.id, {
                    x: Math.max(0, note.x + info.offset.x),
                    y: Math.max(0, note.y + info.offset.y),
                  })
                }
                initial={{ scale: 0, rotate: -8, opacity: 0 }}
                animate={{ scale: 1, rotate: 0, opacity: 1 }}
                exit={{ scale: 0, rotate: 10, opacity: 0 }}
                transition={{ type: "spring", stiffness: 320, damping: 22 }}
                whileDrag={{ scale: 1.06, rotate: 2, zIndex: 50, cursor: "grabbing" }}
                whileHover={{ scale: 1.03 }}
                style={{ position: "absolute", left: note.x, top: note.y }}
                className={cn(
                  "w-48 min-h-[12rem] p-3 rounded-lg shadow-xl select-none group flex flex-col",
                  COLORS[note.color] || COLORS.amber
                )}
              >
                <div className="flex items-center justify-between mb-1">
                  <div className="flex gap-1">
                    {COLOR_KEYS.map((c) => (
                      <button
                        key={c}
                        onClick={() => patchNote(note.id, { color: c })}
                        className={cn(
                          "w-3 h-3 rounded-full border border-black/10 transition-transform hover:scale-125",
                          COLORS[c].split(" ")[0],
                          note.color === c && "ring-2 ring-black/30"
                        )}
                        aria-label={`color ${c}`}
                      />
                    ))}
                  </div>
                  <button
                    onClick={() => removeNote(note.id)}
                    className="opacity-0 group-hover:opacity-100 transition-opacity p-0.5 rounded hover:bg-black/10"
                    aria-label="delete note"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
                <textarea
                  value={note.text}
                  onChange={(e) => patchNote(note.id, { text: e.target.value })}
                  placeholder="Type something…"
                  className="flex-1 w-full bg-transparent resize-none outline-none text-sm font-medium placeholder:text-black/30 leading-snug"
                  // Prevent drag from hijacking text selection
                  onPointerDownCapture={(e) => e.stopPropagation()}
                />
              </motion.div>
            ))}
          </AnimatePresence>
        )}
      </div>
    </div>
  );
}
