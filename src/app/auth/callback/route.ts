import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { getSupabaseConfig } from "@/lib/supabase/config";

function sanitizeRedirectPath(nextPath: string | null): string | null {
  if (!nextPath || !nextPath.startsWith("/") || nextPath.startsWith("//")) {
    return null;
  }
  return nextPath;
}

function buildOrigin(request: NextRequest): string {
  const forwardedHost = request.headers.get("x-forwarded-host");
  const isLocal = process.env.NODE_ENV === "development";
  if (!isLocal && forwardedHost) {
    return `https://${forwardedHost}`;
  }
  return new URL(request.url).origin;
}

export async function GET(request: NextRequest) {
  const requestUrl = new URL(request.url);
  const origin = buildOrigin(request);
  const portal =
    requestUrl.searchParams.get("portal") === "lawyer" ? "lawyer" : "client";

  if (!getSupabaseConfig()) {
    return NextResponse.redirect(
      `${origin}/login?portal=${portal}&error=${encodeURIComponent(
        "Supabase environment variables are not configured."
      )}`
    );
  }

  const errorParam =
    requestUrl.searchParams.get("error_description") ||
    requestUrl.searchParams.get("error");
  if (errorParam) {
    return NextResponse.redirect(
      `${origin}/login?portal=${portal}&error=${encodeURIComponent(errorParam)}`
    );
  }

  const code = requestUrl.searchParams.get("code");
  const tokenHash = requestUrl.searchParams.get("token_hash");
  const type = requestUrl.searchParams.get("type") as EmailOtpType | null;
  const safeNext = sanitizeRedirectPath(requestUrl.searchParams.get("next"));

  if (!code && !(tokenHash && type)) {
    return NextResponse.redirect(
      `${origin}/login?portal=${portal}&error=${encodeURIComponent(
        "Missing verification code."
      )}`
    );
  }

  const supabase = await createServerSupabaseClient();

  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) {
      return NextResponse.redirect(
        `${origin}/login?portal=${portal}&error=${encodeURIComponent(
          error.message
        )}`
      );
    }
  } else if (tokenHash && type) {
    const { error } = await supabase.auth.verifyOtp({
      token_hash: tokenHash,
      type,
    });
    if (error) {
      return NextResponse.redirect(
        `${origin}/login?portal=${portal}&error=${encodeURIComponent(
          error.message
        )}`
      );
    }
  }

  let destination = safeNext;
  if (!destination) {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (user) {
      const { data: profile } = await supabase
        .from("users")
        .select("role")
        .eq("id", user.id)
        .single();
      const role = profile?.role ?? portal;
      destination =
        role === "lawyer" ? "/lawyer/dashboard" : "/client/dashboard";
    } else {
      destination =
        portal === "lawyer" ? "/lawyer/dashboard" : "/client/dashboard";
    }
  }

  return NextResponse.redirect(`${origin}${destination}`);
}
