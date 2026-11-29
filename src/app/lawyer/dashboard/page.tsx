"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Navbar } from "@/components/Navbar";
import { LoreCase } from "@/lib/caseStore";
import { fetchSharedCases } from "@/lib/supabase/caseService";
import { useLawyerTheme } from "@/lib/useLawyerTheme";

export default function LawyerDashboardPage() {
  const [cases, setCases] = useState<LoreCase[]>([]);
  const { theme, toggleTheme } = useLawyerTheme();

  useEffect(() => {
    fetchSharedCases().then(setCases);
  }, []);

  const newCount = cases.filter((c) => c.status === "new").length;
  const ongoingCount = cases.filter((c) => c.status === "ongoing").length;
  const completedCount = cases.filter((c) => c.status === "completed").length;

  return (
    <div
      className={`min-h-screen flex flex-col bg-offwhite text-ink-black ${
        theme === "dark" ? "lawyer-dark" : ""
      }`}
    >
      <Navbar
        portal="Lawyer Portal"
        theme={theme}
        onToggleTheme={toggleTheme}
      />

      <main className="flex-1 px-6 md:px-8 py-8">
        <div className="max-w-5xl mx-auto space-y-8">
          {/* Compact Heading */}
          <div>
            <h1 className="text-2xl font-semibold text-ink-black">
              Lawyer Dashboard
            </h1>
            <p className="text-xs text-ink-muted mt-1">
              Overview of your assigned legal matters.
            </p>
          </div>

          {/* Three Compact Statistic Cards in One Horizontal Row */}
          <div className="grid grid-cols-3 gap-4">
            <div className="rounded-xl border border-border-warm bg-surface-white p-4 shadow-sm">
              <div className="text-xs font-medium text-ink-muted">
                New Cases
              </div>
              <div className="text-2xl font-semibold text-ink-black mt-1">
                {newCount}
              </div>
            </div>
            <div className="rounded-xl border border-border-warm bg-surface-white p-4 shadow-sm">
              <div className="text-xs font-medium text-ink-muted">
                Ongoing Cases
              </div>
              <div className="text-2xl font-semibold text-ink-black mt-1">
                {ongoingCount}
              </div>
            </div>
            <div className="rounded-xl border border-border-warm bg-surface-white p-4 shadow-sm">
              <div className="text-xs font-medium text-ink-muted">
                Completed Cases
              </div>
              <div className="text-2xl font-semibold text-ink-black mt-1">
                {completedCount}
              </div>
            </div>
          </div>

          {/* Newly Arrived Cases */}
          <section>
            <h2 className="text-base font-semibold text-ink-black mb-4">
              Newly Arrived Cases
            </h2>

            {cases.length === 0 ? (
              <div className="rounded-xl border border-dashed border-border-warm bg-surface-white p-8 text-center text-sm text-ink-muted">
                No cases assigned yet.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {cases.map((c) => {
                  const isNew = c.status === "new";
                  return (
                    <Link
                      key={c.id}
                      href={`/lawyer/cases/${c.id}`}
                      className="group rounded-xl border border-border-warm bg-surface-white p-5 shadow-sm hover:border-ink-brown hover:shadow-md transition-all flex flex-col justify-between"
                    >
                      <div>
                        <span className="inline-block text-[11px] font-semibold uppercase tracking-wider px-2.5 py-0.5 rounded-md bg-beige text-ink-brown border border-border-warm mb-3">
                          {c.category}
                        </span>
                        <h3 className="text-base font-semibold text-ink-black group-hover:text-ink-brown transition-colors line-clamp-2">
                          {c.title}
                        </h3>
                      </div>

                      <div className="mt-5 pt-3 border-t border-border-warm flex items-center justify-between text-xs">
                        <span className="text-ink-muted">{c.createdAt}</span>
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[11px] font-medium border ${
                            isNew
                              ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                              : "bg-beige text-ink-muted border-border-warm"
                          }`}
                        >
                          {isNew ? "New" : "Old"}
                        </span>
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}
