/* Gathers the app's files, and only those, into cloudflare/public */
import { cpSync, rmSync, mkdirSync, writeFileSync, readdirSync } from "node:fs";
const at = (p) => new URL(p, import.meta.url), from = "../My website/";
rmSync(at("public"), { recursive: true, force: true }); mkdirSync(at("public/img"), { recursive: true });
for (const f of ["app", "radar/lib", "radar/fonts", "radar/borders.json", "apple-touch-icon.png", "favicon-32.png", "img/marcelo-portrait-400.webp", "img/icon-192.png", "img/icon-512.png"]) cpSync(at(from + f), at("public/" + f), { recursive: true });
writeFileSync(at("public/_headers"), `/*
  X-Content-Type-Options: nosniff
  X-Frame-Options: DENY
  Referrer-Policy: strict-origin-when-cross-origin
  X-Robots-Tag: noindex
/app/sw.js
  Cache-Control: no-cache
/app/*
  Content-Security-Policy: script-src 'self'; worker-src 'self' blob:; frame-src 'none'
  Permissions-Policy: camera=(), microphone=(self), geolocation=(self)
`);
console.log(readdirSync(at("public"), { recursive: true }).length, "files");
