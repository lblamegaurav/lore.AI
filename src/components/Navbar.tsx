"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";

interface NavbarProps {
  portal?: "Client Portal" | "Lawyer Portal";
  backHref?: string;
  backLabel?: string;
  theme?: "light" | "dark";
  onToggleTheme?: () => void;
}

export function Navbar({
  portal,
  backHref = "/",
  backLabel = "Switch Role",
  theme = "light",
  onToggleTheme,
}: NavbarProps) {
  const router = useRouter();
  const [userEmail, setUserEmail] = useState<string | null>(null);

  useEffect(() => {
    if (!isSupabaseConfigured()) return;
    const supabase = createClient();
    supabase.auth.getUser().then(({ data }) => {
      setUserEmail(data.user?.email ?? null);
    });
  }, []);

  const handleLogout = async () => {
    if (!isSupabaseConfigured()) return;
    const targetPortal = portal === "Lawyer Portal" ? "lawyer" : "client";
    const supabase = createClient();
    await supabase.auth.signOut();
    setUserEmail(null);
    router.push(`/login?portal=${targetPortal}`);
    router.refresh();
  };

  return (
    <header className="h-16 border-b border-border-warm bg-surface-white px-6 flex items-center justify-between shrink-0">
      <div className="flex items-center gap-4">
        <Link href="/" className="flex items-center gap-2.5 group">
          <div className="w-8 h-8 rounded-md bg-ink-brown text-offwhite flex items-center justify-center font-serif font-bold text-lg tracking-tight group-hover:bg-accent-brown-hover transition-colors">
            L
          </div>
          <span className="text-lg font-semibold tracking-tight text-ink-black">
            Lore AI
          </span>
        </Link>
        {portal && (
          <>
            <span className="text-border-warm">/</span>
            <span className="text-xs font-medium uppercase tracking-wider px-2.5 py-1 rounded-full bg-beige text-ink-brown border border-border-warm">
              {portal}
            </span>
          </>
        )}
      </div>

      <div className="flex items-center gap-3">
        {onToggleTheme && (
          <button
            type="button"
            onClick={onToggleTheme}
            title={theme === "dark" ? "Switch to Light Mode" : "Switch to Dark Mode"}
            className="text-xs font-medium px-2.5 py-1.5 rounded-md border border-border-warm hover:bg-beige transition-colors"
          >
            {theme === "dark" ? "☀ Light" : "🌙 Dark"}
          </button>
        )}
        {userEmail ? (
          <>
            <span className="text-xs text-ink-muted hidden sm:inline">
              {userEmail}
            </span>
            <button
              type="button"
              onClick={handleLogout}
              className="text-xs font-medium text-ink-brown hover:text-ink-black px-3 py-1.5 rounded-md border border-border-warm hover:bg-beige transition-colors"
            >
              Logout
            </button>
          </>
        ) : (
          <Link
            href="/login"
            className="text-xs font-medium text-ink-brown hover:text-ink-black px-3 py-1.5 rounded-md border border-border-warm hover:bg-beige transition-colors"
          >
            Sign In
          </Link>
        )}

        {portal && (
          <Link
            href={backHref}
            className="text-sm font-medium text-ink-muted hover:text-ink-black transition-colors px-3 py-1.5 rounded-md hover:bg-beige"
          >
            {backLabel}
          </Link>
        )}
      </div>
    </header>
  );
}
