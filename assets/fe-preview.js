/* 22-Day app: Follow-Up Engine hook.
 * The engine UI shows when the SERVER engine flag is on (fe_status.enabled). ?fe=1 is only a PREVIEW override: it shows the
 * preview panel even while the server flag is off, exactly as before. With no ?fe=1 and the flag off (or signed out, offline,
 * or an error) nothing is added to the page and nothing is uploaded, so the live app behaves as it does today.
 * When shown it: reads the app's workout log, shows the one-time streak notice BEFORE the first upload (notice guard, Attorney R2),
 * records completed days, shows the streak card, the after-Day-1 reminder ask, and a settings screen. Text is Coach Fit's copy
 * (PROPOSED, pending Attorney review); language from ?lang= or the health acknowledgement saved on the device. */
import { render } from "./fe-card.js";
import { createApi, readSession } from "./fe-api.js";
import { collectDays, syncDays } from "./fe-sync.js";
import { mountSettings, mountPushAsk, mountStreakNotice } from "./fe-ui.js";
import { detectLang, S, pack } from "./fe-strings.js";
import { isApproved } from "./fe-copy.js";

/** Decide whether the engine UI is shown. previewParam = the URL has ?fe=1. status = result of api.status(). */
export function engineUiMode({ previewParam = false, status = null } = {}) {
  if (previewParam) return "preview";
  if (status?.ok && status.data?.enabled === true) return "live";
  return "off";
}

if (typeof document !== "undefined" && typeof location !== "undefined") (async () => {
  const previewParam = new URLSearchParams(location.search).get("fe") === "1";
  const api = createApi({ getSession: () => readSession(localStorage) });
  // Without ?fe=1, ask the server first. Signed out returns early inside the API with no network call.
  const first = previewParam ? null : await api.status();
  const mode = engineUiMode({ previewParam, status: first });
  if (mode === "live" && !isApproved(pack(detectLang()))) return;
  if (mode === "off") return;
  boot(api, mode, first);
})();

function boot(api, mode, knownStatus) {

  const lang = detectLang();
  const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const host = document.createElement("div"); host.id = "fe-preview"; host.style.cssText = "position:fixed;left:0;right:0;bottom:0;z-index:9998;padding:12px;background:rgba(0,0,0,.6);max-height:85vh;overflow:auto";
  if (mode === "live") host.classList.add("fe-live");   // live: no "Preview" tags
  document.body.appendChild(host);
  host.innerHTML = '<div id="fe-new"></div><div id="fe-ask"></div><div id="fe-card"></div><div style="max-width:480px;margin:10px auto 0"><button class="fe-btn" type="button" id="fe-open" style="background:#222;color:#FFC700;border:1px solid #FFC700">' + S(lang, "settings_title") + '</button></div><div id="fe-settings" style="margin-top:10px"></div>';
  const days = collectDays(localStorage);
  const today = ymd(new Date());
  render(host.querySelector("#fe-card"), { activities: days.map((d) => ({ date: d.date, kind: "done" })), today, lang });
  const perm = () => (window.Notification ? Notification.permission : "denied");
  (async () => {
    // Attorney M2: show the one-time notice BEFORE the first upload. The sync below runs only after the card is on screen (it does not wait for a tap).
    const first = knownStatus ?? await api.status();
    mountStreakNotice(host.querySelector("#fe-new"), { status: first.ok ? first.data : null, lang, preview: mode === "preview", seen: !!localStorage.getItem("actm.fe.noticeSeen"), onShown: (t) => localStorage.setItem("actm.fe.noticeSeen", String(t)) });
    if (!localStorage.getItem("actm.fe.noticeSeen")) return;   // Attorney M2: no card on screen yet, so no upload
    const r = await syncDays(api, localStorage);
    if (r.status?.enabled && (r.status.prefs?.lang ?? "en") !== lang) await api.savePrefs({ lang });
    const dismissedAt = Number(localStorage.getItem("actm.fe.askDismissed")) || 0;
    mountPushAsk(host.querySelector("#fe-ask"), { status: r.status, doneDays: days.length, perm: perm(), dismissedAt, api, lang, onDismiss: (t) => localStorage.setItem("actm.fe.askDismissed", String(t)) });
  })();
  host.querySelector("#fe-open").onclick = () => { const s = host.querySelector("#fe-settings"); if (s.innerHTML) { s.innerHTML = ""; return; } mountSettings(s, { api, doneDays: days.length, perm, lang }); };
}
