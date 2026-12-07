// node --test tests/health-ack-holiday.test.mjs
// Asserts the 22-Day health acknowledgement no longer names the discontinued
// 30 Days Before X-mas / holiday challenge, and that the stored hashes match
// the screen text (same method as the original Oct 18 build).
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

const BANNED = [
  "X-mas", "Xmas", "Christmas", "holiday challenge", "Holiday Challenge",
  "30 Days Before", "Reto 30 Días Antes", "navidad",
];

function screenText(lang) {
  const t = T[lang];
  const parts = [t.ackTitle, t.ackLabel, t.ack, t.title, t.lead]
    .concat(t.sections.map(([, ti, b]) => ti + "\n" + b))
    .concat([t.termsHeading])
    .concat(t.terms.map(([ti, b]) => ti + "\n" + b));
  return parts.join("\n\n");
}

assert.equal(version, "hs-2026-12-07.1");
assert.match(assets[0], /^health-ack-34614082\.js$/);

const expectedLead = {
  en: "This applies to every app from Coach Salim Heyaime LLC: the 22-Day 7-Minute Workout, Doing a 5K, the 30-Day Whole Food Plan, the 75-day apps (75 Adaptive and 75 All-In). Please read it before you start.",
  es: "Esto aplica a todas las apps de Coach Salim Heyaime LLC: 22-Day 7-Minute Workout, Doing a 5K, 30-Day Whole Food Plan, las apps de 75 días (75 Adaptive y 75 All-In). Léelo antes de empezar.",
};

for (const lang of ["en", "es"]) {
  assert.equal(T[lang].lead, expectedLead[lang], `lead ${lang}`);
  const hash = createHash("sha256").update(screenText(lang)).digest("hex");
  assert.equal(hash, T[lang].hash, `ack hash ${lang}`);
  for (const term of BANNED) {
    assert.ok(!new RegExp(term, "i").test(JSON.stringify(T[lang])), `banned "${term}" in ${lang}`);
  }
  assert.ok(!/[\u2013\u2014]/.test(T[lang].lead), `no em or en dash in ${lang} lead`);
}

// Script tags and the service worker point at the new hashed file.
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
  assert.ok(!t.includes("health-ack-bd56a9e3"), `old filename still in ${p}`);
  assert.ok(t.includes("health-ack-34614082.js"), `new filename missing in ${p}`);
}
assert.ok(refs.length >= 40, `too few refs: ${refs.length}`);
