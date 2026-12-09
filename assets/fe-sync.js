/* 22-Day app: record completed days in the Follow-Up Engine's activity table. PREVIEW ONLY (called from fe-preview.js).
 * Reads the app's own workout log (localStorage "actm.logs.*", entries { day, calendarDate, completedAt }), sends only days
 * not already sent, and remembers what was sent in "actm.fe.synced". Sends nothing while the engine flag is off. */
const KEY = "actm.fe.synced";

export function collectDays(storage, nowMs = Date.now()) {
  const byDate = new Map();
  for (const k of Object.keys(storage)) {
    if (!k.startsWith("actm.logs.")) continue;
    let arr; try { arr = JSON.parse(storage.getItem(k)) || []; } catch { continue; }
    for (const l of arr) {
      if (!l || !/^\d{4}-\d{2}-\d{2}$/.test(l.calendarDate || "")) continue;
      const t = Date.parse(l.completedAt); const ok = Number.isFinite(t) && t <= nowMs;
      const prev = byDate.get(l.calendarDate);
      // the first session of that day is the one that sets 23.5 h timing
      if (!prev || (ok && (!prev.t || t < prev.t))) byDate.set(l.calendarDate, { date: l.calendarDate, completedAt: ok ? new Date(t).toISOString() : null, t: ok ? t : prev?.t });
    }
  }
  return [...byDate.values()].map(({ date, completedAt }) => ({ date, completedAt })).sort((a, b) => a.date.localeCompare(b.date));
}

export async function syncDays(api, storage, nowMs = Date.now()) {
  const status = await api.status();
  if (!status.ok || !status.data?.enabled) return { skipped: true, reason: status.ok ? "engine_off" : status.reason || "error", status: status.data ?? null };
  let done = []; try { done = JSON.parse(storage.getItem(KEY)) || []; } catch { /* ignore */ }
  const todo = collectDays(storage, nowMs).filter((d) => !done.includes(d.date));
  const r = await api.recordDays(todo);
  if (r.saved?.length) storage.setItem(KEY, JSON.stringify([...done, ...r.saved]));
  return { skipped: false, sent: r.saved?.length ?? 0, pending: todo.length - (r.saved?.length ?? 0), status: status.data };
}
