/* 22-Day app: reads Coach Fit's copy packs (EN and ES) for the Follow-Up Engine preview. PREVIEW ONLY.
 * The packs are copies of reader-app-backend supabase/functions/_shared/fe-copy.{en,es}.json (status: PROPOSED, pending Attorney review). */
import EN from "./fe-copy.en.json" with { type: "json" };
import ES from "./fe-copy.es.json" with { type: "json" };
import { normLang, text, slotLabel, renderReminder, fillTokens } from "./fe-copy.js";

export const pack = (lang) => (normLang(lang) === "es" ? ES : EN);
/** settings.<key> filled; "" if missing so a screen never shows "undefined". */
export const S = (lang, key, vars) => text(pack(lang), "settings", key, vars) ?? "";
export const IN = (lang, key, vars) => text(pack(lang), "in_app", key, vars) ?? "";
export const REM = (lang, id, part, vars) => { const r = renderReminder(pack(lang), id, vars, { preview: true }); return r ? r[part] : ""; };
export const slot = (lang, id) => slotLabel(pack(lang), id) ?? String(id ?? "");
export { normLang, fillTokens };

/** The language the person uses: ?lang=es|en in the URL, else the language of the health acknowledgement saved on this device, else English. */
export function detectLang(storage = globalThis.localStorage, search = globalThis.location?.search ?? "") {
  const q = new URLSearchParams(search).get("lang");
  if (q === "en" || q === "es") return q;
  try { for (const k of Object.keys(storage)) if (k.startsWith("actm.healthAck.")) { const l = JSON.parse(storage.getItem(k))?.lang; if (l === "es") return "es"; } } catch { /* ignore */ }
  return "en";
}
