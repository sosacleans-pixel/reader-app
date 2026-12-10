/* 22-Day app: Follow-Up Engine settings screen and the "turn on reminders" ask. PREVIEW ONLY (loaded from fe-preview.js with ?fe=1).
 * Rules built in (Salim, Dec 9 2026):
 *  - New users get adaptive timing (about 23.5 hours after the last workout). Fixed-slot users keep their slot until THEY tap "Switch".
 *  - The push permission ask appears after Day 1 and only opens the browser prompt from a tap.
 *  - The email checkbox is unchecked by default; only a tick saves consent.
 * All text is Coach Fit's copy of Dec 9 2026 (settings group, PROPOSED, pending Attorney review), EN or ES by lang. */
import { shouldAskPush, askPush } from "./fe-push.js";
import { styles } from "./fe-card.js";
import { S, slot, pack } from "./fe-strings.js";
import { isApproved, text } from "./fe-copy.js";

const PRIVACY_URL = "https://achallengetomove.com/privacy/";
/** Turns the words "Privacy Policy" (EN) or "Política de privacidad" (ES) in already-escaped text into a link to the privacy policy (Attorney MF-5). */
export const linkPrivacy = (html) => String(html).replace(/(Privacy Policy|Política de privacidad)/, `<a href="${PRIVACY_URL}" target="_blank" rel="noopener" style="color:#FFC700">$1</a>`);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const CSS = `.fe-set{background:#000;color:#fff;border-top:4px solid #FFC700;border-radius:18px;padding:18px;font-family:Lato,system-ui,sans-serif;max-width:480px;margin:0 auto;box-sizing:border-box}
.fe-set h2{font-family:Anton,Impact,sans-serif;font-weight:400;font-size:24px;text-transform:uppercase;color:#FFC700;margin:6px 0 10px}
.fe-sec{background:#141414;border-radius:12px;padding:14px;margin-top:12px}.fe-sec h3{margin:0 0 6px;font-size:15px}.fe-sec p{margin:6px 0;font-size:14px;line-height:1.45;color:#ddd}
.fe-pill{display:inline-block;font-size:12px;font-weight:700;border-radius:999px;padding:3px 10px;background:#222;color:#FFC700;border:1px solid #FFC700}
.fe-chk{display:flex;gap:12px;align-items:flex-start;margin-top:8px;font-size:15px;line-height:1.35}.fe-chk input{width:24px;height:24px;margin:0;flex:none;accent-color:#FFC700}
.fe-q{display:flex;gap:10px;margin-top:8px}.fe-q label{flex:1;font-size:12px;color:#bbb;text-transform:uppercase;letter-spacing:1px}.fe-q input{display:block;width:100%;box-sizing:border-box;margin-top:4px;padding:10px;border-radius:8px;border:1px solid #444;background:#000;color:#fff;font-size:16px}
.fe-btn.alt{background:transparent;color:#FFC700;border:1px solid #FFC700}.fe-btn[disabled]{opacity:.4}.fe-msg{font-size:13px;color:#FFC700;margin-top:8px;min-height:16px}
.fe-ask{background:#000;border:2px solid #FFC700;border-radius:18px;padding:16px;max-width:480px;margin:0 auto 12px;box-sizing:border-box;color:#fff;font-family:Lato,system-ui,sans-serif}`;
function css() { styles(); if (!document.getElementById("fe-ui-css")) { const s = document.createElement("style"); s.id = "fe-ui-css"; s.textContent = CSS; document.head.appendChild(s); } }
const mm = (min) => (min == null ? "" : `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`);
const toMin = (v) => { const m = /^(\d\d):(\d\d)$/.exec(v || ""); return m ? Number(m[1]) * 60 + Number(m[2]) : null; };

/** Pure HTML for the settings screen. status = fe_status result; doneDays = workouts finished; lang = "en" | "es". */
export function settingsHtml({ status, doneDays = 0, perm = "default", msg = "", lang = "en" }) {
  const s = (k, v) => esc(S(lang, k, v));
  if (!status?.enabled) return `<div class="fe-set" lang="${lang}"><span class="fe-tag">Preview</span><h2>${s("settings_title")}</h2><p>${s("off_notice")}</p></div>`;
  const p = status.prefs || {};
  const legacy = !!status.legacy_slot;
  const timing = legacy
    ? `<div class="fe-sec" data-fe="timing"><h3>${s("timing_title")}</h3><span class="fe-pill" data-fe="timing-mode">${s("timing_fixed_pill", { slot: slot(lang, status.legacy_slot) })}</span>
       <p>${s("fixed_slot_note")}</p><button class="fe-btn alt" type="button" data-fe="switch">${s("switch_adaptive_btn")}</button></div>`
    : `<div class="fe-sec" data-fe="timing"><h3>${s("timing_title")}</h3><span class="fe-pill" data-fe="timing-mode">${s("timing_adaptive_pill")}</span>
       <p>${s("adaptive_explainer")}</p>
       <div class="fe-q"><label>${s("quiet_from")}<input type="time" data-fe="quiet-start" value="${mm(p.quiet_start_min)}"></label><label>${s("quiet_until")}<input type="time" data-fe="quiet-end" value="${mm(p.quiet_end_min)}"></label></div></div>`;
  const pushOn = !!p.push_opt_in;
  const pushBlock = legacy ? "" : `<div class="fe-sec" data-fe="push"><h3>${s("push_title")}</h3>
    ${pushOn ? `<span class="fe-pill" data-fe="push-state">${s("pill_on")}</span><p>${s("push_on_note")}</p><button class="fe-btn alt" type="button" data-fe="push-off">${s("push_off_btn")}</button>`
      : perm === "denied" ? `<span class="fe-pill" data-fe="push-state">${s("pill_blocked")}</span><p>${s("push_blocked_help")}</p>`
      : doneDays >= 1 ? `<span class="fe-pill" data-fe="push-state">${s("pill_off")}</span><p>${s("push_why")}</p><button class="fe-btn" type="button" data-fe="push-on">${s("push_on_btn")}</button>`
      : `<span class="fe-pill" data-fe="push-state">${s("pill_off")}</span><p>${s("push_after_first")}</p><button class="fe-btn" type="button" disabled data-fe="push-on">${s("push_on_btn")}</button>`}</div>`;
  const emailBlock = legacy ? "" : `<div class="fe-sec" data-fe="email"><h3>${s("email_title")}</h3>
    <label class="fe-chk"><input type="checkbox" data-fe="email-opt" ${p.email_opt_in ? "checked" : ""}><span>${s("email_checkbox")}</span></label>
    <p>${linkPrivacy(s("email_explainer"))}</p></div>`;
  return `<div class="fe-set" lang="${lang}"><span class="fe-tag">Preview: streak engine</span><h2>${s("settings_title")}</h2>${timing}${pushBlock}${emailBlock}<div class="fe-msg" data-fe="msg" role="status">${esc(msg)}</div></div>`;
}

/** Mounts the settings screen into el and wires every control. ctx: { api, doneDays, perm(), askPush? } */
export async function mountSettings(el, ctx) {
  css();
  let msg = "";
  const lang = ctx.lang || "en";
  const draw = async () => {
    const r = await ctx.api.status();
    const status = r.ok ? r.data : { enabled: false };
    el.innerHTML = settingsHtml({ status, doneDays: ctx.doneDays, perm: typeof ctx.perm === "function" ? ctx.perm() : ctx.perm || "default", msg, lang });
    msg = "";
    return status;
  };
  const say = (t) => { msg = t; };
  el.onchange = async (e) => {
    const d = e.target?.dataset?.fe;
    if (d === "email-opt") { const r = await ctx.api.savePrefs({ email: e.target.checked }); say(r.ok ? S(lang, "saved") : S(lang, "save_error")); await draw(); }
    if (d === "quiet-start" || d === "quiet-end") {
      const s = toMin(el.querySelector('[data-fe="quiet-start"]').value), q = toMin(el.querySelector('[data-fe="quiet-end"]').value);
      if (s != null && q != null) { const r = await ctx.api.savePrefs({ quietStart: s, quietEnd: q }); say(r.ok ? S(lang, "saved") : S(lang, "save_error")); await draw(); }
    }
  };
  el.onclick = async (e) => {
    const b = e.target?.closest?.("[data-fe]"); const d = b?.dataset?.fe; if (!b || b.disabled) return;
    if (d === "switch") { const r = await ctx.api.switchToAdaptive(); say(r.ok ? S(lang, "switched_msg") : S(lang, "switch_error")); await draw(); }
    if (d === "push-on") { const r = await (ctx.askPush || ((api) => askPush(api)))(ctx.api); say(r.ok ? S(lang, "push_on_msg") : r.reason === "denied" ? S(lang, "push_blocked_msg") : S(lang, "turn_on_error")); await draw(); }
    if (d === "push-off") { const r = await ctx.api.savePrefs({ push: false }); say(r.ok ? S(lang, "push_off_msg") : S(lang, "save_error")); await draw(); }
  };
  return draw();
}

/** The ask card shown after Day 1. The browser prompt opens only when the person taps "Turn on". */
export function mountPushAsk(el, ctx) {
  css();
  const { status, doneDays, perm, dismissedAt } = ctx;
  const legacy = !!status?.legacy_slot;
  if (!status?.enabled || legacy || !shouldAskPush({ doneDays, permission: perm, prefs: status.prefs, dismissedAt })) { el.innerHTML = ""; return false; }
  el.innerHTML = `<div class="fe-ask" data-fe="ask"><span class="fe-tag">Preview</span><p style="margin:0 0 8px">${linkPrivacy(esc(S(ctx.lang || "en", "ask_card")))}</p>
    <button class="fe-btn" type="button" data-fe="ask-yes">${esc(S(ctx.lang || "en", "ask_yes"))}</button><button class="fe-btn alt" type="button" data-fe="ask-no">${esc(S(ctx.lang || "en", "ask_no"))}</button><div class="fe-msg" data-fe="ask-msg" role="status"></div></div>`;
  el.onclick = async (e) => {
    const d = e.target?.dataset?.fe;
    if (d === "ask-no") { ctx.onDismiss?.(Date.now()); el.innerHTML = ""; }
    if (d === "ask-yes") { const r = await (ctx.askPush || ((api) => askPush(api)))(ctx.api); if (r.ok) { el.innerHTML = ""; ctx.onDone?.(); } else el.querySelector('[data-fe="ask-msg"]').textContent = r.reason === "denied" ? S(ctx.lang || "en", "push_blocked_msg") : S(ctx.lang || "en", "turn_on_error"); }
  };
  return true;
}

/** One-time notice before the first upload (Attorney, pre-launch review M2; Salim decision 5). Everyone sees it once, existing 22-Day users and
 * people who sign up later. The text is in the packs as in_app.streak_notice (EN and ES) with the "Got it" / "Entendido" button
 * in_app.streak_notice_ok. It shows only when the engine is on for the app, once, and the first sync waits until it has been shown (it does not wait for a tap).
 * ctx.preview = true skips only the "pack approved" check (this whole screen is behind ?fe=1 today). */
export function streakNoticeShown({ status, lang = "en", seen = false, preview = false, p = pack(lang) }) {
  if (seen || !status?.enabled) return false;
  if (!preview && !isApproved(p)) return false;
  return !!text(p, "in_app", "streak_notice") && !!text(p, "in_app", "streak_notice_ok");
}
export function mountStreakNotice(el, ctx) {
  css();
  const lang = ctx.lang || "en";
  const p = ctx.pack || pack(lang);
  if (!streakNoticeShown({ status: ctx.status, lang, seen: !!ctx.seen, preview: !!ctx.preview, p })) { el.innerHTML = ""; return false; }
  el.innerHTML = `<div class="fe-ask" data-fe="streak-notice"><p style="margin:0 0 8px">${linkPrivacy(esc(text(p, "in_app", "streak_notice")))}</p><button class="fe-btn" type="button" data-fe="streak-notice-ok">${esc(text(p, "in_app", "streak_notice_ok"))}</button></div>`;
  ctx.onShown?.(Date.now());   // the card is on screen: the caller may now let the first sync run
  el.onclick = (e) => { if (e.target?.dataset?.fe === "streak-notice-ok") el.innerHTML = ""; };
  return true;
}
