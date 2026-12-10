// Client-side tests for the Follow-Up Engine preview modules. Part 1 uses a fake fetch (always runs).
// Part 2 talks to the REAL local Postgres + PostgREST rig from reader-app-backend (tests/fe/e2e-setup.sh); skipped if the rig is not up.
import test from "node:test"; import assert from "node:assert/strict"; import { createHmac } from "node:crypto"; import { execFileSync } from "node:child_process";
import { createApi, readSession } from "../../assets/fe-api.js";
import { collectDays, syncDays } from "../../assets/fe-sync.js";
import { engineUiMode } from "../../assets/fe-preview.js";
import { shouldAskPush, askPush } from "../../assets/fe-push.js";
import { settingsHtml, streakNoticeShown, linkPrivacy, mountStreakNotice } from "../../assets/fe-ui.js";
import { readFileSync } from "node:fs";
import EN_PACK from "../../assets/fe-copy.en.json" with { type: "json" };
import ES_PACK from "../../assets/fe-copy.es.json" with { type: "json" };

const store = (init = {}) => { const m = { ...init }; Object.defineProperty(m, "getItem", { value: (k) => (k in m ? m[k] : null), enumerable: false }); Object.defineProperty(m, "setItem", { value: (k, v) => { m[k] = String(v); }, enumerable: false }); return m; };
const NOW = Date.parse("2027-01-06T20:00:00Z");

test("collectDays keeps the first session of each day, drops bad dates, and nulls a future time", () => {
  const s = store({ "actm.logs.a": JSON.stringify([
    { day: 1, calendarDate: "2027-01-05", completedAt: "2027-01-05T15:00:00Z" }, { day: 1, calendarDate: "2027-01-05", completedAt: "2027-01-05T13:00:00Z" },
    { day: 2, calendarDate: "2027-01-06", completedAt: "2027-01-07T01:00:00Z" }, { day: 3, calendarDate: "nope", completedAt: "2027-01-06T01:00:00Z" }]) });
  assert.deepEqual(collectDays(s, NOW), [{ date: "2027-01-05", completedAt: "2027-01-05T13:00:00.000Z" }, { date: "2027-01-06", completedAt: null }]);
});

test("syncDays: engine off sends nothing; on sends each day once and remembers it", async () => {
  const calls = []; let enabled = false;
  const api = { status: async () => ({ ok: true, data: { enabled } }), recordDays: async (d) => { calls.push(d); return { ok: true, saved: d.map((x) => x.date) }; } };
  const s = store({ "actm.fe.noticeSeen": "1", "actm.logs.a": JSON.stringify([{ calendarDate: "2027-01-05", completedAt: "2027-01-05T13:00:00Z" }]) });
  assert.equal((await syncDays(api, s, NOW)).reason, "engine_off"); assert.equal(calls.length, 0);
  enabled = true; assert.equal((await syncDays(api, s, NOW)).sent, 1); assert.equal((await syncDays(api, s, NOW)).sent, 0); assert.equal(calls.length, 2); assert.equal(calls[1].length, 0);
});

test("API fails closed: signed out and offline never throw", async () => {
  assert.equal((await createApi({ getSession: () => null }).status()).reason, "signed_out");
  assert.equal((await createApi({ getSession: () => ({ access_token: "t", user: { id: "u" } }), fetchImpl: async () => { throw new Error("down"); } }).status()).reason, "offline");
});

test("push ask shows only after Day 1, only when undecided, and 'Not now' holds 30 days", () => {
  const base = { doneDays: 1, permission: "default", prefs: null, dismissedAt: 0, nowMs: NOW };
  assert.equal(shouldAskPush({ ...base, doneDays: 0 }), false); assert.equal(shouldAskPush(base), true);
  assert.equal(shouldAskPush({ ...base, permission: "denied" }), false); assert.equal(shouldAskPush({ ...base, permission: "granted" }), false);
  assert.equal(shouldAskPush({ ...base, prefs: { push_opt_in: true } }), false);
  assert.equal(shouldAskPush({ ...base, dismissedAt: NOW - 20 * 86400000 }), false); assert.equal(shouldAskPush({ ...base, dismissedAt: NOW - 31 * 86400000 }), true);
});

test("askPush opens the browser prompt once, saves the subscription, then the opt-in; a refusal saves nothing", async () => {
  const log = []; let perm = "granted";
  const env = { navigator: { serviceWorker: { ready: Promise.resolve({ pushManager: { getSubscription: async () => null, subscribe: async () => ({ toJSON: () => ({ endpoint: "https://p/x", keys: { p256dh: "k", auth: "a" } }) }) } }) }, userAgent: "t" }, PushManager: {}, Notification: { requestPermission: async () => { log.push("prompt"); return perm; } } };
  const api = { savePushSubscription: async (s) => { log.push("sub"); return { ok: true }; }, savePrefs: async (p) => { log.push(JSON.stringify(p)); return { ok: true }; } };
  assert.deepEqual(await askPush(api, env), { ok: true, reason: "on" }); assert.deepEqual(log, ["prompt", "sub", '{"push":true}']);
  log.length = 0; perm = "denied"; assert.equal((await askPush(api, env)).reason, "denied"); assert.deepEqual(log, ["prompt"]);
});

test("settings HTML: new user adaptive, email unchecked, push disabled before Day 1; fixed-slot shows the slot and a switch, no opt-ins", () => {
  const prefs = { timing_mode: "adaptive", push_opt_in: false, email_opt_in: false };
  const fresh = settingsHtml({ status: { enabled: true, legacy_slot: null, prefs }, doneDays: 0 });
  assert.match(fresh, /Adaptive/); assert.doesNotMatch(fresh, /checked/); assert.match(fresh, /disabled data-fe="push-on"/);
  const after = settingsHtml({ status: { enabled: true, legacy_slot: null, prefs }, doneDays: 1 }); assert.doesNotMatch(after, /disabled data-fe="push-on"/);
  const fixed = settingsHtml({ status: { enabled: true, legacy_slot: "morning", prefs: null }, doneDays: 5 });
  assert.match(fixed, /Fixed: Morning \(07:00\)(?! slot)/); assert.match(fixed, /data-fe="switch"/); assert.doesNotMatch(fixed, /email-opt|push-on/);
  assert.match(settingsHtml({ status: { enabled: false } }), /Reminders are not available on your account yet/); // Coach Fit off_notice
});

test("no dashes or 'certified' in any new user-facing string", async () => {
  const { readFileSync } = await import("node:fs");
  for (const f of ["fe-ui.js", "fe-card.js", "fe-push.js", "fe-sync.js", "fe-api.js"]) {
    const t = readFileSync(new URL(`../../assets/${f}`, import.meta.url), "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");
    assert.doesNotMatch(t, /[\u2013\u2014]/, f); assert.doesNotMatch(t, /certified/i, f);
  }
});

// ---------- Part 2: real Postgres + PostgREST ----------
const PG = ["-h", process.env.PGHOST || "/tmp", "-p", process.env.PGPORT || "55439", "-U", "postgres", "-d", "fe_e2e", "-Atq"];
const sql = (q) => execFileSync("psql", [...PG, "-c", q], { encoding: "utf8" }).trim();
const SECRET = "fe-e2e-secret-fe-e2e-secret-fe-e2e-secret";
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const jwt = (role, sub) => { const d = `${b64({ alg: "HS256", typ: "JWT" })}.${b64({ role, sub, exp: 4102444800 })}`; return `${d}.${createHmac("sha256", SECRET).update(d).digest("base64url")}`; };
const U = (n) => `00000000-0000-0000-0000-00000000000${n}`;
const rest = (u, i) => fetch(String(u).replace("/rest/v1/", "/"), i);
const asUser = (n) => createApi({ base: "http://127.0.0.1:3199", anon: "x", fetchImpl: rest, getSession: () => ({ access_token: jwt("authenticated", U(n)), user: { id: U(n) } }) });
let rig = true; try { sql("select 1"); if ((await fetch("http://127.0.0.1:3199/")).status >= 500) rig = false; } catch { rig = false; }

test("REAL DB: engine off means disabled, no sync, no prefs saved", { skip: !rig && "local rig not running" }, async () => {
  sql("update public.fe_app_config set engine_enabled=false where app_id='22-day'");
  const api = asUser(3); assert.equal((await api.status()).data.enabled, false);
  assert.equal((await syncDays(api, store({ "actm.logs.a": JSON.stringify([{ calendarDate: "2027-01-05" }]) }), NOW)).reason, "engine_off");
  assert.equal((await api.savePrefs({ push: true })).ok, false); assert.equal(sql("select count(*) from public.fe_activity where user_id='" + U(3) + "'"), "0");
});

test("REAL DB: new user day records, 12-month run, adaptive default, opt-ins off until chosen", { skip: !rig && "local rig not running" }, async () => {
  const { addMonthsMinusDay, addDays } = await import("../../assets/fe-engine.js");
  const now = Date.now(); const today = new Date(now).toISOString().slice(0, 10); const yday = addDays(today, -1); const t1 = new Date(now - 26 * 3600000).toISOString();
  sql("update public.fe_app_config set engine_enabled=true, push_enabled=true, email_enabled=true where app_id='22-day'");
  sql("select public.fe_grant_run('" + U(3) + "','22-day','new',date '" + today + "','cs_client_3')");
  const api = asUser(3); const s = store({ "actm.fe.noticeSeen": "1", "actm.logs.a": JSON.stringify([{ calendarDate: yday, completedAt: t1 }, { calendarDate: today, completedAt: "2999-01-01T00:00:00Z" }]) });
  const st = (await api.status()).data; assert.equal(st.enabled, true); assert.equal(st.legacy_slot, null); assert.equal(st.run.window_end, addMonthsMinusDay(today, 12));
  const r = await syncDays(api, s, now); assert.equal(r.sent, 2, JSON.stringify(r));
  assert.equal(sql("select count(*) from public.fe_activity where user_id='" + U(3) + "' and activity_date='" + yday + "'"), "1");
  assert.equal(sql("select floor(extract(epoch from completed_at))::bigint from public.fe_activity where user_id='" + U(3) + "' and activity_date='" + yday + "'"), String(Math.floor(Date.parse(t1) / 1000)));
  assert.equal(sql("select completed_at is null from public.fe_activity where user_id='" + U(3) + "' and activity_date='" + today + "'"), "t", "a future device time is stored as unknown, not trusted");
  assert.equal((await syncDays(api, s, now)).sent, 0, "second sync sends nothing new");
  const dup = await api.recordDays([{ date: yday, completedAt: t1 }]); assert.equal(dup.ok, true);
  assert.equal(sql("select count(*) from public.fe_activity where user_id='" + U(3) + "'"), "2", "a day is stored once");
  assert.equal((await api.savePrefs({})).data.timing_mode, "adaptive");
  const p = (await api.savePrefs({ push: true })).data; assert.equal(p.push_opt_in, true); assert.equal(p.email_opt_in, false); assert.equal(p.email_opt_in_at, null);
  const e = (await api.savePrefs({ email: true })).data; assert.equal(e.email_opt_in, true); assert.ok(e.email_opt_in_at);
  assert.equal(sql("select count(*) from public.fe_events where user_id='" + U(3) + "' and type='consent_changed'"), "2");
});

test("REAL DB: fixed-slot user keeps the slot until they tap switch, then only their own old reminders turn off", { skip: !rig && "local rig not running" }, async () => {
  const api = asUser(2); assert.equal((await api.status()).data.legacy_slot, "morning");
  assert.equal(sql("select push_enabled from public.workout_prefs where user_id='" + U(2) + "'"), "t");
  assert.equal((await api.switchToAdaptive()).data.legacy_slot, null);
  assert.equal(sql("select push_enabled || slot from public.workout_prefs where user_id='" + U(2) + "'"), "falsemorning");
});

test("REAL DB: clients cannot write prefs or runs directly", { skip: !rig && "local rig not running" }, async () => {
  const h = { apikey: "x", Authorization: `Bearer ${jwt("authenticated", U(3))}`, "Content-Type": "application/json" };
  assert.equal((await rest("http://127.0.0.1:3199/rest/v1/fe_notify_prefs?user_id=eq." + U(3), { method: "PATCH", headers: h, body: JSON.stringify({ email_opt_in: true }) })).ok, false);
  assert.equal((await rest("http://127.0.0.1:3199/rest/v1/fe_runs", { method: "POST", headers: h, body: JSON.stringify({ user_id: U(3), app_id: "22-day" }) })).ok, false);
});

test("one-time streak notice (Attorney M2): shown once, to everyone, only when the engine is on, and before the first upload; the text is Attorney's EN and ES", () => {
  const on = { enabled: true, run: null }, newBuyer = { enabled: true, run: { window_end: "2028-01-14" } };
  for (const lang of ["en", "es"]) {
    assert.equal(streakNoticeShown({ status: on, lang, preview: true }), true);
    assert.equal(streakNoticeShown({ status: newBuyer, lang, preview: true }), true);          // people who sign up later see it too
    assert.equal(streakNoticeShown({ status: on, lang, preview: true, seen: true }), false);   // once
    assert.equal(streakNoticeShown({ status: { enabled: false }, lang, preview: true }), false);   // engine off: nothing is saved, so nothing to announce
    assert.equal(streakNoticeShown({ status: null, lang, preview: true }), false);
    assert.equal(streakNoticeShown({ status: on, lang }), true);                               // pack approved Dec 9 2026: live use allowed
    assert.equal(streakNoticeShown({ status: on, lang, p: { ...(lang === "es" ? ES_PACK : EN_PACK), _status: "PROPOSED by Coach Fit. Pending Attorney review." } }), false);   // a proposed pack is not for live use
  }
  assert.equal(EN_PACK.in_app.streak_notice, "New: your streak. We now save the days you complete, and the time you finished each workout, with your account, so your streak works on any device. Your notes, photos and other entries stay on your device. See our Privacy Policy.");
  assert.equal(ES_PACK.in_app.streak_notice, "Novedad: tu racha. Ahora guardamos con tu cuenta los días que completas y la hora en que terminaste cada entrenamiento, para que tu racha funcione en cualquier dispositivo. Tus notas, fotos y otras anotaciones se quedan en tu dispositivo. Consulta nuestra Política de privacidad.");
  assert.equal(EN_PACK.in_app.streak_notice_ok, "Got it"); assert.equal(ES_PACK.in_app.streak_notice_ok, "Entendido");
});

test("the first sync waits for the notice: fe-preview.js shows it before it syncs, and 'Privacy Policy' links to the privacy policy", () => {
  const src = readFileSync(new URL("../../assets/fe-preview.js", import.meta.url), "utf8");
  assert.ok(src.indexOf("mountStreakNotice(host") < src.indexOf("await syncDays("), "notice before sync");
  assert.match(linkPrivacy("See our Privacy Policy."), /<a href="https:\/\/achallengetomove\.com\/privacy\/"[^>]*>Privacy Policy<\/a>/);
  assert.match(linkPrivacy("Consulta nuestra Política de privacidad."), /href="https:\/\/achallengetomove\.com\/privacy\/"[^>]*>Política de privacidad<\/a>/);
  // the opt-in cards link it too
  const set = settingsHtml({ status: { enabled: true, push_channel: true, email_channel: true, legacy_slot: null, run: null, prefs: { timing_mode: "adaptive", push_opt_in: false, email_opt_in: false } }, doneDays: 2, lang: "en" });
  assert.match(set, /href="https:\/\/achallengetomove\.com\/privacy\/"/);
});

test("Attorney R2: with the engine on, no upload runs unless the streak notice was on screen (syncDays itself checks, so ?fe=1 and production are both covered)", async () => {
  const calls = []; const api = { status: async () => ({ ok: true, data: { enabled: true } }), recordDays: async (d) => { calls.push(d); return { ok: true, saved: d.map((x) => x.date) }; } };
  const logs = { "actm.logs.a": JSON.stringify([{ calendarDate: "2027-01-05", completedAt: "2027-01-05T13:00:00Z" }]) };
  const notShown = store(logs);
  assert.equal((await syncDays(api, notShown, NOW)).reason, "notice_not_shown"); assert.equal(calls.length, 0);
  // the card did not render: empty notice text, so onShown never ran and nothing was stored
  const el = { innerHTML: "" };
  globalThis.document ??= { getElementById: () => ({}), createElement: () => ({}), head: { appendChild() {} } };   // only for the style tag mountStreakNotice adds
  const empty = { _status: "approved", in_app: { streak_notice: "", streak_notice_ok: "Got it" } };
  assert.equal(mountStreakNotice(el, { status: { enabled: true }, pack: empty, onShown: (t) => notShown.setItem("actm.fe.noticeSeen", String(t)) }), false);
  assert.equal(notShown.getItem("actm.fe.noticeSeen"), null);
  assert.equal((await syncDays(api, notShown, NOW)).reason, "notice_not_shown"); assert.equal(calls.length, 0);
  // engine off: the card is not shown (nothing is saved), and sync still reports engine_off
  assert.equal((await syncDays({ ...api, status: async () => ({ ok: true, data: { enabled: false } }) }, notShown, NOW)).reason, "engine_off");
  // the card rendered: onShown stores the key, and the upload may run
  const full = { _status: "PROPOSED", in_app: { streak_notice: EN_PACK.in_app.streak_notice, streak_notice_ok: "Got it" } };
  assert.equal(mountStreakNotice(el, { status: { enabled: true }, preview: true, pack: full, onShown: (t) => notShown.setItem("actm.fe.noticeSeen", String(t)) }), true);
  assert.ok(notShown.getItem("actm.fe.noticeSeen"));
  assert.equal((await syncDays(api, notShown, NOW)).sent, 1); assert.equal(calls.length, 1);
  // preview guard in fe-preview.js sits between the mount and the sync
  const src = readFileSync(new URL("../../assets/fe-preview.js", import.meta.url), "utf8");
  const a = src.indexOf("mountStreakNotice(host"), b = src.indexOf('if (!localStorage.getItem("actm.fe.noticeSeen")) return;'), c = src.indexOf("await syncDays(");
  assert.ok(a > 0 && a < b && b < c);
});

test("unsubscribe landing page: static, noindex, posts to fe-unsubscribe, uses the pack text; the service worker leaves it alone", () => {
  const html = readFileSync(new URL("../../unsubscribe/index.html", import.meta.url), "utf8");
  assert.match(html, /noindex/); assert.match(html, /functions\/v1\/fe-unsubscribe/); assert.match(html, /unsubscribe_done/); assert.match(html, /method="post"/);
  assert.doesNotMatch(html, /[\u2013\u2014]/);
  for (const p of [EN_PACK, ES_PACK]) assert.ok(p.in_app.unsubscribe_done.length > 100);
  assert.match(readFileSync(new URL("../../sw.js", import.meta.url), "utf8"), /denylist:\[\/\^\\\/unsubscribe\\\/\/\]/);
});

test("live mode needs an approved pack: fe-preview.js returns right after choosing the mode when the pack is not approved (Attorney should-fix)", () => {
  const src = readFileSync(new URL("../../assets/fe-preview.js", import.meta.url), "utf8");
  const a = src.indexOf("const mode = engineUiMode("), b = src.indexOf('if (mode === "live" && !isApproved(pack(detectLang()))) return;'), c = src.indexOf("boot(api, mode");
  assert.ok(a > 0 && a < b && b < c);
  assert.match(src, /import \{ isApproved \} from "\.\/fe-copy\.js";/);
  assert.match(src, /import \{ detectLang, S, pack \} from "\.\/fe-strings\.js";/);
});

test("engine UI gate: ?fe=1 is a preview override; without it the UI shows only when the server engine flag is on", () => {
  assert.equal(engineUiMode({ previewParam: true, status: null }), "preview");
  assert.equal(engineUiMode({ previewParam: true, status: { ok: true, data: { enabled: false } } }), "preview");
  assert.equal(engineUiMode({ previewParam: false, status: { ok: true, data: { enabled: true } } }), "live");
  assert.equal(engineUiMode({ previewParam: false, status: { ok: true, data: { enabled: false } } }), "off");
  assert.equal(engineUiMode({ previewParam: false, status: { ok: false, reason: "signed_out" } }), "off");
  assert.equal(engineUiMode({ previewParam: false, status: { ok: false, reason: "offline" } }), "off");
  assert.equal(engineUiMode({ previewParam: false, status: null }), "off");
  const src = readFileSync(new URL("../../assets/fe-preview.js", import.meta.url), "utf8");
  assert.ok(src.indexOf('if (mode === "off") return;') < src.indexOf("boot(api, mode"), "off returns before any UI is built");
  assert.match(src, /preview: mode === "preview"/);
});
