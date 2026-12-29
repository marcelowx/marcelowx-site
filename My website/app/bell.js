/* Phone alerts, the phone's side: permission, this phone's push address, and telling the server what to watch */
export const installed = () => navigator.standalone === true || matchMedia("(display-mode: standalone)").matches;
export const apple = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
export const can = () => "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
export const state = () => (apple() && !installed() ? "install" : !can() ? "old" : Notification.permission === "denied" ? "blocked" : "ready");
const post = async (what, d) => { const r = await fetch("/api/push/" + what, { method: "POST", body: JSON.stringify(d), signal: AbortSignal.timeout(15e3) }); if (!r.ok) throw Error((await r.json().catch(() => ({}))).error || r.status); return r.json(); };
const bytes = (s) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0)), same = (a, b) => a && a.byteLength === b.length && new Uint8Array(a).every((v, i) => v === b[i]);
const worker = async () => { await navigator.serviceWorker.register("/app/sw.js", { scope: "/app/" }); return navigator.serviceWorker.ready; };
export const sub = async () => (can() ? (await (await navigator.serviceWorker.getRegistration("/app/"))?.pushManager.getSubscription()) || null : null);
export async function on(d) { // d: { lang, kinds, places }. Must start from a tap
  if ((await Notification.requestPermission()) !== "granted") throw Error("denied"); return keep(d);
}
export async function keep(d) {
  const reg = await worker(), { key } = await (await fetch("/api/push/key", { signal: AbortSignal.timeout(15e3) })).json(), k = bytes(key); let s = await reg.pushManager.getSubscription();
  if (s && s.options.applicationServerKey && !same(s.options.applicationServerKey, k)) { await s.unsubscribe(); s = null; }
  s ||= await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: k });
  return post("save", { endpoint: s.endpoint, sub: s.toJSON(), ...d });
}
export async function off() { const s = await sub(); if (!s) return; await post("stop", { endpoint: s.endpoint }); await s.unsubscribe(); } // the server forgets first; if it can't be reached, nothing changes and it can be tried again
export async function test() { const s = await sub(); if (!s) throw Error("unknown"); return post("test", { endpoint: s.endpoint }); }
export const seen = async () => (await fetch("/api/push/state", { cache: "no-store", signal: AbortSignal.timeout(1e4) })).json();
