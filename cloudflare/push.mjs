/* Web push: the encryption (RFC 8291), the signature (RFC 8292), and the words of each phone alert */
const T = new TextEncoder();
export const b64 = (b) => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
export const raw = (s) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
const join = (...a) => { const o = new Uint8Array(a.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of a) { o.set(x, i); i += x.length; } return o; };
const P256 = { name: "ECDH", namedCurve: "P-256" };
async function hkdf(salt, key, info, bytes) { const k = await crypto.subtle.importKey("raw", key, "HKDF", false, ["deriveBits"]); return new Uint8Array(await crypto.subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt, info }, k, bytes * 8)); }
export async function seal(text, p256dh, auth, pair, salt = crypto.getRandomValues(new Uint8Array(16))) { // only that phone can open the result
  pair ||= await crypto.subtle.generateKey(P256, true, ["deriveBits"]);
  const theirs = raw(p256dh), mine = new Uint8Array(await crypto.subtle.exportKey("raw", pair.publicKey)), shared = new Uint8Array(await crypto.subtle.deriveBits({ name: "ECDH", public: await crypto.subtle.importKey("raw", theirs, P256, false, []) }, pair.privateKey, 256));
  const ikm = await hkdf(raw(auth), shared, join(T.encode("WebPush: info\0"), theirs, mine), 32), key = await hkdf(salt, ikm, T.encode("Content-Encoding: aes128gcm\0"), 16), nonce = await hkdf(salt, ikm, T.encode("Content-Encoding: nonce\0"), 12);
  const body = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv: nonce }, await crypto.subtle.importKey("raw", key, "AES-GCM", false, ["encrypt"]), join(T.encode(text), new Uint8Array([2]))));
  return join(salt, new Uint8Array([0, 0, 16, 0, mine.length]), mine, body);
}
export const newKeys = async () => { const k = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]); return { jwk: await crypto.subtle.exportKey("jwk", k.privateKey), pub: b64(await crypto.subtle.exportKey("raw", k.publicKey)) }; };
export async function signed(keys, endpoint, now = Date.now()) {
  const part = (o) => b64(T.encode(JSON.stringify(o))), head = part({ typ: "JWT", alg: "ES256" }) + "." + part({ aud: new URL(endpoint).origin, exp: Math.floor(now / 1e3) + 6 * 3600, sub: "https://marcelowx.com" });
  const k = await crypto.subtle.importKey("jwk", keys.jwk, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]); return `vapid t=${head}.${b64(await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, k, T.encode(head)))}, k=${keys.pub}`;
}
export async function send(keys, sub, message, ttl) { // -> the push service's answer: 201 sent, 404 or 410 that phone turned it off
  const r = await fetch(sub.endpoint, { method: "POST", redirect: "manual", signal: AbortSignal.timeout(1e4), headers: { TTL: String(Math.max(60, Math.round(ttl))), Urgency: "high", "Content-Encoding": "aes128gcm", "Content-Type": "application/octet-stream", Authorization: await signed(keys, sub.endpoint) }, body: await seal(JSON.stringify(message), sub.keys.p256dh, sub.keys.auth) });
  if (r.status > 299) console.warn("push", r.status, (await r.text()).slice(0, 200)); else await r.body?.cancel(); return r.status;
}
/* Only the real push services of Apple, Google, Mozilla and Microsoft */
export const known = (u) => { try { const { protocol, hostname: h, port } = new URL(u); return protocol === "https:" && !port && (h === "web.push.apple.com" || h.endsWith(".push.apple.com") || h === "fcm.googleapis.com" || h === "updates.push.services.mozilla.com" || h.endsWith(".notify.windows.com")); } catch { return false; } };

/* What each kind of alert covers */
export const KINDS = { tornado: ["Tornado Warning", "Extreme Wind Warning"], flood: ["Flash Flood Warning"], storm: ["Severe Thunderstorm Warning"], tropical: ["Hurricane Warning", "Tropical Storm Warning", "Storm Surge Warning"] };
const SAY = {
  "Tornado Warning": ["Take shelter now: a small inside room on the lowest floor, away from windows.", "Aviso de tornado", "Busca refugio ahora: un cuarto interior del piso más bajo, lejos de las ventanas."],
  "Extreme Wind Warning": ["Take shelter now: a small inside room, away from windows.", "Aviso de viento extremo", "Busca refugio ahora: un cuarto interior, lejos de las ventanas."],
  "Flash Flood Warning": ["Move to higher ground. Never drive or walk into flood water.", "Aviso de inundaciones repentinas", "Muévete a un lugar alto. Nunca conduzcas ni camines por agua de inundación."],
  "Severe Thunderstorm Warning": ["Go inside and stay away from windows.", "Aviso de tormenta eléctrica severa", "Entra a un lugar seguro y aléjate de las ventanas."],
  "Hurricane Warning": ["Finish getting ready now and follow your local officials.", "Aviso de huracán", "Termina de prepararte ahora y sigue a las autoridades locales."],
  "Tropical Storm Warning": ["Finish getting ready now and follow your local officials.", "Aviso de tormenta tropical", "Termina de prepararte ahora y sigue a las autoridades locales."],
  "Storm Surge Warning": ["The sea can flood the coast. If you're told to leave, leave right away.", "Aviso de marejada ciclónica", "El mar puede inundar la costa. Si te ordenan salir, sal de inmediato."],
};
const DAYS = [["Sunday", "domingo"], ["Monday", "lunes"], ["Tuesday", "martes"], ["Wednesday", "miércoles"], ["Thursday", "jueves"], ["Friday", "viernes"], ["Saturday", "sábado"]];
export function until(iso, es, now = Date.now()) { // the alert's own local time, "2026-12-28T20:45:00-06:00"
  const m = /^(\d{4}-\d\d-\d\d)T(\d\d):(\d\d)(?::\d\d)?([+-]\d\d):?(\d\d)$/.exec(iso || ""); if (!m) return "";
  const off = (+m[4] * 60 + Math.sign(+m[4] || 1) * +m[5]) * 6e4, today = new Date(now + off).toISOString().slice(0, 10), h = +m[2], clock = `${h % 12 || 12}:${m[3]} ${es ? (h < 12 ? "a.m." : "p.m.") : h < 12 ? "AM" : "PM"}`, d = DAYS[new Date(m[1] + "T12:00:00Z").getUTCDay()];
  return today === m[1] ? clock : es ? `el ${d[1]} a la${h % 12 === 1 ? "" : "s"} ${clock}` : `${d[0]} ${clock}`;
}
/* The warnings in one place's answer that deserve a notification. "key" stays the same when a warning is only updated, so nobody is told twice; an emergency is told again */
export function wanted(j, kinds, now = Date.now()) {
  const events = new Set(kinds.flatMap((k) => KINDS[k] || [])), out = new Map();
  for (const { properties: p } of j.features) {
    const ends = p.ends || p.expires; if (!events.has(p.event) || p.status !== "Actual" || p.messageType === "Cancel" || !(Date.parse(ends) > now)) continue;
    const v = /\/O\.([A-Z]{3})\.(\w{4})\.(\w\w)\.(\w)\.(\d{4})\.(\d\d)?/.exec(p.parameters?.VTEC?.[0] || ""); if (v && /CAN|EXP|UPG/.test(v[1])) continue;
    const top = /CATASTROPHIC/i.test([p.parameters?.tornadoDamageThreat, p.parameters?.flashFloodDamageThreat].flat().join()), key = (v ? v.slice(2, 6).join(".") : p.id); if (!out.has(key) || (top && !out.get(key).top)) out.set(key, { key, event: p.event, ends, said: p.ends, top });
  }
  return [...out.values()].sort((a, b) => Object.keys(SAY).indexOf(a.event) - Object.keys(SAY).indexOf(b.event));
}
export function message(a, place, lang, origin, now = Date.now()) {
  const es = lang === "es", s = SAY[a.event], name = a.top ? (a.event[0] === "T" ? (es ? "EMERGENCIA POR TORNADO" : "TORNADO EMERGENCY") : es ? "EMERGENCIA POR INUNDACIONES REPENTINAS" : "FLASH FLOOD EMERGENCY") : es ? s[1] : a.event, t = until(a.said, es, now); // hurricane warnings often have no end time yet
  return { web_push: 8030, notification: { title: `${name}: ${place.name}`, body: `${t ? `${es ? "Hasta" : "Until"} ${t}${t.endsWith(".") ? "" : "."} ` : ""}${es ? s[2] : s[0]}`, lang: es ? "es" : "en", dir: "ltr", tag: `${place.id}-${a.key}${a.top ? "-E" : ""}`, navigate: `${origin}/app/#alerts=${place.id}`, silent: false } };
}
export const trial = (lang, origin) => ({ web_push: 8030, notification: { title: lang === "es" ? "Prueba: tus alertas funcionan" : "Test: your alerts are working", body: lang === "es" ? "No hay peligro. Así te llegará un aviso de MarceloWXTV." : "There's no danger. This is how a MarceloWXTV warning will reach you.", lang, dir: "ltr", tag: "test", navigate: origin + "/app/#alerts", silent: false } });
