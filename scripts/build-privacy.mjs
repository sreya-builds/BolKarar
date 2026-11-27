import { readFileSync, mkdirSync, writeFileSync } from "node:fs";
const p = JSON.parse(
  readFileSync(new URL("../lib/privacy.json", import.meta.url), "utf8"),
);
const escape = (s) =>
  s
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
mkdirSync("dist-firebase/privacy", { recursive: true });
writeFileSync(
  "dist-firebase/privacy/index.html",
  `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Privacy Policy — BolKarar</title><meta name="description" content="How BolKarar handles voice, AI and work records."><meta property="og:title" content="Privacy Policy — BolKarar"><meta property="og:description" content="How BolKarar handles voice, AI and work records."><meta name="twitter:card" content="summary"><style>body{font:15px/1.75 Arial,sans-serif;color:#193c34;background:#f4f3eb;margin:0}main{max-width:740px;margin:auto;padding:32px 24px 64px}h1{font:44px/1.1 Georgia,serif;margin:36px 0 24px}h2{font-size:20px;margin-top:28px}a{color:#234f40}.muted{color:#6b746d;font-size:13px}</style></head><body><main><a href="/">← Back to BolKarar</a><h1>Privacy Policy</h1><p class="muted">Updated ${escape(p.updated)} · Prototype</p><p>${escape(p.intro)}</p>${p.sections.map((s) => `<section><h2>${escape(s.title)}</h2><p>${escape(s.text)}</p></section>`).join("")}<a href="https://policies.google.com/privacy" rel="noreferrer" target="_blank">Google Privacy Policy</a></main></body></html>`,
);
console.log("Generated standalone /privacy policy from lib/privacy.json.");
