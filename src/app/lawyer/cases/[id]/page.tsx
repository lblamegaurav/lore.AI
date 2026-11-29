"use client";

import { Suspense, use, useEffect, useRef, useState } from "react";
import { Navbar } from "@/components/Navbar";
import { StatusBadge } from "@/components/StatusBadge";
import { LoreCase } from "@/lib/caseStore";
import {
  fetchSharedCases,
  getDocumentSignedUrl,
  saveCaseAppointment,
  sendCaseMessage,
} from "@/lib/supabase/caseService";
import { useLawyerTheme } from "@/lib/useLawyerTheme";

type CommTab = "client" | "ai";
type DocTab = "client" | "lawyer";

interface AiMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
}

export default function LawyerCaseWorkspacePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="h-screen flex items-center justify-center bg-offwhite text-sm text-ink-muted">
          Loading case workspace...
        </div>
      }
    >
      <LawyerCaseWorkspaceContent params={params} />
    </Suspense>
  );
}

function LawyerCaseWorkspaceContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const { theme, toggleTheme } = useLawyerTheme();
  const [currentCase, setCurrentCase] = useState<LoreCase | null>(null);
  const [commTab, setCommTab] = useState<CommTab>("client");
  const [docTab, setDocTab] = useState<DocTab>("client");

  // Document intelligence & upload state
  const [focusedDocName, setFocusedDocName] = useState<string | null>(null);
  const [extractingDocId, setExtractingDocId] = useState<string | null>(null);
  const [uploadingResource, setUploadingResource] = useState(false);
  const [docStatusMsg, setDocStatusMsg] = useState<string | null>(null);
  const chatAttachInputRef = useRef<HTMLInputElement | null>(null);

  // Unified Client Chat state
  const [chatInput, setChatInput] = useState("");
  const [sendingChat, setSendingChat] = useState(false);

  // Private Ask Lore AI state
  const [aiMessages, setAiMessages] = useState<AiMessage[]>([]);
  const [aiInput, setAiInput] = useState("");
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  // Appointment form state
  const [apptDate, setApptDate] = useState("");
  const [apptTime, setApptTime] = useState("");
  const [apptNotes, setApptNotes] = useState("");
  const [apptSaved, setApptSaved] = useState(false);

  // Case Details AI Summary state
  const [summaryText, setSummaryText] = useState<string | null>(null);
  const [summaryLoading, setSummaryLoading] = useState(false);

  const generateCaseSummary = async (caseId: string, regenerate = false) => {
    setSummaryLoading(true);
    try {
      const res = await fetch("/api/ai/overview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ caseId, regenerate }),
      });
      const data = await res.json();
      if (res.ok && data.overview) {
        setSummaryText(data.overview);
      }
    } catch {
      // Keep fallback description if AI summary fails
    } finally {
      setSummaryLoading(false);
    }
  };

  useEffect(() => {
    fetchSharedCases().then((all) => {
      const found = all.find((c) => c.id === id) ?? all[0] ?? null;
      setCurrentCase(found);
      if (found?.appointment) {
        setApptDate(found.appointment.date);
        setApptTime(found.appointment.time);
        setApptNotes(found.appointment.notes);
      }
      if (found?.aiOverview) {
        setSummaryText(found.aiOverview);
      } else if (found?.id) {
        generateCaseSummary(found.id, false);
      }
    });

    fetch(`/api/ai/query?caseId=${encodeURIComponent(id)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.messages) setAiMessages(data.messages);
      })
      .catch(() => {});
  }, [id]);

  if (!currentCase) {
    return (
      <div className="h-screen flex items-center justify-center bg-offwhite text-sm text-ink-muted">
        Case not found.
      </div>
    );
  }

  const handleUploadFile = async (file: File, announceInChat: boolean) => {
    setUploadingResource(true);
    setDocStatusMsg(null);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("caseId", currentCase.id);

      const res = await fetch("/api/ai/lawyer/upload", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Upload failed.");

      if (data.document) {
        setCurrentCase((prev) =>
          prev
            ? { ...prev, documents: [...prev.documents, data.document] }
            : prev
        );
        setDocStatusMsg(`Uploaded "${data.document.title}" to case resources.`);

        if (announceInChat) {
          const msg = await sendCaseMessage(
            currentCase.id,
            "lawyer",
            `Shared document: ${data.document.title}`
          );
          if (msg) {
            setCurrentCase((prev) =>
              prev
                ? { ...prev, directMessages: [...prev.directMessages, msg] }
                : prev
            );
          }
        }
      }
    } catch (err) {
      setDocStatusMsg(
        err instanceof Error ? err.message : "Failed to upload resource."
      );
    } finally {
      setUploadingResource(false);
    }
  };

  const handleExtractDocument = async (docId: string, fileName: string) => {
    setExtractingDocId(docId);
    setDocStatusMsg(null);
    try {
      const res = await fetch("/api/ai/extract-document", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ documentId: docId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Extraction failed.");
      setFocusedDocName(fileName);
      setDocStatusMsg(`Extracted "${fileName}" for Ask Lore AI.`);
      setCurrentCase((prev) =>
        prev
          ? {
              ...prev,
              documents: prev.documents.map((d) =>
                d.id === docId ? { ...d, extractionStatus: "completed" } : d
              ),
            }
          : prev
      );
      setCommTab("ai");
    } catch (err) {
      setDocStatusMsg(
        err instanceof Error ? err.message : "Failed to extract document."
      );
    } finally {
      setExtractingDocId(null);
    }
  };

  const handleSendClientMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = chatInput.trim();
    if (!trimmed || sendingChat) return;

    setSendingChat(true);
    try {
      const msg = await sendCaseMessage(currentCase.id, "lawyer", trimmed);
      if (msg) {
        setCurrentCase((prev) =>
          prev ? { ...prev, directMessages: [...prev.directMessages, msg] } : prev
        );
      }
      setChatInput("");
    } finally {
      setSendingChat(false);
    }
  };

  const handleAskGemini = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = aiInput.trim();
    if (!q || aiLoading) return;

    setAiError(null);
    setAiLoading(true);
    setAiInput("");

    setAiMessages((prev) => [
      ...prev,
      { id: `u-${Date.now()}`, role: "user", content: q },
    ]);

    try {
      const res = await fetch("/api/ai/query", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          caseId: currentCase.id,
          question: q,
          focusedDocumentName: focusedDocName ?? undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "AI Query failed.");

      setAiMessages((prev) => [
        ...prev,
        { id: `a-${Date.now()}`, role: "assistant", content: data.answer },
      ]);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : "AI Query failed.");
    } finally {
      setAiLoading(false);
    }
  };

  const handleSaveAppointment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!apptDate || !apptTime) return;

    const appointment = { date: apptDate, time: apptTime, notes: apptNotes };
    await saveCaseAppointment(currentCase.id, appointment);
    setCurrentCase((prev) => (prev ? { ...prev, appointment } : prev));
    setApptSaved(true);
    setTimeout(() => setApptSaved(false), 3000);
  };

  const clientDocs = currentCase.documents.filter(
    (d) => d.requestedDocType !== "Lawyer Resource"
  );
  const lawyerDocs = currentCase.documents.filter(
    (d) => d.requestedDocType === "Lawyer Resource"
  );
  const displayedDocs = docTab === "client" ? clientDocs : lawyerDocs;

  return (
    <div
      className={`min-h-screen lg:h-screen flex flex-col bg-offwhite text-ink-black lg:overflow-hidden ${
        theme === "dark" ? "lawyer-dark" : ""
      }`}
    >
      <Navbar
        portal="Lawyer Portal"
        backHref="/lawyer/dashboard"
        backLabel="← Back to Cases"
        theme={theme}
        onToggleTheme={toggleTheme}
      />

      {/* Case Context Strip */}
      <div className="border-b border-border-warm bg-surface-white px-6 py-3 flex flex-wrap items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-3">
          <span className="text-xs font-medium uppercase tracking-wider text-ink-muted">
            {currentCase.clientName}
          </span>
          <span className="text-border-warm">|</span>
          <h1 className="text-sm font-semibold text-ink-black">
            {currentCase.title}
          </h1>
          <span className="text-xs px-2.5 py-0.5 rounded-full bg-beige text-ink-brown border border-border-warm">
            {currentCase.category}
          </span>
        </div>
        <StatusBadge status={currentCase.status} />
      </div>

      {/* 3-Column Responsive Workspace */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 overflow-y-auto lg:overflow-hidden">
        {/* LEFT COLUMN: Resources & Documents (Client vs Lawyer Tabs) */}
        <aside className="lg:col-span-3 border-b lg:border-b-0 lg:border-r border-border-warm bg-surface-white flex flex-col overflow-hidden">
          <div className="px-5 py-4 border-b border-border-warm shrink-0 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-ink-black">
                Resources &amp; Documents
              </h2>
              <span className="text-xs px-2 py-0.5 rounded bg-beige text-ink-brown font-medium">
                {currentCase.documents.length}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-1 bg-beige p-1 rounded-lg border border-border-warm">
              <button
                type="button"
                onClick={() => setDocTab("client")}
                className={`py-1.5 rounded-md text-[11px] font-medium transition-colors ${
                  docTab === "client"
                    ? "bg-ink-brown text-offwhite"
                    : "text-ink-brown hover:bg-beige-dark"
                }`}
              >
                Client ({clientDocs.length})
              </button>
              <button
                type="button"
                onClick={() => setDocTab("lawyer")}
                className={`py-1.5 rounded-md text-[11px] font-medium transition-colors ${
                  docTab === "lawyer"
                    ? "bg-ink-brown text-offwhite"
                    : "text-ink-brown hover:bg-beige-dark"
                }`}
              >
                Lawyer ({lawyerDocs.length})
              </button>
            </div>
          </div>

          {docStatusMsg && (
            <div className="mx-4 mt-3 rounded-lg bg-beige px-3 py-2 text-[11px] text-ink-brown">
              {docStatusMsg}
            </div>
          )}

          <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
            {displayedDocs.length === 0 ? (
              <p className="text-xs text-ink-muted text-center py-8">
                {docTab === "client"
                  ? "No client documents uploaded yet."
                  : "No lawyer documents shared yet. Use Attach File in Client Chat."}
              </p>
            ) : (
              displayedDocs.map((doc) => (
                <div
                  key={doc.id}
                  className={`rounded-lg border p-3.5 transition-colors ${
                    focusedDocName === doc.title
                      ? "border-ink-brown bg-beige/60"
                      : "border-border-warm bg-offwhite"
                  }`}
                >
                  <div className="text-sm font-medium text-ink-black truncate">
                    {doc.title}
                  </div>
                  <div className="mt-1 flex items-center justify-between text-xs text-ink-muted">
                    <span>
                      {doc.type} &bull; {doc.size}
                    </span>
                    {doc.extractionStatus && (
                      <span
                        className={`px-1.5 py-0.5 rounded text-[10px] font-medium ${
                          doc.extractionStatus === "completed"
                            ? "bg-emerald-50 text-emerald-700"
                            : doc.extractionStatus === "failed"
                            ? "bg-red-50 text-red-700"
                            : "bg-amber-50 text-amber-700"
                        }`}
                      >
                        {doc.extractionStatus}
                      </span>
                    )}
                  </div>
                  <div className="mt-2.5 flex items-center gap-2">
                    <button
                      type="button"
                      onClick={async () => {
                        if (!doc.storagePath) return;
                        const url = await getDocumentSignedUrl(doc.storagePath);
                        if (url) window.open(url, "_blank", "noopener,noreferrer");
                      }}
                      className="text-[11px] font-medium px-2.5 py-1 rounded border border-border-warm bg-surface-white text-ink-brown hover:bg-beige"
                    >
                      View Document
                    </button>
                    <button
                      type="button"
                      disabled={extractingDocId === doc.id}
                      onClick={() => handleExtractDocument(doc.id, doc.title)}
                      className="text-[11px] font-medium px-2.5 py-1 rounded bg-ink-brown text-offwhite hover:bg-accent-brown-hover disabled:opacity-60"
                    >
                      {extractingDocId === doc.id
                        ? "Extracting..."
                        : "Analyze with AI"}
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="px-5 py-3 border-t border-border-warm text-[11px] text-ink-muted shrink-0">
            Share files with the client using <strong>Attach File</strong> in
            Client Chat.
          </div>
        </aside>

        {/* CENTER COLUMN: Unified Case Communication (Client Chat | Ask Lore AI) */}
        <main className="lg:col-span-6 flex flex-col bg-offwhite overflow-hidden">
          <div className="px-6 py-3 border-b border-border-warm bg-surface-white flex items-center justify-between shrink-0">
            <div>
              <h2 className="text-sm font-semibold text-ink-black">
                Case Communication
              </h2>
              <p className="text-[11px] text-ink-muted">
                {commTab === "client"
                  ? `Direct conversation with ${currentCase.clientName}`
                  : "Private Lore AI assistant (not visible to client)"}
              </p>
            </div>

            <div className="flex items-center gap-1.5 bg-beige p-1 rounded-lg border border-border-warm">
              <button
                type="button"
                onClick={() => setCommTab("client")}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                  commTab === "client"
                    ? "bg-ink-brown text-offwhite"
                    : "text-ink-brown hover:bg-beige-dark"
                }`}
              >
                Client Chat
              </button>
              <button
                type="button"
                onClick={() => setCommTab("ai")}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                  commTab === "ai"
                    ? "bg-ink-brown text-offwhite"
                    : "text-ink-brown hover:bg-beige-dark"
                }`}
              >
                Ask Lore AI
              </button>
            </div>
          </div>

          {commTab === "client" ? (
            <>
              <div className="flex-1 overflow-y-auto p-6 space-y-3">
                {currentCase.directMessages.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-border-warm bg-surface-white p-8 text-center text-xs text-ink-muted">
                    No messages yet. Send a message or attach a file to start
                    communicating with {currentCase.clientName}.
                  </div>
                ) : (
                  <div className="flex flex-col gap-2">
                    {currentCase.directMessages.map((dm) => (
                      <div
                        key={dm.id}
                        className={`w-fit max-w-[75%] px-4 py-2 text-xs leading-relaxed ${
                          dm.sender === "lawyer"
                            ? "ml-auto rounded-2xl rounded-br-sm bg-[#c9a35e] text-[#0b1220] font-medium"
                            : "mr-auto rounded-2xl rounded-bl-sm bg-slate-700 text-slate-100"
                        }`}
                      >
                        <div>{dm.text}</div>
                        <div className="opacity-65 text-[9px] mt-0.5 text-right">
                          {dm.timestamp}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="p-4 border-t border-border-warm bg-surface-white shrink-0">
                <input
                  ref={chatAttachInputRef}
                  type="file"
                  accept=".pdf,.docx,.doc,.jpg,.jpeg,.png"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) handleUploadFile(file, true);
                    e.target.value = "";
                  }}
                  className="hidden"
                />
                <form
                  onSubmit={handleSendClientMessage}
                  className="flex items-center gap-2"
                >
                  <button
                    type="button"
                    disabled={uploadingResource}
                    onClick={() => chatAttachInputRef.current?.click()}
                    title="Attach File"
                    className="px-3 py-2.5 rounded-lg border border-border-warm bg-beige text-ink-brown text-xs font-medium hover:bg-beige-dark disabled:opacity-60 shrink-0"
                  >
                    Attach File
                  </button>
                  <input
                    type="text"
                    value={chatInput}
                    onChange={(e) => setChatInput(e.target.value)}
                    placeholder="Type a message to the client..."
                    className="flex-1 rounded-lg border border-border-warm bg-offwhite px-3.5 py-2.5 text-xs text-ink-black placeholder:text-ink-muted focus:outline-none focus:border-ink-brown"
                  />
                  <button
                    type="submit"
                    disabled={sendingChat || !chatInput.trim()}
                    className="px-4 py-2.5 rounded-lg bg-ink-brown text-offwhite text-xs font-medium hover:bg-accent-brown-hover disabled:opacity-60 shrink-0"
                  >
                    {sendingChat ? "Sending..." : "Send Message"}
                  </button>
                </form>
              </div>
            </>
          ) : (
            <>
              <div className="flex-1 overflow-y-auto p-6 space-y-3">
                {focusedDocName && (
                  <div className="flex items-center justify-between rounded-lg bg-beige px-3 py-2 text-xs text-ink-brown border border-border-warm">
                    <span>Focused Document: {focusedDocName}</span>
                    <button
                      type="button"
                      onClick={() => setFocusedDocName(null)}
                      className="font-semibold"
                    >
                      &times;
                    </button>
                  </div>
                )}

                {aiError && (
                  <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">
                    {aiError}
                  </div>
                )}

                {aiMessages.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-border-warm bg-surface-white p-5 text-xs text-ink-muted space-y-2">
                    <p className="font-medium text-ink-black">
                      Private Lore AI Assistant
                    </p>
                    <p>
                      Ask questions about this case, summarize facts, or analyze
                      uploaded documents. Nothing here is visible to the client.
                    </p>
                  </div>
                ) : (
                  aiMessages.map((m) => (
                    <div
                      key={m.id}
                      className={`rounded-xl p-4 text-xs whitespace-pre-wrap leading-relaxed ${
                        m.role === "user"
                          ? "bg-ink-brown text-offwhite ml-10"
                          : "bg-surface-white border border-border-warm text-ink-black mr-6"
                      }`}
                    >
                      {m.content}
                    </div>
                  ))
                )}
                {aiLoading && (
                  <div className="rounded-xl bg-beige/60 border border-border-warm p-3 text-xs text-ink-brown">
                    Lore AI is analyzing the case...
                  </div>
                )}
              </div>

              <div className="p-4 border-t border-border-warm bg-surface-white shrink-0">
                <form onSubmit={handleAskGemini} className="flex gap-2">
                  <input
                    type="text"
                    value={aiInput}
                    onChange={(e) => setAiInput(e.target.value)}
                    placeholder="Ask Lore AI about this case..."
                    className="flex-1 rounded-lg border border-border-warm bg-offwhite px-3.5 py-2.5 text-xs text-ink-black focus:outline-none focus:border-ink-brown"
                  />
                  <button
                    type="submit"
                    disabled={aiLoading || !aiInput.trim()}
                    className="px-4 py-2.5 rounded-lg bg-ink-brown text-offwhite text-xs font-medium hover:bg-accent-brown-hover disabled:opacity-60"
                  >
                    Ask Lore AI
                  </button>
                </form>
              </div>
            </>
          )}
        </main>

        {/* RIGHT COLUMN: Case Context & Appointments */}
        <aside className="lg:col-span-3 border-t lg:border-t-0 lg:border-l border-border-warm bg-surface-white p-5 overflow-y-auto space-y-6">
          {/* AI-Generated Case Details Summary */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-ink-black">
                Case Details
              </h2>
              <button
                type="button"
                disabled={summaryLoading}
                onClick={() => generateCaseSummary(currentCase.id, true)}
                className="text-[11px] font-medium px-2.5 py-1 rounded border border-border-warm bg-beige text-ink-brown hover:bg-beige-dark disabled:opacity-60"
              >
                {summaryLoading ? "Summarizing..." : "Regenerate"}
              </button>
            </div>
            <div className="rounded-xl border border-border-warm bg-offwhite p-4 text-xs max-h-80 overflow-y-auto">
              {summaryLoading && !summaryText ? (
                <p className="text-ink-muted">
                  Generating AI case summary from client intake...
                </p>
              ) : summaryText ? (
                <div className="text-ink-black whitespace-pre-wrap leading-relaxed">
                  {summaryText}
                </div>
              ) : (
                <p className="text-ink-black leading-relaxed">
                  {currentCase.description}
                </p>
              )}
            </div>
          </div>

          {/* Schedule Appointment */}
          <div className="space-y-3 pt-4 border-t border-border-warm">
            <h2 className="text-sm font-semibold text-ink-black">
              Schedule Appointment
            </h2>
            {currentCase.appointment && (
              <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900">
                <div className="font-semibold">Upcoming Appointment</div>
                <div>
                  {currentCase.appointment.date} at{" "}
                  {currentCase.appointment.time}
                </div>
              </div>
            )}
            <form onSubmit={handleSaveAppointment} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-ink-muted mb-1">
                  Date
                </label>
                <input
                  type="date"
                  value={apptDate}
                  onChange={(e) => setApptDate(e.target.value)}
                  required
                  className="w-full rounded-lg border border-border-warm bg-offwhite px-3 py-2 text-xs text-ink-black focus:outline-none focus:border-ink-brown"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-ink-muted mb-1">
                  Time
                </label>
                <input
                  type="time"
                  value={apptTime}
                  onChange={(e) => setApptTime(e.target.value)}
                  required
                  className="w-full rounded-lg border border-border-warm bg-offwhite px-3 py-2 text-xs text-ink-black focus:outline-none focus:border-ink-brown"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-ink-muted mb-1">
                  Notes
                </label>
                <textarea
                  rows={2}
                  value={apptNotes}
                  onChange={(e) => setApptNotes(e.target.value)}
                  placeholder="Consultation agenda or meeting link..."
                  className="w-full rounded-lg border border-border-warm bg-offwhite px-3 py-2 text-xs text-ink-black focus:outline-none focus:border-ink-brown"
                />
              </div>
              <button
                type="submit"
                className="w-full py-2.5 rounded-lg bg-ink-brown text-offwhite text-xs font-medium hover:bg-accent-brown-hover transition-colors"
              >
                Schedule Appointment
              </button>
              {apptSaved && (
                <p className="text-xs text-emerald-700 font-medium text-center">
                  Appointment saved.
                </p>
              )}
            </form>
          </div>
        </aside>
      </div>
    </div>
  );
}
