/* Hover personalizzato al posto del suggerimento standard del browser.
   Funziona su qualsiasi elemento con l'attributo title (anche creato dopo): il testo passa in data-tip e il title
   viene tolto, cosi' il browser non mostra il suo. Stile della PWA: bordo 1px, nessuna ombra. Non compare sui telefoni (senza hover). */
(() => {
  if (!matchMedia("(hover: hover)").matches) return; // touch: niente hover, i title restano com'erano
  const tip = document.createElement("div");
  tip.id = "tip"; tip.setAttribute("role", "tooltip"); tip.hidden = true;
  document.body.appendChild(tip);
  let cur = null, timer = 0;
  const take = (el) => { // porta il title in data-tip; senza testo visibile il nome accessibile resta nell'aria-label
    const t = el.getAttribute("title");
    if (t == null) return;
    if (t.trim()) {
      el.dataset.tip = t;
      if (!el.getAttribute("aria-label") && !el.textContent.trim() && !el.hasAttribute("aria-labelledby")) el.setAttribute("aria-label", t);
    }
    el.removeAttribute("title");
  };
  const hide = () => { clearTimeout(timer); cur = null; tip.hidden = true; };
  const place = (el) => {
    tip.textContent = el.dataset.tip; tip.hidden = false;
    const r = el.getBoundingClientRect(), w = tip.offsetWidth, h = tip.offsetHeight, pad = 6;
    let x = Math.min(Math.max(r.left + r.width / 2 - w / 2, pad), innerWidth - w - pad);
    let y = r.top - h - 6; if (y < pad) y = r.bottom + 6;
    tip.style.left = x + "px"; tip.style.top = Math.max(pad, Math.min(y, innerHeight - h - pad)) + "px";
  };
  const show = (el) => { if (cur === el) return; hide(); cur = el; timer = setTimeout(() => { if (cur === el && el.isConnected && el.dataset.tip) place(el); }, 350); };
  document.addEventListener("mouseover", (e) => {
    const el = e.target.closest && e.target.closest("[title], [data-tip]");
    if (!el || el === document.body) { if (cur && !(e.target.closest && e.target.closest("[data-tip]"))) hide(); return; }
    take(el);
    if (el.dataset.tip) show(el); else hide();
  });
  document.addEventListener("mouseout", (e) => { if (cur && !cur.contains(e.relatedTarget)) hide(); });
  const kbd = (t) => { try { return t.matches(":focus-visible"); } catch { return true; } }; // il focus dato dal mouse non mostra il suggerimento
  document.addEventListener("focusin", (e) => { const el = e.target.closest && e.target.closest("[title], [data-tip]"); if (el && kbd(e.target)) { take(el); if (el.dataset.tip) { hide(); cur = el; place(el); } } });
  document.addEventListener("focusout", hide);
  // se l'elemento sparisce dopo un ridisegno il suggerimento non resta appeso
  new MutationObserver(() => { if (cur && !cur.isConnected) hide(); }).observe(document.body, { childList: true, subtree: true });
  for (const ev of ["mousedown", "scroll", "keydown", "wheel"]) document.addEventListener(ev, hide, { capture: true, passive: true });
})();
