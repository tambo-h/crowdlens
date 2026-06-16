"use client";

/**
 * @file creator-links.tsx
 * @description "Connect" footer with the creator's LinkedIn, GitHub, and a
 * bot-resistant email.
 *
 * Anti-scrape strategy for the email:
 *  - The full address is NEVER a contiguous string in the source or markup,
 *    so a crawler regexing the HTML/JS for `user@domain` finds nothing.
 *  - It's assembled at runtime from separate parts.
 *  - It only enters the DOM after a human click ("Reveal email").
 */

import React from "react";
import { Linkedin, Github, Mail, Copy, Check } from "lucide-react";

const LINKEDIN_URL = "https://www.linkedin.com/in/sonu-suresh-b2a678139/";
const GITHUB_URL = "https://github.com/sonu-suresh";

// Email split into parts — reassembled only at runtime, never stored whole.
const EMAIL_USER = ["sonu", "suresh707"]; // joined with "."
const EMAIL_DOMAIN = ["gmail", "com"]; // joined with "."
const buildEmail = () => `${EMAIL_USER.join(".")}@${EMAIL_DOMAIN.join(".")}`;

export function CreatorLinks() {
  const [email, setEmail] = React.useState<string | null>(null);
  const [copied, setCopied] = React.useState(false);

  const reveal = (e: React.MouseEvent) => {
    e.stopPropagation();
    setEmail(buildEmail());
  };

  const copy = (e: React.MouseEvent) => {
    e.stopPropagation();
    const addr = buildEmail();
    navigator.clipboard.writeText(addr);
    setEmail(addr);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="p-4 border-t border-border space-y-3">
      <div className="text-[10px] font-black uppercase tracking-[0.25em] text-muted-foreground">
        Built by Sonu Suresh
      </div>

      <div className="flex items-center gap-2">
        <a
          href={LINKEDIN_URL}
          target="_blank"
          rel="noopener noreferrer"
          onClick={(e) => e.stopPropagation()}
          title="LinkedIn"
          className="flex-1 flex items-center justify-center gap-2 h-10 rounded-xl bg-[#0A66C2]/10 text-[#0A66C2] hover:bg-[#0A66C2]/20 transition-all active:scale-95 text-xs font-bold"
        >
          <Linkedin className="w-4 h-4" />
          LinkedIn
        </a>
        <a
          href={GITHUB_URL}
          target="_blank"
          rel="noopener noreferrer"
          onClick={(e) => e.stopPropagation()}
          title="GitHub"
          className="flex-1 flex items-center justify-center gap-2 h-10 rounded-xl bg-foreground/5 text-foreground hover:bg-foreground/10 transition-all active:scale-95 text-xs font-bold"
        >
          <Github className="w-4 h-4" />
          GitHub
        </a>
      </div>

      {/* Email — revealed only on click, assembled at runtime */}
      {email ? (
        <div className="flex items-center gap-2">
          <a
            href={`mailto:${email}`}
            onClick={(e) => e.stopPropagation()}
            className="flex-1 flex items-center gap-2 h-10 px-3 rounded-xl bg-emerald-500/10 text-emerald-500 hover:bg-emerald-500/20 transition-all text-xs font-bold truncate"
            title="Send email"
          >
            <Mail className="w-4 h-4 flex-shrink-0" />
            <span className="truncate">{email}</span>
          </a>
          <button
            onClick={copy}
            title="Copy email"
            className={cnEmailBtn(copied)}
          >
            {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
          </button>
        </div>
      ) : (
        <button
          onClick={reveal}
          className="w-full flex items-center justify-center gap-2 h-10 rounded-xl bg-emerald-500/10 text-emerald-500 hover:bg-emerald-500/20 transition-all active:scale-95 text-xs font-bold"
        >
          <Mail className="w-4 h-4" />
          Reveal email
        </button>
      )}
    </div>
  );
}

function cnEmailBtn(copied: boolean) {
  return [
    "w-10 h-10 flex items-center justify-center rounded-xl transition-all active:scale-90",
    copied ? "bg-green-500 text-white" : "bg-muted text-muted-foreground hover:text-foreground",
  ].join(" ");
}
