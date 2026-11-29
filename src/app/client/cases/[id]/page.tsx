"use client";

import { Suspense, use, useEffect, useRef, useState } from "react";
import { Navbar } from "@/components/Navbar";
import { StatusBadge } from "@/components/StatusBadge";
import { LoreCase } from "@/lib/caseStore";
import {
  fetchSharedCases,
  getDocumentSignedUrl,
  sendCaseMessage,
} from "@/lib/supabase/caseService";

export default function ClientCaseWorkspacePage({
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
      <ClientCaseWorkspaceContent params={params} />
    </Suspense>
  );
}

function ClientCaseWorkspaceContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const [currentCase, setCurrentCase] = useState<LoreCase | null>(null);
  const [dmInput, setDmInput] = useState("");
  const [sending, setSending] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadStatus, setUploadStatus] = useState<string | null>(null);
  const resourceInputRef = useRef<HTMLInputElement | null>(null);
  const chatAttachInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    fetchSharedCases().then((all) => {
      const found = all.find((c) => c.id === id) ?? null;
      setCurrentCase(found);
    });
  }, [id]);

  if (!currentCase) {
    return (
      <div className="h-screen flex flex-col bg-offwhite">
        <Navbar
          portal="Client Portal"
          backHref="/client/dashboard"
          backLabel="← Back to Cases"
        />
        <div className="flex-1 flex items-center justify-center text-sm text-ink-muted">
          Case not found.
        </div>
      </div>
    );
  }

  const handleSendDm = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = dmInput.trim();
    if (!trimmed || sending) return;
    setSending(true);
    try {
      const msg = await sendCaseMessage(currentCase.id, "client", trimmed);
      if (msg) {
        setCurrentCase((prev) =>
          prev
            ? { ...prev, directMessages: [...prev.directMessages, msg] }
            : prev
        );
      }
      setDmInput("");
    } finally {
      setSending(false);
    }
  };

  const handleUploadDoc = async (file: File, announceInChat: boolean) => {
    setUploading(true);
    setUploadStatus(null);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("caseId", currentCase.id);
      const res = await fetch("/api/ai/intake/upload", {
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
        setUploadStatus(`Uploaded "${data.document.title}".`);

        if (announceInChat) {
          const msg = await sendCaseMessage(
            currentCase.id,
            "client",
            `Attached document: ${data.document.title}`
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
      setUploadStatus(
        err instanceof Error ? err.message : "Failed to upload document."
      );
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="min-h-screen lg:h-screen flex flex-col bg-offwhite lg:overflow-hidden">
      <Navbar
        portal="Client Portal"
        backHref="/client/dashboard"
        backLabel="← Back to Cases"
      />

      {/* Case Header Strip */}
      <div className="border-b border-border-warm bg-surface-white px-6 py-3 flex flex-wrap items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-3">
          <span className="text-xs font-medium uppercase tracking-wider px-2.5 py-0.5 rounded-md bg-beige text-ink-brown border border-border-warm">
            {currentCase.category}
          </span>
          <h1 className="text-sm font-semibold text-ink-black">
            {currentCase.title}
          </h1>
        </div>
        <StatusBadge
          status={currentCase.status === "completed" ? "completed" : "ongoing"}
          label={currentCase.status === "completed" ? "Completed" : "Ongoing"}
        />
      </div>

      {/* 3-Column Responsive Workspace */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 overflow-y-auto lg:overflow-hidden">
        {/* LEFT COLUMN: Appointments and Case Activity */}
        <aside className="lg:col-span-3 border-b lg:border-b-0 lg:border-r border-border-warm bg-surface-white p-5 overflow-y-auto space-y-6">
          <div>
            <h2 className="text-sm font-semibold text-ink-black mb-3">
              Appointments
            </h2>
            {currentCase.appointment ? (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-xs text-emerald-900 space-y-1">
                <div className="font-semibold">Scheduled Appointment</div>
                <div>
                  {currentCase.appointment.date} at{" "}
                  {currentCase.appointment.time}
                </div>
                {currentCase.appointment.notes && (
                  <div className="opacity-80 pt-1">
                    {currentCase.appointment.notes}
                  </div>
                )}
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-border-warm bg-offwhite p-4 text-xs text-ink-muted text-center">
                No appointments scheduled yet.
              </div>
            )}
          </div>

          <div className="pt-4 border-t border-border-warm space-y-3">
            <h2 className="text-sm font-semibold text-ink-black">
              Case Activity
            </h2>
            <div className="space-y-2.5 text-xs">
              <div className="rounded-lg border border-border-warm bg-offwhite p-3">
                <div className="font-medium text-ink-black">Case Created</div>
                <div className="text-ink-muted mt-0.5">
                  {currentCase.createdAt}
                </div>
              </div>
              {currentCase.documents.length > 0 && (
                <div className="rounded-lg border border-border-warm bg-offwhite p-3">
                  <div className="font-medium text-ink-black">
                    Documents Uploaded
                  </div>
                  <div className="text-ink-muted mt-0.5">
                    {currentCase.documents.length} file(s) attached
                  </div>
                </div>
              )}
              {currentCase.appointment && (
                <div className="rounded-lg border border-border-warm bg-offwhite p-3">
                  <div className="font-medium text-ink-black">
                    Appointment Scheduled
                  </div>
                  <div className="text-ink-muted mt-0.5">
                    {currentCase.appointment.date}
                  </div>
                </div>
              )}
            </div>
          </div>
        </aside>

        {/* CENTER COLUMN: One Continuous Case Chat (Intake + Client-Lawyer) */}
        <main className="lg:col-span-6 flex flex-col bg-offwhite overflow-hidden">
          <div className="px-6 py-3.5 border-b border-border-warm bg-surface-white shrink-0">
            <h2 className="text-sm font-semibold text-ink-black">
              Case Conversation
            </h2>
            <p className="text-[11px] text-ink-muted">
              Your intake history and direct messages with your assigned lawyer
            </p>
          </div>

          <div className="flex-1 overflow-y-auto p-6 space-y-4">
            {/* Preserved Historical Intake Conversation */}
            <div className="rounded-xl border border-border-warm bg-surface-white p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-ink-brown">
                  Initial Case Intake
                </span>
                <span className="text-[11px] text-ink-muted">
                  {currentCase.createdAt}
                </span>
              </div>
              <div className="w-fit max-w-[85%] ml-auto rounded-2xl rounded-br-sm bg-[#c9a35e] text-[#0b1220] font-medium px-4 py-2 text-xs leading-relaxed">
                {currentCase.description}
              </div>

              {currentCase.answers.map((qa, i) => (
                <div key={i} className="space-y-1.5 flex flex-col">
                  <div className="w-fit max-w-[85%] rounded-2xl rounded-bl-sm bg-beige/70 border border-border-warm px-3.5 py-2 text-xs text-ink-black">
                    <span className="font-semibold text-ink-brown">
                      Intake Question:
                    </span>{" "}
                    {qa.question}
                  </div>
                  <div className="w-fit max-w-[85%] ml-auto rounded-2xl rounded-br-sm bg-[#c9a35e] text-[#0b1220] font-medium px-4 py-2 text-xs">
                    {qa.answer}
                  </div>
                </div>
              ))}
            </div>

            {/* Subsequent Client-Lawyer Messages (WhatsApp-style bubbles) */}
            <div className="flex flex-col gap-2">
              {currentCase.directMessages.map((dm) => (
                <div
                  key={dm.id}
                  className={`w-fit max-w-[75%] px-4 py-2 text-xs leading-relaxed ${
                    dm.sender === "client"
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
          </div>

          <div className="p-4 border-t border-border-warm bg-surface-white shrink-0">
            <input
              ref={chatAttachInputRef}
              type="file"
              accept=".pdf,.docx,.doc,.jpg,.jpeg,.png"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handleUploadDoc(file, true);
                e.target.value = "";
              }}
              className="hidden"
            />
            <form onSubmit={handleSendDm} className="flex items-center gap-2">
              <button
                type="button"
                disabled={uploading}
                onClick={() => chatAttachInputRef.current?.click()}
                className="px-3 py-2.5 rounded-lg border border-border-warm bg-beige text-ink-brown text-xs font-medium hover:bg-beige-dark disabled:opacity-60 shrink-0"
              >
                Attach File
              </button>
              <input
                type="text"
                value={dmInput}
                onChange={(e) => setDmInput(e.target.value)}
                placeholder="Type a message to your lawyer..."
                className="flex-1 rounded-lg border border-border-warm bg-offwhite px-3.5 py-2.5 text-xs text-ink-black focus:outline-none focus:border-ink-brown"
              />
              <button
                type="submit"
                disabled={sending || !dmInput.trim()}
                className="px-4 py-2.5 rounded-lg bg-ink-brown text-offwhite text-xs font-medium hover:bg-accent-brown-hover disabled:opacity-60 shrink-0"
              >
                {sending ? "Sending..." : "Send Message"}
              </button>
            </form>
          </div>
        </main>

        {/* RIGHT COLUMN: Resources and Documents */}
        <aside className="lg:col-span-3 border-t lg:border-t-0 lg:border-l border-border-warm bg-surface-white flex flex-col p-5 overflow-hidden">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-ink-black">
              Resources &amp; Documents
            </h2>
            <span className="text-xs px-2 py-0.5 rounded bg-beige text-ink-brown font-medium">
              {currentCase.documents.length}
            </span>
          </div>

          {uploadStatus && (
            <div className="mb-3 rounded-lg bg-beige px-3 py-2 text-[11px] text-ink-brown">
              {uploadStatus}
            </div>
          )}

          <div className="flex-1 overflow-y-auto space-y-2.5">
            {currentCase.documents.length === 0 ? (
              <p className="text-xs text-ink-muted text-center py-8">
                No documents uploaded yet.
              </p>
            ) : (
              currentCase.documents.map((doc) => (
                <button
                  key={doc.id}
                  type="button"
                  onClick={async () => {
                    if (!doc.storagePath) return;
                    const url = await getDocumentSignedUrl(doc.storagePath);
                    if (url) window.open(url, "_blank", "noopener,noreferrer");
                  }}
                  className="w-full text-left rounded-lg border border-border-warm bg-offwhite p-3 hover:border-ink-brown transition-colors"
                >
                  <div className="text-xs font-medium text-ink-black truncate">
                    {doc.title}
                  </div>
                  <div className="mt-1 flex justify-between text-[11px] text-ink-muted">
                    <span>{doc.type}</span>
                    <span>{doc.size}</span>
                  </div>
                </button>
              ))
            )}
          </div>

          <div className="pt-4 border-t border-border-warm">
            <input
              ref={resourceInputRef}
              type="file"
              accept=".pdf,.docx,.doc,.jpg,.jpeg,.png"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handleUploadDoc(file, false);
                e.target.value = "";
              }}
              className="hidden"
            />
            <button
              type="button"
              disabled={uploading}
              onClick={() => resourceInputRef.current?.click()}
              className="w-full py-2.5 px-4 rounded-lg bg-ink-brown text-offwhite text-xs font-medium hover:bg-accent-brown-hover disabled:opacity-60"
            >
              {uploading ? "Uploading..." : "+ Upload Document"}
            </button>
          </div>
        </aside>
      </div>
    </div>
  );
}
