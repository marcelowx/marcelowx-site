/* Gathers the app's files, and only those, into cloudflare/public */
import { cpSync, rmSync, mkdirSync, writeFileSync, readFileSync, readdirSync } from "node:fs";
const at = (p) => new URL(p, import.meta.url), from = "../My website/";
rmSync(at("public"), { recursive: true, force: true }); mkdirSync(at("public/img"), { recursive: true });
for (const f of ["app", "radar/lib", "radar/fonts", "radar/borders.json", "apple-touch-icon.png", "favicon-32.png", "img/marcelo-portrait-400.webp", "img/icon-192.png", "img/icon-512.png"]) cpSync(at(from + f), at("public/" + f), { recursive: true });
/* The model maps alone, for the website: the same page with a mark on it (app.js and app.css look for data-embed). Only marcelowx.com, and its test link while a change is looked at, may show it in a frame */
const FRAMES = "https://marcelowx.com https://www.marcelowx.com https://deploy-preview-46--charming-pegasus-02f206.netlify.app";
const page = readFileSync(at("public/app/index.html"), "utf8"), marked = page.replace('<html lang="en">', '<html lang="en" data-embed>'); if (marked === page) throw Error("index.html changed: no mark for /app/embed");
writeFileSync(at("public/app/embed.html"), marked);
writeFileSync(at("public/_headers"), `/*
  X-Content-Type-Options: nosniff
  X-Frame-Options: DENY
  Referrer-Policy: strict-origin-when-cross-origin
  X-Robots-Tag: noindex
/app/sw.js
  Cache-Control: no-cache
/app/embed
  ! X-Frame-Options
  Content-Security-Policy: frame-ancestors ${FRAMES}
/app/embed.html
  ! X-Frame-Options
  Content-Security-Policy: frame-ancestors ${FRAMES}
/app/*
  Content-Security-Policy: script-src 'self'; worker-src 'self' blob:; frame-src 'none'
  Permissions-Policy: camera=(), microphone=(self), geolocation=(self)
`);
console.log(readdirSync(at("public"), { recursive: true }).length, "files");
