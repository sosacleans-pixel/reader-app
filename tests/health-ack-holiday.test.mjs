// node --test tests/health-ack-holiday.test.mjs
// The 22-Day acknowledgement text (EN/ES) matches the live site file
// js/health-ack.js (hs-2026-12-01.2), including the 10K and 5K to Half
// Marathon sections, with no leftover holiday-challenge name. Hashes use
// the site's JSON.stringify SHA-256 method. ACTM_BASE must be unset.
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { createHash } from "node:crypto";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const assets = readdirSync(join(root, "assets")).filter((f) => /^health-ack-[0-9a-f]+\.js$/.test(f));
assert.equal(assets.length, 1, `expected one health-ack file, got ${assets}`);
const file = join(root, "assets", assets[0]);
const src = readFileSync(file, "utf8");
const version = src.match(/var VERSION = "([^"]+)"/)[1];
const T = JSON.parse(src.match(/var T = (\{.*\});\n/)[1]);
const links = src.match(/var LINKS = \{ safety: "([^"]+)", terms: "([^"]+)" \}/);

const BANNED = [
  "X-mas", "Xmas", "Christmas", "holiday challenge", "Holiday Challenge",
  "30 Days Before", "Reto 30 Días Antes", "navidad",
];

const expectedLead = {
  en: "This applies to every app from Coach Salim Heyaime LLC: the 22-Day 7-Minute Workout, the A Challenge to Move running plans (Walk to 5K, 5K Faster and 10K), 5K to Half Marathon, the 30-Day Whole Food Plan and the 75-day apps (75 Adaptive and 75 All-In). Please read it before you start.",
  es: "Esto aplica a todas las apps de Coach Salim Heyaime LLC: 22-Day 7-Minute Workout, los planes para correr de A Challenge to Move (Walk to 5K, 5K Faster y 10K), 5K to Half Marathon, 30-Day Whole Food Plan y las apps de 75 días (75 Adaptive y 75 All-In). Léelo antes de empezar.",
};

const expectedHash = {
  en: "5f983697b8a741b5772b8047793eea6c8e3022abe840c31536d636ae23931420",
  es: "9019710808906b950c2aa12e41ffbb091fff79ea0410a84dd307effc0d131890",
};

assert.equal(version, "hs-2026-12-01.2");
assert.equal(assets[0], "health-ack-edfbe9dc.js");
assert.match(src, /Same text in every app and on the site/);
assert.deepEqual(links.slice(1), [
  "https://achallengetomove.com/health-safety/",
  "https://achallengetomove.com/purchase-terms/",
]);
assert.match(src, /String\(b\)\.split\("\\n\\n"\)/);

for (const lang of ["en", "es"]) {
  assert.equal(T[lang].lead, expectedLead[lang], `lead ${lang}`);
  const ids = T[lang].sections.map((x) => x[0]);
  assert.deepEqual(ids, ["wellness", "adults", "doctor", "stop", "10k", "5k-half", "space", "results"], `sections ${lang}`);
  const half = T[lang].sections.find((x) => x[0] === "5k-half");
  assert.equal(half[1], "5K to Half Marathon");
  assert.equal(half[2].split("\n\n").length, 5, `half paragraphs ${lang}`);
  const ten = T[lang].sections.find((x) => x[0] === "10k");
  assert.ok(ten[1] === "The 10K level" || ten[1] === "El nivel de 10K", `10K title ${lang}`);
  const rest = Object.fromEntries(Object.entries(T[lang]).filter(([k]) => k !== "hash"));
  const hash = createHash("sha256").update(JSON.stringify(rest)).digest("hex");
  assert.equal(hash, T[lang].hash, `ack hash ${lang}`);
  assert.equal(T[lang].hash, expectedHash[lang], `stored hash matches the site ${lang}`);
  for (const term of BANNED) {
    assert.ok(!new RegExp(term, "i").test(JSON.stringify(T[lang])), `banned "${term}" in ${lang}`);
  }
  const all = JSON.stringify(T[lang]);
  assert.ok(!/[\u2013\u2014]/.test(all), `no em or en dash in ${lang}`);
}

const refs = [];
function walk(dir) {
  for (const name of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, name.name);
    if (name.isDirectory()) {
      if (name.name === "tests" || name.name === ".git") continue;
      walk(p);
    } else if (/\.(html|js)$/.test(name.name) && name.name !== assets[0]) {
      const t = readFileSync(p, "utf8");
      if (t.includes("health-ack-")) refs.push(p);
    }
  }
}
walk(root);
for (const p of refs) {
  const t = readFileSync(p, "utf8");
  assert.ok(!t.includes("health-ack-bd56a9e3"), `retired filename still in ${p}`);
  assert.ok(!t.includes("health-ack-34614082"), `prior draft filename still in ${p}`);
  assert.ok(t.includes("health-ack-edfbe9dc.js"), `new filename missing in ${p}`);
}
assert.ok(refs.length >= 40, `too few refs: ${refs.length}`);
