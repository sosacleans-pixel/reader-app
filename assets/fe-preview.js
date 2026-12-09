/* 22-Day app: Follow-Up Engine preview hook. Does nothing unless the URL has ?fe=1, so the live app is unchanged even if
 * this file were ever deployed. Reads the app's own local workout log (actm.logs.*). Writes nothing to the server. */
import { render } from "./fe-card.js";
if (new URLSearchParams(location.search).get("fe") === "1") {
  const dates = new Set();
  try { for (const k of Object.keys(localStorage)) if (k.startsWith("actm.logs.")) for (const l of JSON.parse(localStorage.getItem(k)) || []) if (l?.calendarDate) dates.add(l.calendarDate); } catch { /* ignore */ }
  const d = new Date(); const today = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const host = document.createElement("div"); host.id = "fe-preview"; host.style.cssText = "position:fixed;left:0;right:0;bottom:0;z-index:9998;padding:12px;background:rgba(0,0,0,.6)";
  document.body.appendChild(host);
  render(host, { activities: [...dates].map((date) => ({ date, kind: "done" })), today });
}
