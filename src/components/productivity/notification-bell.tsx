"use client";

import React from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Bell, X } from "lucide-react";
import { useProductivity } from "@/context/productivity-context";
import { getNotifications, type AppNotificationTone } from "@/lib/notifications-config";
import { isOverdue } from "@/components/productivity/effects/task-effects";
import { cn } from "@/lib/utils";

const TONE_STYLES: Record<AppNotificationTone, string> = {
  savage: "border-rose-500/30 bg-rose-500/5",
  warn: "border-orange-500/30 bg-orange-500/5",
  info: "border-border bg-muted/30",
  success: "border-emerald-500/30 bg-emerald-500/5",
};

export function NotificationBell() {
  const { challenges, persona } = useProductivity();
  const [isOpen, setIsOpen] = React.useState(false);
  const ref = React.useRef<HTMLDivElement>(null);

  const completed = challenges.filter((c) => c.completed).length;
  const overdue = challenges.filter((c) => isOverdue(c.deadline, c.completed)).length;
  const notifications = React.useMemo(
    () => getNotifications(persona?.mood, completed, challenges.length, overdue),
    [persona?.mood, completed, challenges.length, overdue]
  );

  // "Unread" = there's something the user should act on (a nag or overdue alert).
  const hasAlert = notifications.some((n) => n.tone === "savage" || n.tone === "warn");

  React.useEffect(() => {
    function onClickOutside(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setIsOpen(false);
    }
    document.addEventListener("mousedown", onClickOutside);
    return () => document.removeEventListener("mousedown", onClickOutside);
  }, []);

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setIsOpen((o) => !o)}
        className="relative p-2 text-muted-foreground hover:text-foreground hover:bg-muted rounded-full transition-all active:scale-90"
        title="Notifications"
        aria-label="Notifications"
      >
        <Bell className="w-5 h-5" />
        {hasAlert && (
          <motion.span
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            className="absolute top-1 right-1 w-2.5 h-2.5 rounded-full bg-rose-500 border-2 border-background"
          >
            <span className="absolute inset-0 rounded-full bg-rose-500 animate-ping" />
          </motion.span>
        )}
      </button>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 10 }}
            transition={{ duration: 0.15 }}
            className="absolute right-0 mt-3 w-80 max-h-[70vh] overflow-y-auto custom-scrollbar bg-card border border-border rounded-2xl shadow-2xl z-50"
            style={{ transformOrigin: "top right" }}
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-border sticky top-0 bg-card">
              <span className="text-[11px] font-black uppercase tracking-[0.25em] text-muted-foreground">
                Notifications
              </span>
              <button
                onClick={() => setIsOpen(false)}
                className="p-1 rounded-lg hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3 space-y-2">
              {notifications.length === 0 ? (
                <p className="text-xs text-muted-foreground text-center py-6">No notifications.</p>
              ) : (
                notifications.map((n) => (
                  <div
                    key={n.id}
                    className={cn("p-3 rounded-xl border", TONE_STYLES[n.tone])}
                  >
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-base leading-none">{n.emoji}</span>
                      <span
                        className={cn(
                          "text-xs font-black",
                          n.tone === "savage" && "text-rose-500",
                          n.tone === "warn" && "text-orange-500",
                          n.tone === "success" && "text-emerald-500",
                          n.tone === "info" && "text-foreground"
                        )}
                      >
                        {n.title}
                      </span>
                    </div>
                    <p className="text-[11px] text-muted-foreground leading-relaxed">{n.message}</p>
                  </div>
                ))
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
