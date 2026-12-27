import { createClient } from "@/lib/supabase/server";
import { ensureUserAndDefaultWorkspace } from "@/lib/dal/auth";
import { NextResponse } from "next/server";

function getSafeNextPath(rawNext: string | null): string {
  if (!rawNext || !rawNext.startsWith("/") || rawNext.startsWith("//")) {
    return "/dashboard";
  }
  return rawNext;
}

export async function GET(request: Request) {
  const requestUrl = new URL(request.url);
  const code = requestUrl.searchParams.get("code");
  const nextPath = getSafeNextPath(requestUrl.searchParams.get("next"));

  if (!code) {
    return NextResponse.redirect(
      new URL("/auth/error?reason=missing_code", requestUrl.origin)
    );
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.exchangeCodeForSession(code);

  if (error) {
    return NextResponse.redirect(
      new URL(
        `/auth/error?reason=${encodeURIComponent(error.message)}`,
        requestUrl.origin
      )
    );
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (user) {
    try {
      await ensureUserAndDefaultWorkspace(user);
    } catch (provisionError) {
      console.error("Workspace bootstrap failed during auth callback:", provisionError);
    }
  }

  return NextResponse.redirect(new URL(nextPath, requestUrl.origin));
}
