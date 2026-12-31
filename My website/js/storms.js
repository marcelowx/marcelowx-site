/* Hurricanes near your town (/hurricanes-near-you/, /es/huracanes-cerca/). Data: /data/storms.json, tools/storm_tracks.py */
(async () => {
  const root = document.getElementById("storms-near");
  if (!root) return;
  const ES = document.documentElement.lang === "es", $ = (s) => root.querySelector(s), SVG = "http://www.w3.org/2000/svg";
  const L = ES
    ? { sum: (n, h, t, m) => `<strong>${n}</strong> ${n === 1 ? "tormenta" : "tormentas"} a ${m} millas o menos de ${t}${h === null ? "" : `, y <strong>${h}</strong> ${h === 1 ? "era huracán" : "eran huracanes"} en ese momento`}.`, sumH: (n, t, m) => `<strong>${n}</strong> ${n === 1 ? "huracán" : "huracanes"} a ${m} millas o menos de ${t}.`,
        none: "Ninguna con estas opciones. Prueba con más millas.", last: "El más reciente", strong: "El más fuerte", close: "El más cercano", mi: "mi", over: "a menos de 1 mi",
        ts: "Tormenta tropical", cat: (c) => `Huracán categoría ${c}`, noTS: "Tormenta sin nombre", noHU: "Huracán sin nombre", more: (n) => `Ver las ${n} tormentas`, moreH: (n) => `Ver los ${n} huracanes`,
        all: "Todas las trayectorias. Toca una tormenta de la lista para verla sola.", back: "Ver todas", share: "📲 Compartir en WhatsApp", down: "Los datos no cargaron. Revisa tu conexión y vuelve a intentarlo.", short: "TT", page: "Busca tu pueblo" }
    : { sum: (n, h, t, m) => `<strong>${n}</strong> ${n === 1 ? "storm" : "storms"} within ${m} miles of ${t}${h === null ? "" : `, and <strong>${h}</strong> ${h === 1 ? "was a hurricane" : "were hurricanes"} at that moment`}.`, sumH: (n, t, m) => `<strong>${n}</strong> ${n === 1 ? "hurricane" : "hurricanes"} within ${m} miles of ${t}.`,
        none: "None with these choices. Try more miles.", last: "Most recent", strong: "Strongest", close: "Closest", mi: "mi", over: "less than 1 mi",
        ts: "Tropical storm", cat: (c) => `Category ${c} hurricane`, noTS: "Unnamed storm", noHU: "Unnamed hurricane", more: (n) => `See all ${n} storms`, moreH: (n) => `See all ${n} hurricanes`,
        all: "All the paths. Tap a storm in the list to see it alone.", back: "Show all", share: "📲 Share on WhatsApp", down: "The data didn't load. Check your connection and try again.", short: "TS", page: "Find your town" };
  const NAMES_ES = { Maria: "María", Jose: "José", Cesar: "César" }, FIRST = 12;
  const mph = (kt) => Math.round((kt * 1.15078) / 5) * 5; // rounded to 5, as the Hurricane Center does
  const cat = (kt) => { const m = mph(kt); return m >= 157 ? 5 : m >= 130 ? 4 : m >= 111 ? 3 : m >= 96 ? 2 : m >= 74 ? 1 : 0; }; // from the speed shown, so the two always agree
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
  const draw = (tag, at) => { const e = document.createElementNS(SVG, tag); for (const k in at) e.setAttribute(k, at[k]); return e; };
  const day = (iso, how) => new Intl.DateTimeFormat(ES ? "es-US" : "en-US", { timeZone: "UTC", ...how }).format(new Date(iso + "T12:00:00Z"));

  const town = $("#hn-town"), only = $("#hn-only"), far = root.querySelectorAll(".hn-far button"), svg = $("svg"), list = $(".hn-list"), more = $(".hn-more");
  let data, chosen = null, full = false;
  try {
    const r = await fetch(root.dataset.src);
    if (!r.ok) throw Error(r.status);
    data = await r.json();
  } catch (e) { console.warn("Storms:", e); $(".hn-sum").textContent = L.down; return; }

  const slug = (s) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/ /g, "-");
  const wanted = location.hash.slice(1), match = [...town.options].find((o) => slug(o.textContent) === wanted);
  if (match) town.value = match.value;

  function render() {
    const [area, name] = town.value.split(":"), A = data.areas[area], T = A.towns.find((t) => t.name === name);
    const miles = +root.querySelector('.hn-far [aria-pressed="true"]').value;
    const rows = T.near.filter((n) => n[1] <= miles).map(([id, mi, when, kt]) => {
      const s = A.storms[id], c = cat(kt), own = s.name && (ES && NAMES_ES[s.name] ? NAMES_ES[s.name] : s.name);
      return { id, mi, when, kt, c, path: s.at, name: own ? own + (s.saint ? ` (${s.saint})` : "") : s.saint || (c ? L.noHU : L.noTS) };
    }).filter((r) => !only.checked || r.c);
    if (!rows.some((r) => r.id === chosen)) chosen = null;
    const shown = L[only.checked ? "sumH" : "sum"];
    $(".hn-sum").innerHTML = only.checked ? shown(rows.length, name, miles) : shown(rows.length, rows.filter((r) => r.c).length, name, miles); // numbers and names from the page's own list

    const pick = (better) => rows.reduce((a, b) => (better(b, a) ? b : a), rows[0]);
    $(".hn-cards").replaceChildren(...(rows.length ? [[L.last, rows[0]], [L.strong, pick((b, a) => b.kt > a.kt)], [L.close, pick((b, a) => b.mi < a.mi)]] : []).map(([title, r]) => {
      const b = el("button", "hn-card"); b.type = "button";
      b.append(el("small", "", title), el("strong", "", r.name), el("span", "", `${r.when.slice(0, 4)} · ${mph(r.kt)} mph · ${r.mi ? r.mi + " " + L.mi : L.over}`));
      b.onclick = () => choose(r.id, true);
      return b;
    }));

    // Map
    let g;
    svg.querySelectorAll("[data-area]").forEach((x) => { x.toggleAttribute("hidden", x.dataset.area !== area); if (x.dataset.area === area) g = x.dataset; });
    svg.setAttribute("viewBox", `0 0 1000 ${g.h}`);
    const X = (lon) => (lon - A.box[0]) * g.kx, Y = (lat) => (A.box[3] - lat) * g.ky;
    const order = [...rows].sort((a, b) => a.kt - b.kt), one = rows.find((r) => r.id === chosen);
    if (one) order.push(...order.splice(order.indexOf(one), 1));
    $(".hn-paths").replaceChildren(...order.map((r) => {
      const p = draw("g", { class: one ? (r === one ? "is-on" : "is-off") : "" });
      for (let i = 1; i < r.path.length; i++) {
        const [a, b] = [r.path[i - 1], r.path[i]];
        p.append(draw("line", { x1: X(a[0]).toFixed(1), y1: Y(a[1]).toFixed(1), x2: X(b[0]).toFixed(1), y2: Y(b[1]).toFixed(1), class: b[2] >= 34 ? "hn-c" + cat(b[2]) : "hn-weak" }));
      }
      return p;
    }));
    const x = X(T.lon), y = Y(T.lat), ring = (miles / 69.09) * g.ky, left = x > 700;
    const label = draw("text", { x: x + (left ? -18 : 18), y: y - 14, "text-anchor": left ? "end" : "start" }); label.textContent = name;
    $(".hn-spot").replaceChildren(draw("circle", { cx: x, cy: y, r: ring, class: "hn-ring" }), draw("circle", { cx: x, cy: y, r: 8, class: "hn-dot" }), label);
    const now = $(".hn-now");
    now.replaceChildren(one ? `${one.name}, ${one.when.slice(0, 4)} ` : L.all);
    if (one) { const b = el("button", "", L.back); b.type = "button"; b.onclick = () => choose(null); now.append(b); }

    // List
    const some = full ? rows : rows.slice(0, FIRST);
    if (one && !some.includes(one)) some.push(one);
    list.replaceChildren(...(rows.length ? some : []).map((r) => {
      const li = el("li"), b = el("button"); b.type = "button"; b.setAttribute("aria-pressed", String(r.id === chosen));
      const badge = el("i", "hn-c" + r.c, r.c || L.short); badge.setAttribute("aria-hidden", "true");
      const who = el("span", "hn-who"); who.append(el("strong", "", r.name), el("small", "", day(r.when, { year: "numeric", month: "long", day: "numeric" })));
      const what = el("span", "hn-what"); what.append(el("span", "", `${mph(r.kt)} mph · ${r.mi ? r.mi + " " + L.mi : L.over}`), el("small", "", r.c ? L.cat(r.c) : L.ts));
      b.append(badge, who, what); b.onclick = () => choose(r.id === chosen ? null : r.id, true);
      li.append(b); return li;
    }));
    if (!rows.length) list.append(el("li", "fc-note", L.none));
    more.replaceChildren();
    if (!full && rows.length > FIRST) { const b = el("button", "button secondary", (only.checked ? L.moreH : L.more)(rows.length)); b.type = "button"; b.onclick = () => { full = true; render(); list.querySelectorAll("button")[FIRST].focus(); }; more.append(b); }
    if (rows.length) {
      const a = el("a", "wa-share", L.share), page = `https://marcelowx.com${location.pathname}#${slug(name)}`, top = pick((b, c) => b.kt > c.kt), said = el("p");
      said.innerHTML = $(".hn-sum").innerHTML;
      a.target = "_blank"; a.rel = "noopener";
      a.href = "https://wa.me/?text=" + encodeURIComponent([`🌀 *${name}, 1851–${data.edition.slice(-4)}*`, said.textContent, `${L.strong}: ${top.name}, ${top.when.slice(0, 4)}, ${mph(top.kt)} mph.`, `${L.page}: ${page}`].join("\n\n"));
      more.append(" ", a);
    }
  }
  function choose(id, look) {
    chosen = id; render();
    if (look && id) $(".hn-map").scrollIntoView({ block: "center", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }
  town.onchange = () => { chosen = null; full = false; history.replaceState(null, "", "#" + slug(town.value.split(":")[1])); render(); };
  only.onchange = () => { full = false; render(); };
  far.forEach((b) => (b.onclick = () => { far.forEach((x) => x.setAttribute("aria-pressed", String(x === b))); full = false; render(); }));
  render();
})();
