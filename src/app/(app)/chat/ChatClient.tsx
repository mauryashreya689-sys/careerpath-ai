"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Send, Sparkles, Bot, User } from "lucide-react";
import { Card, Button } from "@/components/ui";
import type { RecommendationPayload } from "@/lib/ai/engine";

interface Msg { role: string; content: string }

function rich(text: string): ReactNode[] {
  return text.split("\n").map((line, i) => {
    const parts: ReactNode[] = [];
    const boldSplit = line.split(/\*\*(.+?)\*\*/g);
    boldSplit.forEach((seg, j) => {
      if (j % 2 === 1) { parts.push(<b key={j}>{seg}</b>); return; }
      const urlSplit = seg.split(/(https?:\/\/[^\s)]+)/g);
      urlSplit.forEach((s, k) => {
        if (/^https?:\/\//.test(s)) parts.push(<a key={`${j}-${k}`} href={s} target="_blank" rel="noreferrer">{s}</a>);
        else parts.push(s);
      });
    });
    return <div key={i} className={line.startsWith("• ") ? "pl-3" : ""}>{parts.length ? parts : "\u00A0"}</div>;
  });
}

export function ChatClient({ userName }: { userName: string }) {
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [typing, setTyping] = useState(false);
  const [suggestions, setSuggestions] = useState<string[]>(["What are my top 5 careers?", "What skills am I missing?", "Give me a learning roadmap", "How does this system work?"]);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetch("/api/chat").then((r) => r.json()).then((d) => {
      if (d.messages?.length) setMessages(d.messages);
      else setMessages([{ role: "assistant", content: `Hi ${userName.split(" ")[0]}! 👋 I'm your AI career coach — grounded in your profile, recommendations and the career knowledge base. Ask me anything about your matches, skill gaps, roadmaps, salaries or comparisons.` }]);
    }).catch(() => {});
  }, [userName]);

  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages, typing]);

  const send = async (text: string) => {
    const msg = text.trim();
    if (!msg || typing) return;
    setInput("");
    setMessages((m) => [...m, { role: "user", content: msg }]);
    setTyping(true);
    try {
      let payload: RecommendationPayload | null = null;
      try { const raw = sessionStorage.getItem("guest_payload"); if (raw) payload = JSON.parse(raw); } catch { /* ignore */ }
      const res = await fetch("/api/chat", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ message: msg, payload }) });
      const data = await res.json();
      if (res.ok) {
        setMessages((m) => [...m, { role: "assistant", content: data.reply }]);
        if (data.suggestions?.length) setSuggestions(data.suggestions);
      } else {
        setMessages((m) => [...m, { role: "assistant", content: data.error ?? "Something went wrong — try again." }]);
      }
    } catch {
      setMessages((m) => [...m, { role: "assistant", content: "Network error — please try again." }]);
    }
    setTyping(false);
  };

  return (
    <div className="mx-auto flex h-[calc(100vh-8rem)] max-w-3xl flex-col fade-up">
      <div className="mb-4 flex items-center gap-3">
        <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-600 to-violet-600 shadow-md shadow-indigo-600/30">
          <Bot className="h-5 w-5 text-white" />
        </span>
        <div>
          <h1 className="text-lg font-extrabold tracking-tight text-slate-900">AI Career Coach</h1>
          <p className="text-[12px] text-slate-400">NLP intent classification · answers cite your computed evidence · works fully offline</p>
        </div>
      </div>

      <Card className="flex min-h-0 flex-1 flex-col">
        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto scroll-slim p-5">
          {messages.map((m, i) => (
            <div key={i} className={`flex gap-2.5 ${m.role === "user" ? "justify-end" : ""}`}>
              {m.role !== "user" && (
                <span className="mt-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600"><Sparkles className="h-3.5 w-3.5" /></span>
              )}
              <div className={`chat-md max-w-[85%] rounded-2xl px-4 py-3 text-[13px] leading-relaxed ${m.role === "user" ? "bg-indigo-600 text-white [&_b]:text-white [&_a]:text-indigo-100" : "bg-slate-50 text-slate-600"}`}>
                {rich(m.content)}
              </div>
              {m.role === "user" && (
                <span className="mt-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-500"><User className="h-3.5 w-3.5" /></span>
              )}
            </div>
          ))}
          {typing && (
            <div className="flex gap-2.5">
              <span className="mt-1 flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600"><Sparkles className="h-3.5 w-3.5" /></span>
              <div className="flex items-center gap-1 rounded-2xl bg-slate-50 px-4 py-3.5">
                <span className="typing-dot h-1.5 w-1.5 rounded-full bg-slate-400" />
                <span className="typing-dot h-1.5 w-1.5 rounded-full bg-slate-400" />
                <span className="typing-dot h-1.5 w-1.5 rounded-full bg-slate-400" />
              </div>
            </div>
          )}
          <div ref={bottomRef} />
        </div>

        <div className="border-t border-slate-100 p-4">
          <div className="mb-3 flex flex-wrap gap-1.5">
            {suggestions.slice(0, 4).map((s) => (
              <button key={s} onClick={() => send(s)} disabled={typing}
                className="cursor-pointer rounded-full bg-indigo-50 px-3 py-1.5 text-[11px] font-semibold text-indigo-600 transition hover:bg-indigo-100 disabled:opacity-50">
                {s}
              </button>
            ))}
          </div>
          <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); send(input); }}>
            <input value={input} onChange={(e) => setInput(e.target.value)} maxLength={800}
              placeholder="Ask about your matches, gaps, roadmap, salaries…"
              className="flex-1 rounded-xl border border-slate-200 px-4 py-2.5 text-sm outline-none transition focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100" />
            <Button type="submit" disabled={!input.trim() || typing}><Send className="h-4 w-4" /></Button>
          </form>
        </div>
      </Card>
    </div>
  );
}
