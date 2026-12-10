/* 22-Day app: Follow-Up Engine server calls. PREVIEW ONLY (only reached from fe-preview.js, which needs ?fe=1).
 * Everything goes through RLS-protected tables and the security-definer functions in reader-app-backend PR #3.
 * Every call fails closed: it returns { ok:false } and never throws, so the app keeps working if the engine is off or offline. */
export const SB_URL = "https://olncfwohfpgpmygxjpcm.supabase.co"; // public project URL, same value the live app already ships
export const ANON = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im9sbmNmd29oZnBncG15Z3hqcGNtIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTE3MzQ0ODgsImV4cCI6MjEwNzMxMDQ4OH0.rcjQ4E2oPVyth1bboHvwRFqUtwAAAkmUw1TGwF20_Uc"; // public anon key, same as the live app
export const APP = "22-day";

export function readSession(storage) {
  try { const k = Object.keys(storage).find((k) => /^sb-.*-auth-token$/.test(k)); if (!k) return null; const s = JSON.parse(storage.getItem(k)); return s && s.access_token && s.user ? s : null; } catch { return null; }
}

export function createApi({ base = SB_URL, anon = ANON, getSession, fetchImpl, app = APP } = {}) {
  const f = (...a) => (fetchImpl || fetch)(...a);
  const headers = (s, extra = {}) => ({ apikey: anon, Authorization: `Bearer ${s.access_token}`, "Content-Type": "application/json", ...extra });
  async function call(path, init) {
    const s = getSession(); if (!s) return { ok: false, reason: "signed_out" };
    try { const r = await f(`${base}/rest/v1/${path}`, { ...init, headers: headers(s, init.headers) }); const t = await r.text();
      return { ok: r.ok, status: r.status, data: t ? JSON.parse(t) : null }; } catch { return { ok: false, reason: "offline" }; }
  }
  const rpc = (name, args) => call(`rpc/${name}`, { method: "POST", body: JSON.stringify(args) });
  return {
    /** { enabled:false } while the engine flag is off. */
    status: () => rpc("fe_status", { p_app: app }),
    /** patch keys: timing, tz, quietStart, quietEnd (minutes), push, email (booleans). Only given keys change. */
    savePrefs: (p = {}) => rpc("fe_save_prefs", { p_app: app, p_timing: p.timing ?? null, p_fixed: p.fixed ?? null, p_tz: p.tz ?? null, p_quiet_start: p.quietStart ?? null, p_quiet_end: p.quietEnd ?? null, p_push: p.push ?? null, p_email: p.email ?? null, p_lang: p.lang ?? null }),
    switchToAdaptive: () => rpc("fe_switch_to_adaptive", { p_app: app }),
    /** days: [{ date:"YYYY-MM-DD", completedAt: ISO string }]. A day is stored once (duplicates ignored). */
    async recordDays(days) {
      const s = getSession(); if (!s) return { ok: false, reason: "signed_out" };
      const rows = days.map((d) => ({ user_id: s.user.id, app_id: app, activity_date: d.date, kind: "done", completed_at: d.completedAt || null }));
      if (!rows.length) return { ok: true, saved: [] };
      const post = (r) => call("fe_activity?on_conflict=user_id,app_id,activity_date,kind", { method: "POST", headers: { Prefer: "resolution=ignore-duplicates,return=minimal" }, body: JSON.stringify(r) });
      const all = await post(rows); if (all.ok) return { ok: true, saved: days.map((d) => d.date) };
      if (all.reason) return all;
      const saved = []; for (const r of rows) { if ((await post([r])).ok) saved.push(r.activity_date); } // one bad row must not block the rest
      return { ok: saved.length > 0, saved };
    },
    savePushSubscription: (sub, ua = "") => call("push_subscriptions?on_conflict=endpoint", { method: "POST", headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
      body: JSON.stringify({ user_id: getSession()?.user.id, endpoint: sub.endpoint, p256dh: sub.keys.p256dh, auth: sub.keys.auth, user_agent: ua.slice(0, 200) }) }),
  };
}
