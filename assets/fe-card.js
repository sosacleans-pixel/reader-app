/* 22-Day app: Follow-Up Engine streak card. PREVIEW ONLY, loaded only with ?fe=1 (see fe-preview.js).
 * Text is Coach Fit's copy of Dec 9 2026 (PROPOSED, pending Attorney review). lang = "en" | "es". */
import * as FE from "./fe-engine.js";
import { IN, REM, pack } from "./fe-strings.js";

export const CONFIG_22 = { app_id: "22-day", schedule: { type: "daily" }, milestones: [3, 7, 14, 21], finisher: { required: 22 }, streak_saves: { earn_every: 7, bank_max: 3 }, repair: { window_hours: 48, max_per_7_days: 1 } };
const CSS = `.fe-card{background:#000;color:#fff;border-top:4px solid #FFC700;border-radius:18px;padding:20px;font-family:Lato,system-ui,sans-serif;max-width:480px;margin:0 auto;box-sizing:border-box}
.fe-tag{display:inline-block;background:#BF3404;color:#fff;font-size:11px;font-weight:700;letter-spacing:1px;text-transform:uppercase;border-radius:999px;padding:3px 10px;margin-bottom:10px}
.fe-live .fe-tag{display:none}
.fe-row{display:flex;gap:12px;align-items:stretch}.fe-box{flex:1;background:#141414;border-radius:12px;padding:12px;text-align:center}
.fe-num{font-family:Anton,Impact,sans-serif;font-size:40px;line-height:1;color:#FFC700}.fe-lbl{font-size:12px;color:#bbb;margin-top:4px;text-transform:uppercase;letter-spacing:1px}
.fe-shields{font-size:22px;letter-spacing:4px}.fe-shields .off{opacity:.2}
.fe-bar{height:10px;background:#222;border-radius:999px;margin:16px 0 6px;overflow:hidden}.fe-bar i{display:block;height:100%;background:#FFC700}
.fe-ms{display:flex;justify-content:space-between;font-size:12px;color:#999;margin-top:10px}.fe-ms span.hit{color:#FFC700;font-weight:700}
.fe-note{background:#1a1500;border:1px solid #FFC700;border-radius:12px;padding:12px;margin-top:14px;font-size:14px;line-height:1.45}
.fe-btn{display:block;width:100%;margin-top:10px;background:#FFC700;color:#000;border:0;border-radius:10px;padding:12px;font-weight:700;font-size:15px}
.fe-ph{color:#ffb199;font-style:italic}
.fe-rt{margin-top:10px;font-size:14px}.fe-rt summary{cursor:pointer;color:#FFC700}.fe-rt h4{margin:10px 0 4px;font-size:13px;text-transform:uppercase;letter-spacing:1px;color:#FFC700}.fe-rt ul{margin:0;padding-left:18px}.fe-rt li{margin:3px 0}
.fe-cel{position:relative;text-align:center;padding:26px 16px;background:#000;border:2px solid #FFC700;border-radius:18px;margin-top:14px}.fe-cel .fe-num{font-size:64px}`;

export function styles() { if (!document.getElementById("fe-css")) { const s = document.createElement("style"); s.id = "fe-css"; s.textContent = CSS; document.head.appendChild(s); } }

export function render(el, { activities, today, best = 0, lang = "en" }) {
  styles();
  const st = FE.computeStreak(CONFIG_22, activities, today);
  const rep = FE.repairOffer(CONFIG_22, activities, today);
  const required = CONFIG_22.finisher.required;
  const done = Math.min(st.doneDays, required);
  const shields = [0, 1, 2].map((i) => `<span class="${i < st.savesBanked ? "" : "off"}">🛡️</span>`).join("");
  const msToday = st.milestones.find((m) => m.date === today);
  const finishedToday = st.finishedOn === today;
  const doneToday = activities.some((a) => a.date === today && FE.isDone(a));
  const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const vars = { streak: st.current, day: st.doneDays + (doneToday ? 0 : 1), required, app: "22-Day 7-Minute Workout" };
  // Pack value "{required} Finisher": the celebration already shows the number above, so the label there is the word only.
  const finisherWord = IN(lang, "milestone_finisher_label", { required }).replace(String(required), "").trim();
  let note = "";
  if (rep) note = `<div class="fe-note"><span>${esc(REM(lang, "repair_offer", "inApp", { ...vars, streak: rep.prevStreak }))}</span><details class="fe-rt"><summary>${esc(IN(lang, "repair_task_card"))}</summary>${repairTaskHtml(lang)}</details></div>`;
  else if (st.savedYesterday) note = `<div class="fe-note"><span>${esc(REM(lang, "save_used", "inApp", vars))}</span></div>`;
  else if (!doneToday && st.current > 0) note = `<div class="fe-note"><span>${esc(REM(lang, "daily", "inApp", vars))}</span></div>`;
  const cel = finishedToday
    ? `<div class="fe-cel"><div class="fe-num">${required}</div><div class="fe-lbl">${esc(finisherWord)}</div><p>${esc(IN(lang, "finisher_22_day"))}</p></div>`
    : msToday ? `<div class="fe-cel"><div class="fe-num">${msToday.days}</div><div class="fe-lbl">${esc(IN(lang, "streak_card_label"))}</div><p>${esc(IN(lang, `milestone_${msToday.days}`))}</p></div>` : "";
  el.innerHTML = `<div class="fe-card"><span class="fe-tag">Preview: streak engine</span>
  <div class="fe-row"><div class="fe-box"><div class="fe-num">${st.current}</div><div class="fe-lbl">${esc(IN(lang, "streak_card_label"))}</div></div>
  <div class="fe-box"><div class="fe-num">${Math.max(best, st.longest)}</div><div class="fe-lbl">${esc(IN(lang, "best_label"))}</div></div>
  <div class="fe-box"><div class="fe-shields">${shields}</div><div class="fe-lbl">${esc(IN(lang, "saves_label"))} ${st.savesBanked}/3</div></div></div>
  <div class="fe-bar"><i style="width:${(done / required) * 100}%"></i></div><div class="fe-lbl" style="text-align:left">${esc(IN(lang, "workouts_progress", { done, total: required }))}</div>
  <div class="fe-ms">${[3, 7, 14, 21].map((m) => `<span class="${st.longest >= m ? "hit" : ""}">${m}</span>`).join("")}<span class="${st.finishedOn ? "hit" : ""}">${esc(IN(lang, "milestone_finisher_label", { required }))}</span></div>
  ${note}${cel}</div>`;
  return st;
}

/** The 22-Day Repair Task, from Coach Fit's repair_tasks.22_day. */
export function repairTaskHtml(lang = "en") {
  const r = pack(lang).repair_tasks["22_day"];
  const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const list = (a) => `<ul>${(a || []).map((x) => `<li>${esc(x)}</li>`).join("")}</ul>`;
  return `<p><b>${esc(r.title)}</b> (${esc(r.total_minutes)} min)</p><p>${esc(r.intro)}</p>` + ["warmup", "main", "finisher", "cooldown", "safety"].map((k) => list(r[k])).join("");
}
