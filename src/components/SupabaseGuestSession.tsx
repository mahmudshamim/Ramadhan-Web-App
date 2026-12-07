"use client";

import { useEffect } from "react";
import { createClient } from "../lib/supabase/client";
import { isSyncableProgressKey, syncLocalProgress } from "../lib/supabase/progress";

export default function SupabaseGuestSession() {
  useEffect(() => {
    const supabase = createClient();
    if (!supabase) return;

    let disposed = false;
    let syncTimer: number | undefined;
    let syncInProgress = false;

    const sync = async () => {
      if (syncInProgress || disposed) return;
      syncInProgress = true;
      try {
        const { data: { session } } = await supabase.auth.getSession();
        let userId = session?.user.id;

        if (!userId) {
          const { data, error } = await supabase.auth.signInAnonymously();
          if (error) return;
          userId = data.user?.id;
        }

        if (userId && !disposed) {
          await syncLocalProgress(supabase, userId);
        }
      } catch {
        // Local-first features continue to work if Supabase is unavailable.
      } finally {
        syncInProgress = false;
      }
    };

    const onLocalProgressSaved = (event: Event) => {
      const key = (event as CustomEvent<{ key?: string }>).detail?.key;
      if (!key || !isSyncableProgressKey(key)) return;
      window.clearTimeout(syncTimer);
      syncTimer = window.setTimeout(() => void sync(), 500);
    };

    void sync();
    window.addEventListener("rramadhan:local-data-saved", onLocalProgressSaved);

    return () => {
      disposed = true;
      window.clearTimeout(syncTimer);
      window.removeEventListener("rramadhan:local-data-saved", onLocalProgressSaved);
    };
  }, []);

  return null;
}
