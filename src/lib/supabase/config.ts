export interface SupabaseConfig {
  url: string;
  key: string;
}

/**
 * Reads public Supabase credentials using static property lookups so Next.js
 * can inline `NEXT_PUBLIC_*` values into client bundles at build time.
 */
export function getSupabaseConfig(): SupabaseConfig | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key = (
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY
  )?.trim();

  if (!url || !key) {
    return null;
  }

  return { url, key };
}
