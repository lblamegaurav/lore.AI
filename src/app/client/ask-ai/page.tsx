"use client";

import { useEffect, useState } from "react";
import { Navbar } from "@/components/Navbar";
import { LoreCase } from "@/lib/caseStore";
import { fetchSharedCases } from "@/lib/supabase/caseService";

interface ClientConversation {
  id: string;
  title: string;
  case_id: string | null;
  updated_at: string;
}

interface ClientMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
}

const SUGGESTED_QUESTIONS = [
  "Explain my legal situation.",
  "What documents should I prepare?",
  "Explain this legal document in simple language.",
  "What should I ask my lawyer?",
  "What are the possible next steps?",
  "Explain the legal terms in my case.",
];

export default function AskLoreAiPage() {
  const [conversations, setConversations] = useState<ClientConversation[]>([]);
  const [activeConvId, setActiveConvId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ClientMessage[]>([]);

  const [cases, setCases] = useState<LoreCase[]>([]);
  const [selectedCaseId, setSelectedCaseId] = useState<string>("");
  const [selectedDocId, setSelectedDocId] = useState<string>("");

  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadConversations = async (convId?: string | null) => {
    try {
      const qs = convId ? `?conversationId=${encodeURIComponent(convId)}` : "";
      const res = await fetch(`/api/ai/client-chat${qs}`);
      if (!res.ok) return;
      const data = await res.json();
      setConversations(data.conversations ?? []);
      if (convId && data.messages) {
        setMessages(data.messages);
      }
    } catch {
      // Ignore initial load error
    }
  };

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch("/api/ai/client-chat");
        if (!res.ok) return;
        const data = await res.json();
        if (active) {
          setConversations(data.conversations ?? []);
        }
      } catch {
        // Ignore initial load error
      }
    })();
    fetchSharedCases()
      .then((data) => {
        if (active) setCases(data);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const selectedCase = cases.find((c) => c.id === selectedCaseId);

  const handleSelectConversation = async (conv: ClientConversation) => {
    setActiveConvId(conv.id);
    setSelectedCaseId(conv.case_id ?? "");
    setSelectedDocId("");
    setError(null);
    await loadConversations(conv.id);
  };

  const handleNewConversation = () => {
    setActiveConvId(null);
    setMessages([]);
    setError(null);
  };

  const sendMessage = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || loading) return;

    setError(null);
    setLoading(true);
    setInput("");

    setMessages((prev) => [
      ...prev,
      { id: `u-${Date.now()}`, role: "user", content: trimmed },
    ]);

    try {
      const res = await fetch("/api/ai/client-chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          conversationId: activeConvId ?? undefined,
          message: trimmed,
          caseId: selectedCaseId || undefined,
          documentId: selectedDocId || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to get AI response.");

      if (!activeConvId && data.conversationId) {
        setActiveConvId(data.conversationId);
        loadConversations(data.conversationId);
      }

      setMessages((prev) => [
        ...prev,
        { id: `a-${Date.now()}`, role: "assistant", content: data.answer },
      ]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to reach Lore AI.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="h-screen flex flex-col bg-offwhite overflow-hidden">
      <Navbar
        portal="Client Portal"
        backHref="/client/dashboard"
        backLabel="← Back to Dashboard"
      />

      <div className="flex-1 flex overflow-hidden">
        {/* Left Sidebar: Conversations & Case/Document Context */}
        <aside className="w-72 border-r border-border-warm bg-surface-white flex flex-col shrink-0 hidden md:flex">
          <div className="p-4 border-b border-border-warm">
            <button
              type="button"
              onClick={handleNewConversation}
              className="w-full py-2.5 px-4 rounded-lg bg-ink-brown text-offwhite text-xs font-medium hover:bg-accent-brown-hover transition-colors"
            >
              + New Conversation
            </button>
          </div>

          <div className="p-4 border-b border-border-warm space-y-3">
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-ink-muted mb-1">
                Case Context (Optional)
              </label>
              <select
                value={selectedCaseId}
                onChange={(e) => {
                  setSelectedCaseId(e.target.value);
                  setSelectedDocId("");
                }}
                className="w-full rounded-lg border border-border-warm bg-offwhite px-2.5 py-2 text-xs text-ink-black focus:outline-none focus:border-ink-brown"
              >
                <option value="">General Legal Question</option>
                {cases.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title}
                  </option>
                ))}
              </select>
            </div>

            {selectedCase && selectedCase.documents.length > 0 && (
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-ink-muted mb-1">
                  Document Context
                </label>
                <select
                  value={selectedDocId}
                  onChange={(e) => setSelectedDocId(e.target.value)}
                  className="w-full rounded-lg border border-border-warm bg-offwhite px-2.5 py-2 text-xs text-ink-black focus:outline-none focus:border-ink-brown"
                >
                  <option value="">All / None</option>
                  {selectedCase.documents.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.title}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          <div className="flex-1 overflow-y-auto p-3 space-y-1.5">
            <div className="px-2 py-1 text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
              Recent Conversations
            </div>
            {conversations.length === 0 ? (
              <p className="px-2 py-4 text-xs text-ink-muted">
                No saved conversations yet.
              </p>
            ) : (
              conversations.map((conv) => (
                <button
                  key={conv.id}
                  type="button"
                  onClick={() => handleSelectConversation(conv)}
                  className={`w-full text-left px-3 py-2 rounded-lg text-xs truncate transition-colors ${
                    activeConvId === conv.id
                      ? "bg-beige text-ink-brown font-medium border border-border-warm"
                      : "text-ink-black hover:bg-offwhite"
                  }`}
                >
                  {conv.title}
                </button>
              ))
            )}
          </div>
        </aside>

        {/* Main Chat Area */}
        <main className="flex-1 flex flex-col bg-offwhite overflow-hidden">
          <div className="px-8 py-4 border-b border-border-warm bg-surface-white shrink-0">
            <h1 className="text-lg font-semibold text-ink-black">
              Ask Lore AI
            </h1>
            <p className="text-xs text-ink-muted mt-0.5">
              Understand legal terms, prepare for your lawyer, or ask about your
              submitted case and documents.
            </p>
          </div>

          <div className="flex-1 overflow-y-auto p-6 md:p-8">
            <div className="max-w-3xl mx-auto space-y-5">
              {messages.length === 0 && (
                <>
                  <div className="rounded-xl border border-border-warm bg-beige/50 p-4 text-xs text-ink-brown leading-relaxed">
                    <strong>Informational Assistant:</strong> Lore AI helps
                    explain legal concepts in plain language. It is not a
                    lawyer and does not provide formal legal advice—always
                    consult your assigned attorney for case-specific decisions.
                  </div>

                  <div>
                    <div className="text-xs font-semibold uppercase tracking-wider text-ink-muted mb-3">
                      Suggested Questions
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {SUGGESTED_QUESTIONS.map((q) => (
                        <button
                          key={q}
                          type="button"
                          onClick={() => sendMessage(q)}
                          className="text-left rounded-xl border border-border-warm bg-surface-white p-4 text-xs font-medium text-ink-black hover:border-ink-brown hover:bg-beige/40 transition-colors"
                        >
                          {q}
                        </button>
                      ))}
                    </div>
                  </div>
                </>
              )}

              {messages.map((m) => (
                <div
                  key={m.id}
                  className={`rounded-xl p-4 text-sm whitespace-pre-wrap leading-relaxed ${
                    m.role === "user"
                      ? "bg-ink-brown text-offwhite ml-12"
                      : "bg-surface-white border border-border-warm text-ink-black mr-8"
                  }`}
                >
                  {m.content}
                </div>
              ))}

              {loading && (
                <div className="rounded-xl bg-beige/60 border border-border-warm p-4 text-xs text-ink-brown">
                  Lore AI is thinking...
                </div>
              )}

              {error && (
                <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-xs text-red-700">
                  {error}
                </div>
              )}
            </div>
          </div>

          <div className="p-5 border-t border-border-warm bg-surface-white shrink-0">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                sendMessage(input);
              }}
              className="max-w-3xl mx-auto flex items-center gap-3"
            >
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask Lore AI a legal question..."
                className="flex-1 rounded-lg border border-border-warm bg-offwhite px-4 py-3 text-sm text-ink-black placeholder:text-ink-muted focus:outline-none focus:border-ink-brown"
              />
              <button
                type="submit"
                disabled={loading}
                className="px-5 py-3 rounded-lg bg-ink-brown text-offwhite text-sm font-medium hover:bg-accent-brown-hover transition-colors shrink-0 disabled:opacity-60"
              >
                Send
              </button>
            </form>
          </div>
        </main>
      </div>
    </div>
  );
}
