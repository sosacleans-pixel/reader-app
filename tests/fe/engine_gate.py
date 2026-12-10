# Real-browser check (Python Playwright + system Chrome): the engine UI follows the SERVER engine flag; ?fe=1 is a preview override.
# Run from the app folder: python3 tests/fe/engine_gate.py   (starts its own static server on 8848)
import copy, json, subprocess, sys, time
from playwright.sync_api import sync_playwright
PORT = 8848
srv = subprocess.Popen([sys.executable, "-m", "http.server", str(PORT), "--bind", "127.0.0.1"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1)
BASE = f"http://127.0.0.1:{PORT}"
fails = []
def check(name, ok):
    print(("PASS " if ok else "FAIL ") + name); (not ok) and fails.append(name)
INIT = """() => {
  localStorage.setItem('actm.healthAck.22-day', JSON.stringify({ version: 'hs-2026-12-01.2', at: new Date().toISOString() }));
  localStorage.setItem('actm.reminder.prefs', '{}');
  if (!%SIGNED%) return;
  localStorage.setItem('sb-test-auth-token', JSON.stringify({ access_token: 'tok', user: { id: '00000000-0000-0000-0000-000000000001' } }));
  const d = new Date(Date.now() - 3600000); const c = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  localStorage.setItem('actm.logs.preview', JSON.stringify([{ day: 1, calendarDate: c, completedAt: d.toISOString() }]));
}"""
def run(b, *, query="", flag=True, signed=True, approve=True):
    ctx = b.new_context(viewport={"width": 390, "height": 844}); p = ctx.new_page(); log = []
    def sb(r):
        path = r.request.url.split("supabase.co/")[-1].replace("rest/v1/", "")
        log.append(path.split("?")[0])
        if path.startswith("rpc/fe_status"): return r.fulfill(json={"enabled": flag, "push_channel": True, "email_channel": True, "legacy_slot": None, "run": None, "prefs": None})
        if path.startswith("fe_activity"): return r.fulfill(status=201, body="")
        if path.startswith("rpc/fe_save_prefs"): return r.fulfill(json={})
        return r.abort()
    p.route("**/*supabase.co/**", sb)
    if not approve:   # simulate a pack that is NOT approved (the shipped packs are approved since Dec 9 2026)
        def cp(r):
            j = r.fetch().json(); j["_status"] = "PROPOSED by Coach Fit. Pending Attorney review."; r.fulfill(json=j)
        p.route("**/assets/fe-copy.*.json", cp)
    p.add_init_script("(" + INIT.replace("%SIGNED%", "true" if signed else "false") + ")()")
    p.goto(f"{BASE}/{query}"); p.wait_for_timeout(2500)
    res = dict(ui=p.locator("#fe-preview").count(), card=p.locator('[data-fe="streak-notice"]').count(),
               seen=bool(p.evaluate("localStorage.getItem('actm.fe.noticeSeen')")),
               status_calls=sum(1 for x in log if x == "rpc/fe_status"), uploads=sum(1 for x in log if x == "fe_activity"),
               tags_visible=p.locator("#fe-preview .fe-tag:visible").count())
    ctx.close(); return res
try:
    with sync_playwright() as pw:
        b = pw.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
        r = run(b, flag=False); print("flag off, signed in:", r)
        check("flag OFF, no ?fe=1: no engine UI", r["ui"] == 0)
        check("flag OFF, no ?fe=1: no upload", r["uploads"] == 0)
        check("flag OFF, no ?fe=1: only the status check is sent", r["status_calls"] == 1)
        r = run(b, flag=True, signed=False); print("flag n/a, signed out:", r)
        check("signed out, no ?fe=1: no engine UI, no engine calls", r["ui"] == 0 and r["status_calls"] == 0 and r["uploads"] == 0)
        r = run(b, flag=True, approve=True); print("flag on, pack approved (as shipped):", r)
        check("flag ON, no ?fe=1: engine UI shown", r["ui"] == 1)
        check("flag ON, no ?fe=1: notice card shown first and recorded", r["card"] == 1 and r["seen"])
        check("flag ON, no ?fe=1: upload after the notice", r["uploads"] == 1)
        check("flag ON, live: no 'Preview' tag visible", r["tags_visible"] == 0)
        r = run(b, flag=True, approve=False); print("flag on, pack PROPOSED:", r)
        check("flag ON, pack still PROPOSED: no engine UI at all, no notice, no upload (Attorney should-fix)", r["ui"] == 0 and r["card"] == 0 and not r["seen"] and r["uploads"] == 0)
        r = run(b, query="?fe=1", flag=False); print("preview override, flag off:", r)
        check("?fe=1 preview override: panel shown even with the flag off, no upload", r["ui"] == 1 and r["uploads"] == 0 and r["tags_visible"] >= 1)
        r = run(b, query="?fe=1", flag=True); print("preview override, flag on:", r)
        check("?fe=1 preview override: notice card then upload (as before)", r["card"] == 1 and r["uploads"] == 1)
        b.close()
finally:
    srv.terminate()
print("\nFAILS:", fails); sys.exit(1 if fails else 0)
