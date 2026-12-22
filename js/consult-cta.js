/* Coach Salim Heyaime LLC · 22-Day / 7-Minute Workout Challenge: optional $35 consult link.
   Step 5 Bolt 2 (B2-U2). Adds one small optional line under the "Coach with Salim" buttons on the
   "Keep moving with me" card (before and after the 22 days). Does nothing on any other screen.
   Trainerize checkout: planGUID 3ac6d4481cbe4c459a1644eeeaa801f0, planSessionID 123508.
   No network calls, no trackers, no analytics. */
(function () {
  "use strict";
  var ID = "actm-consult-cta";
  var CHECKOUT = "https://www.trainerize.me/checkout/coachsalimheyaime/Coach.Salim?planGUID=3ac6d4481cbe4c459a1644eeeaa801f0&planSessionID=123508&mode=checkout";
  var TERMS = "https://coachsalimheyaime.com/consult-terms/";
  function link(href, text) {
    var a = document.createElement("a");
    a.href = href; a.target = "_blank"; a.rel = "noopener"; a.textContent = text;
    a.className = "font-bold text-yellow underline underline-offset-4";
    a.style.display = "inline-flex"; a.style.alignItems = "center"; a.style.minHeight = "44px"; a.style.padding = "0 4px";
    return a;
  }
  function build() {
    var p = document.createElement("p");
    p.id = ID; p.className = "pt-1 text-sm leading-relaxed text-white/70";
    p.appendChild(document.createTextNode("Optional: "));
    p.appendChild(link(CHECKOUT, "$35 45-min 1:1 Wellness Consult"));
    p.appendChild(document.createTextNode(" \u00b7 "));
    p.appendChild(link(TERMS, "Consultation terms"));
    return p;
  }
  function ensure() {
    var coach = document.querySelector('#root a[href="https://coachsalimheyaime.com"]');
    var buttons = coach && coach.closest("div.flex.flex-col");
    var existing = document.getElementById(ID);
    if (!buttons) { if (existing) existing.remove(); return; }
    if (existing && existing.previousElementSibling === buttons) return;
    if (existing) existing.remove();
    buttons.insertAdjacentElement("afterend", build());
  }
  function start() {
    ensure();
    if (window.MutationObserver) {
      var queued = false;
      new MutationObserver(function () {
        if (queued) return;
        queued = true;
        setTimeout(function () { queued = false; ensure(); }, 50);
      }).observe(document.getElementById("root") || document.body, { childList: true, subtree: true });
    }
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();
