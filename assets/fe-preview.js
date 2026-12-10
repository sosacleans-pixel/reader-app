/* 22-Day app: Follow-Up Engine preview hook. Does nothing unless the URL has ?fe=1, so the live app is unchanged even if
 * this file were ever deployed. With ?fe=1 it: reads the app's workout log, records completed days (only if the engine flag is
 * on server-side), shows the streak card, the after-Day-1 reminder ask, and a settings screen. Text is Coach Fit's copy (PROPOSED, pending Attorney review); language from ?lang= or the health acknowledgement saved on the device. */
import { render } from "./fe-card.js";
import { createApi, readSession } from "./fe-api.js";
import { collectDays, syncDays } from "./fe-sync.js";
import { mountSettings, mountPushAsk, mountStreakNotice } from "./fe-ui.js";
import { detectLang, S } from "./fe-strings.js";
if (new URLSearchParams(location.search).get("fe") === "1") {
  const lang = detectLang();
  const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const host = document.createElement("div"); host.id = "fe-preview"; host.style.cssText = "position:fixed;left:0;right:0;bottom:0;z-index:9998;padding:12px;background:rgba(0,0,0,.6);max-height:85vh;overflow:auto";
  document.body.appendChild(host);
  host.innerHTML = '<div id="fe-new"></div><div id="fe-ask"></div><div id="fe-card"></div><div style="max-width:480px;margin:10px auto 0"><button class="fe-btn" type="button" id="fe-open" style="background:#222;color:#FFC700;border:1px solid #FFC700">' + S(lang, "settings_title") + '</button></div><div id="fe-settings" style="margin-top:10px"></div>';
  const api = createApi({ getSession: () => readSession(localStorage) });
  const days = collectDays(localStorage);
  const today = ymd(new Date());
  render(host.querySelector("#fe-card"), { activities: days.map((d) => ({ date: d.date, kind: "done" })), today, lang });
  const perm = () => (window.Notification ? Notification.permission : "denied");
  (async () => {
    // Attorney M2: show the one-time notice BEFORE the first upload. The sync below runs only after the card is on screen (it does not wait for a tap).
    const first = await api.status();
    mountStreakNotice(host.querySelector("#fe-new"), { status: first.ok ? first.data : null, lang, preview: true, seen: !!localStorage.getItem("actm.fe.noticeSeen"), onShown: (t) => localStorage.setItem("actm.fe.noticeSeen", String(t)) });
    if (!localStorage.getItem("actm.fe.noticeSeen")) return;   // Attorney M2: no card on screen yet, so no upload
    const r = await syncDays(api, localStorage);
    if (r.status?.enabled && (r.status.prefs?.lang ?? "en") !== lang) await api.savePrefs({ lang });
    const dismissedAt = Number(localStorage.getItem("actm.fe.askDismissed")) || 0;
    mountPushAsk(host.querySelector("#fe-ask"), { status: r.status, doneDays: days.length, perm: perm(), dismissedAt, api, lang, onDismiss: (t) => localStorage.setItem("actm.fe.askDismissed", String(t)) });
  })();
  host.querySelector("#fe-open").onclick = () => { const s = host.querySelector("#fe-settings"); if (s.innerHTML) { s.innerHTML = ""; return; } mountSettings(s, { api, doneDays: days.length, perm, lang }); };
}
