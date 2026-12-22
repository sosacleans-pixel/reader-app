/* Coach Salim Heyaime LLC · 22-Day / 7-Minute Workout Challenge: Privacy, Consumer health data privacy, Terms and Health and safety links on the sign-in screen.
   Adds one line under the email form on the signed-out welcome screen. The pages are the live pages on achallengetomove.com.
   No network calls, no trackers. */
(function () {
  "use strict";
  var ID = "actm-legal-links";
  var L = { privacy: "https://achallengetomove.com/privacy/", chd: "https://achallengetomove.com/privacy/consumer-health-data/", terms: "https://achallengetomove.com/purchase-terms/", safety: "https://achallengetomove.com/health-safety/" };
  function a(href, text) {
    var e = document.createElement("a");
    e.href = href; e.target = "_blank"; e.rel = "noopener"; e.textContent = text;
    e.className = "font-bold text-rust underline underline-offset-4";
    return e;
  }
  function build() {
    var p = document.createElement("p");
    p.id = ID; p.className = "mt-3 text-sm leading-relaxed text-muted";
    p.appendChild(document.createTextNode("By signing in you agree to the "));
    p.appendChild(a(L.terms, "Terms"));
    p.appendChild(document.createTextNode(" and the "));
    p.appendChild(a(L.safety, "Health and safety"));
    p.appendChild(document.createTextNode(" information. See our "));
    p.appendChild(a(L.privacy, "Privacy"));
    p.appendChild(document.createTextNode(" page and our "));
    p.appendChild(a(L.chd, "Consumer health data privacy"));
    p.appendChild(document.createTextNode(" notice."));
    return p;
  }
  function ensure() {
    var form = document.querySelector("#root form input[type=email]");
    form = form && form.closest("form");
    var have = document.getElementById(ID);
    if (!form) { if (have) have.remove(); return; }
    if (have && have.previousElementSibling === form) return;
    if (have) have.remove();
    form.insertAdjacentElement("afterend", build());
  }
  function start() {
    ensure();
    new MutationObserver(ensure).observe(document.getElementById("root") || document.body, { childList: true, subtree: true });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();
