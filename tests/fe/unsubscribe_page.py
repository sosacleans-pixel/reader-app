# Real-browser check of /unsubscribe/ (Python Playwright + system Chrome). Run from the app folder: python3 tests/fe/unsubscribe_page.py
import json, subprocess, sys, time
from playwright.sync_api import sync_playwright
srv = subprocess.Popen([sys.executable, "-m", "http.server", "8847", "--bind", "127.0.0.1"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1)
B = "http://127.0.0.1:8847/unsubscribe/"
packs = {l: json.load(open(f"assets/fe-copy.{l}.json"))["in_app"]["unsubscribe_done"] for l in ("en", "es")}
fails = []
def check(name, ok):
    print(("PASS " if ok else "FAIL ") + name); (not ok) and fails.append(name)
try:
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
        pg = b.new_page(viewport={"width": 390, "height": 800}, device_scale_factor=2)
        posts = []
        pg.on("request", lambda r: posts.append(r.method + " " + r.url) if r.method == "POST" else None)
        for l in ("en", "es"):
            pg.goto(f"{B}?done=1&lang={l}"); pg.wait_for_function("document.getElementById('msg').textContent.length>0")
            check(f"done page shows the {l} unsubscribe_done text exactly", pg.inner_text("#msg") == packs[l])
            check(f"{l}: html lang set", pg.evaluate("document.documentElement.lang") == l)
            check(f"{l}: no form on the done page", pg.is_hidden("#form"))
            pg.screenshot(path=f"/workspace/streak-engine/shots/unsub-done-{l}-390.png")
        pg.goto(B + "?u=11111111-1111-1111-1111-111111111111&t=abc&lang=es"); pg.wait_for_function("!document.getElementById('form').hidden")
        check("GET with u and t shows a button and posts nothing", pg.is_visible("#btn") and not posts)
        check("form posts to fe-unsubscribe with u, t and lang", pg.evaluate("[form.action, form.elements.u.value, form.elements.t.value, form.elements.lang.value]") == ["https://olncfwohfpgpmygxjpcm.supabase.co/functions/v1/fe-unsubscribe", "11111111-1111-1111-1111-111111111111", "abc", "es"])
        pg.screenshot(path="/workspace/streak-engine/shots/unsub-confirm-es-390.png")
        for l, want in (("es", "Dejar de recibir recordatorios por correo"), ("en", "Unsubscribe from reminder emails")):
            pg.goto(B + "?u=11111111-1111-1111-1111-111111111111&t=abc&lang=" + l); pg.wait_for_function("!document.getElementById('form').hidden")
            check(f"{l}: button uses the pack text (interim ES, Attorney R5)", pg.inner_text("#btn") == want)
        for l, want in (("es", "No pudimos terminar. Escríbenos a coachsalimheyaime@gmail.com y te daremos de baja de los recordatorios."), ("en", "We could not finish that. Email coachsalimheyaime@gmail.com and we will unsubscribe you.")):
            pg.goto(B + "?error=server&lang=" + l); pg.wait_for_function("document.getElementById('msg').textContent.length>0")
            check(f"{l}: error uses the pack text (interim ES)", pg.inner_text("#msg") == want)
        pg.goto(B + "?error=server&lang=en"); pg.wait_for_function("document.getElementById('msg').textContent.length>0")
        check("error page shows the fallback text", "coachsalimheyaime@gmail.com" in pg.inner_text("#msg"))
        pg.goto(B); pg.wait_for_timeout(400); check("no params: nothing to confirm", pg.is_hidden("#form") and pg.inner_text("#msg") == "")
        b.close()
finally:
    srv.terminate()
sys.exit(1 if fails else 0)
