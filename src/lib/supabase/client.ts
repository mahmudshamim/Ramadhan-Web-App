import { createBrowserClient } from "@supabase/ssr";

export function createClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (!url || !key) return null;
  return createBrowserClient(url, key);
}

export async function linkGoogleIdentity() {
  const supabase = createClient();
  if (!supabase) return { error: new Error("Supabase is not configured") };

  return supabase.auth.linkIdentity({
    provider: "google",
    options: { redirectTo: window.location.href }
  });
}
