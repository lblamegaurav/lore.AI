import Link from "next/link";
import { Navbar } from "@/components/Navbar";

export default function HomePage() {
  return (
    <div className="min-h-screen flex flex-col bg-offwhite text-ink-black">
      <Navbar />

      <main className="flex-1 flex items-center justify-center px-8 py-16">
        <div className="w-full max-w-4xl mx-auto text-center">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-beige border border-border-warm text-[11px] font-medium uppercase tracking-widest text-ink-muted mb-6">
            Legal Intelligence Platform
          </div>

          <h1 className="text-5xl font-serif font-semibold tracking-tight text-ink-brown mb-5">
            Lore AI
          </h1>

          <p className="text-base text-ink-muted max-w-xl mx-auto mb-12 leading-relaxed">
            A unified legal intelligence platform connecting clients and lawyers
            through structured case intake, document management and an
            intelligent legal workspace.
          </p>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-3xl mx-auto text-left">
            {/* CLIENT PORTAL */}
            <div className="rounded-xl border border-ink-brown/40 bg-surface-white p-8 shadow-sm flex flex-col justify-between">
              <div>
                <div className="w-10 h-10 rounded-lg bg-beige border border-border-warm flex items-center justify-center text-ink-black font-semibold text-xs mb-6">
                  CL
                </div>
                <span className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                  Client Portal
                </span>
                <h2 className="text-xl font-semibold text-ink-black mt-1 mb-2">
                  For Clients
                </h2>
                <p className="text-sm text-ink-muted leading-relaxed">
                  Submit a legal case, answer guided questions and manage your
                  cases.
                </p>
              </div>
              <Link
                href="/login?portal=client"
                className="mt-8 w-full py-3 px-4 rounded-lg bg-white text-[#0b1220] text-sm font-medium hover:bg-gray-100 transition-colors text-center"
              >
                Client Login / Signup &rarr;
              </Link>
            </div>

            {/* LAWYER PORTAL */}
            <div className="rounded-xl border border-ink-brown/40 bg-surface-white p-8 shadow-sm flex flex-col justify-between">
              <div>
                <div className="w-10 h-10 rounded-lg bg-beige border border-border-warm flex items-center justify-center text-ink-black font-semibold text-xs mb-6">
                  LW
                </div>
                <span className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                  Lawyer Portal
                </span>
                <h2 className="text-xl font-semibold text-ink-black mt-1 mb-2">
                  For Lawyers
                </h2>
                <p className="text-sm text-ink-muted leading-relaxed">
                  Review assigned cases, access documents and manage client
                  matters.
                </p>
              </div>
              <Link
                href="/login?portal=lawyer"
                className="mt-8 w-full py-3 px-4 rounded-lg bg-ink-brown text-[#0b1220] text-sm font-medium hover:bg-accent-brown-hover transition-colors text-center"
              >
                Lawyer Login / Signup &rarr;
              </Link>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
