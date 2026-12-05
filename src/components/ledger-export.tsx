"use client";

import { useRef, useState } from "react";
import { Check, ClipboardCopy, FileText, Loader2 } from "lucide-react";

type Engine = "all" | "v5" | "legacy";
type State = "idle" | "loading" | "copied" | "manual" | "error";

const LABEL: Record<Engine, string> = { all: "all results", v5: "new engine (v5)", legacy: "legacy (v4)" };

/**
 * One tap to put the Ledger on the clipboard as a short piece of text (see `/api/ledger/export`).
 * Some phone browsers refuse clipboard access once a request has been awaited, so when copying is blocked the text
 * is shown in a box, already selected, for a long-press → Copy. Nothing here is private: it is the shared ledger.
 */
export function LedgerExport({ engine }: { engine: Engine }) {
  const [state, setState] = useState<State>("idle");
  const [text, setText] = useState("");
  const [count, setCount] = useState(0);
  const box = useRef<HTMLTextAreaElement>(null);
  const url = `/api/ledger/export?engine=${engine}`;

  async function copy() {
    setState("loading");
    try {
      const res = await fetch(url, { cache: "no-store" });
      if (!res.ok) throw new Error(String(res.status));
      const body = await res.text();
      setText(body);
      // data rows = every line that is neither a "#" note nor the column header
      setCount(Math.max(0, body.split("\n").filter((l) => l && !l.startsWith("#")).length - 1));
      try {
        await navigator.clipboard.writeText(body);
        setState("copied");
      } catch {
        setState("manual");
        // wait for the box to render, then select everything in it
        setTimeout(() => box.current?.select(), 50);
      }
    } catch {
      setState("error");
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button
        onClick={() => void copy()}
        disabled={state === "loading"}
        className="clip-tag flex items-center gap-1.5 border border-[#39d5ff]/35 bg-[#39d5ff]/10 px-3 py-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#39d5ff] transition hover:brightness-125 disabled:opacity-60"
      >
        {state === "loading" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : state === "copied" ? <Check className="h-3.5 w-3.5" /> : <ClipboardCopy className="h-3.5 w-3.5" />}
        copy this ledger as text
      </button>
      <a
        href={url}
        target="_blank"
        rel="noreferrer"
        className="flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#5f7089] transition hover:text-[#d7e3f0]"
      >
        <FileText className="h-3.5 w-3.5" /> open as text
      </a>
      <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#5f7089]">{LABEL[engine]} · record vs what the prices needed, then one row per graded pick</span>
      {state === "copied" && <span className="font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#37ff8b]">copied — {count} graded picks. paste it into the chat</span>}
      {state === "error" && <span className="font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#ff4757]">could not load the ledger — try again, or use “open as text”</span>}
      {state === "manual" && (
        <div className="w-full">
          <p className="mb-1 font-mono text-[10px] uppercase tracking-[0.1em] text-[#ffb020]">
            your browser blocked copying — {count} graded picks below, already selected: tap in the box, choose Select all, then Copy
          </p>
          <textarea
            ref={box}
            readOnly
            value={text}
            onFocus={(e) => e.currentTarget.select()}
            className="h-40 w-full resize-y border border-white/12 bg-black/40 p-2 font-mono text-[10px] leading-snug text-[#d7e3f0]"
          />
        </div>
      )}
    </div>
  );
}
