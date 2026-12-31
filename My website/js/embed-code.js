/* The page that gives the code of the forecast box (tools/widget.py) */
(() => {
  const root = document.getElementById("free-forecast");
  if (!root) return;
  const ES = document.documentElement.lang === "es", box = root.querySelector("textarea"), said = root.querySelector("[role=status]"), show = root.querySelector(".wg-show");
  const pick = (n) => root.querySelector(`select[name=${n}]`);
  const make = () => {
    const lang = pick("lang").value, size = pick("size").value, place = pick("place"), [w, h] = size === "wide" ? [900, 270] : [340, 520]; // the same sizes as in tools/widget.py
    const title = `${lang === "es" ? "Pronóstico de 7 días" : "7-day forecast"}: ${place.selectedOptions[0].textContent}, MarceloWXTV`;
    const code = `<iframe src="https://marcelowx.com/embed/?place=${place.value}&amp;lang=${lang}&amp;size=${size}&amp;look=${pick("look").value}" title="${title}" style="width:100%;max-width:${w}px;height:${h}px;border:0;border-radius:12px" loading="lazy"></iframe>`;
    box.value = code; said.textContent = ""; root.classList.toggle("is-wide", size === "wide");
    show.innerHTML = code.replace("https://marcelowx.com", "").replace(' loading="lazy"', "");
  };
  root.querySelectorAll("select").forEach((s) => s.addEventListener("change", make));
  root.querySelector(".wg-copy button").addEventListener("click", async () => {
    try { await navigator.clipboard.writeText(box.value); } catch (_) { box.focus(); box.select(); if (!document.execCommand("copy")) { said.textContent = ES ? "Selecciona el código y cópialo." : "Select the code and copy it."; return; } }
    said.textContent = ES ? "✓ ¡Copiado!" : "✓ Copied!";
  });
  make(); // browsers can remember earlier choices
})();
