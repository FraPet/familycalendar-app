/* Manuale in breve: schede con una piccola animazione (solo CSS, manual.css) e una o due righe di testo.
   Si apre dal menu (ingranaggio > Aiuto > Manuale) o da #manuale; al primo accesso si apre da solo una volta.
   Le animazioni sono finte schermate dell'app ridotte all'essenziale: niente immagini, niente video da scaricare. */
(() => {
  const SV = (d, w = 14) => `<svg viewBox="0 0 24 24" width="${w}" height="${w}" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="square" aria-hidden="true">${d}</svg>`;
  const TAP = '<i class="mn-tap"></i>';
  const HOME = SV('<path d="M4 11l8-7 8 7M6 10v10h12V10"/>'), OFFICE = SV('<path d="M5 20V4h10v16M15 9h4v11M9 8h2M9 12h2M9 16h2M3 20h18"/>');
  const GEAR = SV('<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1"/>');
  const CHECK = SV('<path d="M4 12l5 5L20 6"/>'), FLAG = SV('<path d="M6 21V4h11l-2 4 2 4H6"/>');

  // ogni scheda: titolo breve, scena animata, una o due righe
  const SLIDES = [
    { t: t("manual.0.t"), scene: `<div class="mn-logo"><img class="lg-c" src="logo-chiaro.svg" alt=""><img class="lg-s" src="logo-scuro.svg" alt=""></div>`,
      d: t("manual.0.d") },
    { t: t("manual.1.t"), scene: `<div class="mn-grid">
        <div class="mn-col"><b class="mn-ev o-f" style="top:14%;height:22%">${t("manual.s.dentist")}</b><b class="mn-ev o-casa" style="top:52%;height:18%">${t("manual.s.shopping")}</b></div>
        <div class="mn-col"><b class="mn-ev o-a mn-hit" style="top:30%;height:26%">${t("manual.s.meeting")}</b>${TAP}</div>
        <div class="mn-col"><b class="mn-ev o-f" style="top:60%;height:20%">${t("manual.s.football")}</b></div>
        <div class="mn-panel"><b>${t("manual.s.meeting")}</b><span>10:00–12:00</span><span class="mn-l"></span><span class="mn-l s"></span></div></div>`,
      d: t("manual.1.d") },
    { t: t("manual.2.t"), scene: `<div class="mn-seg"><i>1</i><i>3</i><i class="on">7</i><i>≡</i></div><div class="mn-swipe"><div class="mn-strip"><span></span><span></span><span></span><span></span><span></span><span></span></div></div>`,
      d: t("manual.2.d") },
    { t: t("manual.3.t"), scene: `<div class="mn-prop"><b class="mn-ev o-a prop">${t("manual.s.dinner")}</b><div class="mn-btns"><span class="mn-b">${CHECK}A</span><span class="mn-b mn-hit2">${CHECK}C</span>${TAP}</div><b class="mn-ev o-casa mn-after">${t("manual.s.dinner2")}</b></div>`,
      d: t("manual.3.d") },
    { t: t("manual.4.t"), scene: `<div class="mn-grid one"><div class="mn-col"><b class="mn-ev o-casa mn-cnf" style="top:18%;height:40%;left:4%;width:44%">${t("manual.s.interview")}</b><b class="mn-ev o-f mn-cnf" style="top:34%;height:40%;left:52%;width:44%">${t("manual.s.gym")}</b></div></div>`,
      d: t("manual.4.d") },
    { t: t("manual.5.t"), scene: `<div class="mn-turns"><span class="mn-t ok">08:15 Ludo — Alice</span><span class="mn-t tent">${t("manual.s.nanny")}</span><span class="mn-t ko">17:00 Tennis — ✕</span><span class="mn-t me mn-fix">${FLAG}${t("manual.s.imIn")}</span></div>`,
      d: t("manual.5.d") },
    { t: t("manual.6.t"), scene: `<div class="mn-grid"><div class="mn-col"><i class="mn-band o-f">${t("manual.s.work")}</i></div><div class="mn-col"><i class="mn-band o-k">${t("manual.s.school")}</i><b class="mn-ev o-k mn-cnf mn-pop" style="top:40%;height:18%">${t("manual.s.visit")}</b></div><div class="mn-col"><i class="mn-band o-a">${t("manual.s.work")}</i></div></div>`,
      d: t("manual.6.d") },
    { t: t("manual.7.t"), scene: `<div class="mn-gcal"><div class="mn-gh">Google Calendar ${GEAR}</div><div class="mn-gr"><span>${t("manual.s.workLoc")}</span></div><div class="mn-gr mn-pick"><span class="on">${HOME} ${t("manual.s.home")}</span><span>${OFFICE} ${t("manual.s.office")}</span></div></div><div class="mn-arrow">→</div><div class="mn-day"><b>${t("manual.s.day")}</b><i class="o-f">F${HOME}</i></div>`,
      d: t("manual.7.d") },
    { t: t("manual.8.t"), scene: `<div class="mn-plus"><span class="mn-pb">+</span>${TAP}<div class="mn-form"><span>Ludo</span><span class="mn-l"></span><span class="mn-l s"></span></div></div>`,
      d: t("manual.8.d") },
    { t: t("manual.9.t"), scene: `<div class="mn-phone"><div class="mn-push">${t("manual.s.pushText")}</div><div class="mn-inbox"><span></span><span></span><span></span></div></div>`,
      d: t("manual.9.d") },
    { t: t("manual.10.t"), scene: `<div class="mn-fb"><span class="mn-gear">${SV('<path d="M4 4h16v12H9l-5 4z"/><path d="M8 8h8M8 12h5"/>')}</span><div class="mn-note"><span class="mn-type">${t("manual.s.typed")}</span></div></div>`,
      d: t("manual.10.d") },
  ];

  let i = 0;
  function draw(dlg) {
    const s = SLIDES[i];
    dlg.innerHTML = `<div class="mn">
      <div class="mn-top"><b>${i + 1}/${SLIDES.length}</b><button type="button" class="mn-x" data-mn="close" aria-label="${t("common.close")}">✕</button></div>
      <h2>${s.t}</h2>
      <div class="mn-stage" aria-hidden="true">${s.scene}</div>
      <p>${s.d}</p>
      <div class="mn-dots">${SLIDES.map((x, k) => `<button type="button" data-mn-go="${k}" aria-label="${x.t}" aria-current="${k === i}"></button>`).join("")}</div>
      <div class="actions"><button type="button" class="btn" data-mn="prev" ${i ? "" : "disabled"}>‹</button><button type="button" class="btn primary" data-mn="next">${i === SLIDES.length - 1 ? t("manual.done") : "›"}</button></div>
    </div>`;
  }
  function openManual(start = 0) {
    if (window.FJ_DIALOGHI && FJ_DIALOGHI.has("manuale") && window.openManual !== openManual) return window.openManual(start); // versione Preact (web/src/dialoghi/Manuale.tsx)
    let dlg = document.getElementById("manual");
    if (!dlg) {
      dlg = document.createElement("dialog"); dlg.id = "manual"; document.body.appendChild(dlg);
      dlg.addEventListener("click", (ev) => {
        const b = ev.target.closest("button");
        if (!b) return;
        if (b.dataset.mnGo) i = +b.dataset.mnGo;
        else if (b.dataset.mn === "close" || (b.dataset.mn === "next" && i === SLIDES.length - 1)) return dlg.close();
        else if (b.dataset.mn === "next") i++;
        else if (b.dataset.mn === "prev") i = Math.max(0, i - 1);
        draw(dlg);
      });
      dlg.addEventListener("keydown", (ev) => {
        if (ev.key === "ArrowRight" && i < SLIDES.length - 1) { i++; draw(dlg); }
        if (ev.key === "ArrowLeft" && i > 0) { i--; draw(dlg); }
      });
      // scorrimento col dito tra le schede
      let x0 = null;
      dlg.addEventListener("touchstart", (ev) => { x0 = ev.touches[0].clientX; }, { passive: true });
      dlg.addEventListener("touchend", (ev) => {
        if (x0 === null) return; const dx = ev.changedTouches[0].clientX - x0; x0 = null;
        if (Math.abs(dx) < 50) return;
        i = Math.min(SLIDES.length - 1, Math.max(0, i + (dx < 0 ? 1 : -1))); draw(dlg);
      }, { passive: true });
      dlg.addEventListener("close", () => localStorage.setItem("manualSeen", "1"));
    }
    i = start; draw(dlg);
    if (!dlg.open) dlg.showModal();
  }
  window.openManual = openManual;
  // primo accesso su questo dispositivo: il manuale si apre da solo una volta (poi solo dal menu)
  if (!localStorage.getItem("manualSeen")) setTimeout(() => { if (!document.querySelector("dialog[open]")) openManual(); }, 1200);
})();
