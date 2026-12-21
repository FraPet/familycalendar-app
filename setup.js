/* Famiglia: dati e scritture della pagina Famiglia (componenti, figure di supporto, auto, routine dei figli, turni critici con
   responsabile e sostituti, eccezioni, nomi dei calendari). La pagina e i moduli li disegna il bundle (web/src/pagine/Famiglia.tsx,
   web/src/moduli/), che legge da FAM.vista() e scrive con FAM.ponte(). Dati da Supabase (migrazioni 0012-0013).
   Se la migrazione non e' ancora online (o senza accesso) resta un'Anteprima con dati SOLO su questo dispositivo:
   non scrive nulla nel database. Modificano solo gli adulti (lo impone anche la RLS). Da qui la Settimana prende anche i
   dati per la riga «Copertura» (motore in coverage.js) e salva le sostituzioni di un giorno (slot_substitutions, 0016)
   e il «Ci sono io» di un adulto per un giorno (slot_forcings, 0017) e le persone tolte da un turno per un giorno
   («Rimuovi assegnatario», slot_skips, 0030). Sul turno di custodia (id sintetico "care:<figlio>:<data>", 0031) queste
   righe e le richieste di aiuto si scrivono con child_id al posto di slot_id (0033): COVERAGE.slotColumns / refSlotId.
   Si carica prima di app.js: usa le sue funzioni (state, render, NAME) solo quando viene chiamato. */
(() => {
  const PALETTE = ["#1d3fbb", "#d1417f", "#0f766e", "#c2410c", "#7c3aed", "#15803d", "#b45309", "#475569"];
  const KNOWN = { francesco: "var(--f)", alice: "var(--a)" };
  const TABLES = ["support_people", "support_availability", "vehicles", "routines", "critical_slots", "slot_assignees", "slot_exceptions"];
  const x = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const SV = (d, w = 18) => `<svg viewBox="0 0 24 24" width="${w}" height="${w}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="square" stroke-linejoin="miter" aria-hidden="true">${d}</svg>`;
  const IC = {
    list: SV('<path d="M4 6h16M4 12h16M4 18h16"/>'),
    work: SV('<path d="M4 8h16v11H4zM9 8V5h6v3M4 13h16"/>', 16),
    away: SV('<rect x="5" y="8" width="14" height="10"/><path d="M10 8V5h4v3M8 18v2M16 18v2"/>', 16),
    pHome: SV('<path d="M4 11l8-7 8 7M6 10v10h12V10"/>', 16),
    pOffice: SV('<path d="M5 20V4h10v16M15 9h4v11M9 8h2M9 12h2M9 16h2M3 20h18"/>', 16),
    home: SV('<path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/>'),
    people: SV('<circle cx="8" cy="8" r="3"/><circle cx="17" cy="10" r="2.5"/><path d="M2 20v-2a5 5 0 0 1 5-5h2a5 5 0 0 1 5 5v2M15 20v-1.5a4 4 0 0 1 4-4h1"/>'),
    support: SV('<path d="M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.5-7 10-7 10z"/>'),
    car: SV('<path d="M4 17H2v-5l3-1 2-4h9l3 4 3 1v5h-2"/><path d="M9.5 17h5"/><circle cx="7" cy="17" r="2.2"/><circle cx="17" cy="17" r="2.2"/><path d="M5 11h14"/>'),
    routine: SV('<path d="M4 12a8 8 0 0 1 14-5.3L20 9"/><path d="M20 4v5h-5"/><path d="M20 12a8 8 0 0 1-14 5.3L4 15"/><path d="M4 20v-5h5"/>'),
    slot: SV('<circle cx="12" cy="13" r="8"/><path d="M12 9v4l3 2"/><path d="M5 3L2 6M19 3l3 3"/>'),
    cal: SV('<rect x="3" y="5" width="18" height="16"/><path d="M3 10h18M8 3v4M16 3v4"/>'),
    plus: SV('<path d="M12 5v14M5 12h14"/>'),
    edit: SV('<path d="M4 20h4L20 8l-4-4L4 16z"/>', 16),
    trash: SV('<path d="M4 7h16"/><path d="M9 7V4h6v3"/><path d="M6 7l1 13h10l1-13"/>', 16),
    up: SV('<path d="M6 15l6-6 6 6"/>', 14), down: SV('<path d="M6 9l6 6 6-6"/>', 14), close: SV('<path d="M6 6l12 12M18 6L6 18"/>', 14),
    check: SV('<path d="M4 12.5l5 5L20 6.5"/>', 16),
    phone: SV('<path d="M5 3h4l2 5-3 2a11 11 0 0 0 6 6l2-3 5 2v4a2 2 0 0 1-2 2A17 17 0 0 1 3 5a2 2 0 0 1 2-2z"/>', 14),
    seat: SV('<circle cx="12" cy="7" r="3"/><path d="M6 21v-3a6 6 0 0 1 12 0v3"/>', 14),
    baby: SV('<path d="M7 4v11h10"/><path d="M7 15l-2 5M17 15l2 5"/><circle cx="13" cy="8" r="2"/>', 14),
    in: SV('<path d="M14 4h6v16h-6"/><path d="M3 12h11M10 8l4 4-4 4"/>'),
    out: SV('<path d="M10 4H4v16h6"/><path d="M10 12h11M17 8l4 4-4 4"/>'),
    sport: SV('<circle cx="12" cy="12" r="9"/><path d="M12 3v18M3 12h18"/>'),
    dot: SV('<circle cx="12" cy="12" r="3"/>'),
    road: SV('<path d="M8 3L5 21M16 3l3 18M12 5v3M12 11v3M12 17v3"/>', 14),
    ban: SV('<circle cx="12" cy="12" r="9"/><path d="M6 6l12 12"/>', 16),
    next: SV('<path d="M5 12h14M13 6l6 6-6 6"/>', 12),
    link: SV('<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3A4 4 0 0 0 11 18.7l1-1"/>', 14),
    mail: SV('<rect x="3" y="5" width="18" height="14"/><path d="M3 6l9 7 9-7"/>', 14),
    eye: SV('<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>', 16),
    adult: SV('<circle cx="12" cy="6" r="3"/><path d="M7 21v-8a5 5 0 0 1 10 0v8"/>', 16),
    teen: SV('<circle cx="12" cy="8" r="2.6"/><path d="M8 21v-6a4 4 0 0 1 8 0v6"/>', 16),
    child: SV('<circle cx="12" cy="11" r="2.2"/><path d="M9 21v-4a3 3 0 0 1 6 0v4"/>', 16),
    yes: SV('<path d="M4 12.5l5 5L20 6.5"/>', 16), no: SV('<path d="M6 6l12 12M18 6L6 18"/>', 16),
    hol: SV('<path d="M12 3l2.6 5.6 6.1.7-4.5 4.2 1.2 6L12 16.6 6.6 19.5l1.2-6-4.5-4.2 6.1-.7z"/>', 16),
    leave: SV('<path d="M3 11a9 9 0 0 1 18 0z"/><path d="M12 11v9M8 20h8"/>', 16),
  };
  const ROLE = { adult: [t("role.adult"), IC.adult], teen: [t("role.teen"), IC.teen], child: [t("role.child"), IC.child] };
  const SUPPORT_KIND = { grandparent: t("sup.grandparent"), babysitter: t("sup.babysitter"), neighbor: t("sup.neighbor"), relative: t("sup.relative"), other: t("common.other") };
  // Attivita' (scuola/sport/altro, con nome libero) e direzione (entrata/uscita/solo orario): 0022. `kind` resta quello del motore.
  const ACT = { school: [t("act.school"), SV('<path d="M3 9l9-5 9 5-9 5z"/><path d="M7 11v5c0 1 2.5 2 5 2s5-1 5-2v-5"/>')], sport: [t("act.sport"), IC.sport], other: [t("common.other"), IC.dot] };
  const DIR = { in: [t("dir.in"), IC.in], out: [t("dir.out"), IC.out], time: [t("dir.time"), SV('<circle cx="12" cy="12" r="8"/><path d="M12 8v4l3 2"/>')] };
  const actOf = (s) => ({ activity: s.activity || (s.kind === "sport" ? "sport" : s.kind === "other" ? "other" : "school"),
    direction: s.direction || (s.kind === "school_in" ? "in" : s.kind === "school_out" ? "out" : "time"), name: s.activity_name || "" });
  const kindFrom = (a, d) => (a === "sport" ? "sport" : a === "other" ? "other" : d === "in" ? "school_in" : d === "out" ? "school_out" : "other");
  /** Icona dell'attivita' con la freccia della direzione; nome = nome libero o attivita'. */
  const slotIc = (s) => { const a = actOf(s); return ACT[a.activity][1] + (a.direction === "time" ? "" : DIR[a.direction][1]); };
  const slotKl = (s) => { const a = actOf(s); return (a.name || ACT[a.activity][0]) + (a.direction === "time" ? "" : " " + DIR[a.direction][0].toLowerCase()); };
  const COIN = SV('<circle cx="12" cy="12" r="9"/><path d="M15.5 9a4 4 0 1 0 0 6M7.5 11h5M7.5 13.5h5"/>', 16);
  const SLOT_KIND = { school_in: [t("dir.in"), IC.in], school_out: [t("dir.out"), IC.out], sport: [t("act.sport"), IC.sport], other: [t("common.other"), IC.dot] };
  const VEH_KIND = { car: t("veh.car"), van: t("veh.van"), scooter: t("veh.scooter"), bike: t("veh.bike"), other: t("common.other") };
  const REASON = { holiday: t("reason.holiday"), strike: t("reason.strike"), sick: t("reason.sick"), other: t("common.other") };
  const SECTIONS = [["family", t("fam.sec.family"), IC.home], ["people", t("fam.sec.people"), IC.people], ["support", t("fam.sec.support"), IC.support], ["cars", t("fam.sec.cars"), IC.car],
    ["routine", t("fam.sec.routine"), IC.routine], ["slots", t("fam.sec.slots"), IC.slot], ["cals", t("fam.sec.cals"), IC.cal]];

  const COVT = () => (window.COVERAGE ? COVERAGE.COVERAGE_TEXT : { ui: { example: "Esempio" } });
  const F = { st: "idle", demo: localStorage.getItem("famDemoOn") === "1", mode: "all", step: 0, d: null, err: "" };
  const empty = () => ({ family: null, me: null, members: [], calendars: [], member_work_hours: [], member_unavailability: [], member_work_overrides: [], member_location_days: [], family_holidays: [], member_leaves: [], ...Object.fromEntries(TABLES.map((t) => [t, []])) });
  const uuid = () => (crypto.randomUUID ? crypto.randomUUID() : "x" + Date.now() + Math.random().toString(16).slice(2));

  /* ---------- dati: Supabase ---------- */
  const must = (r) => { if (r.error) throw new Error(r.error.message); return r.data; };
  /** Colonna e valore del turno nelle righe del giorno: ["slot_id", id] o, per la custodia (0033), ["child_id", figlio]. */
  const ref = (slot) => Object.entries(COVERAGE.slotColumns(slot))[0];
  /** Turno di una riga letta dal database: slot_id o l'id sintetico della custodia (child_id + on_date, 0033). */
  const rowSlot = (r) => COVERAGE.refSlotId({ slotId: r.slot_id || null, childId: r.child_id || null, date: String(r.on_date).slice(0, 10) });
  const Remote = {
    async load() {
      if (!window.SUPA) return { st: "nologin" };
      await SUPA.ready;
      if (!SUPA.session) return { st: "nologin" };
      const mf = await sb.rpc("my_family");
      if (mf.error) { // solo la funzione inesistente = migrazione 0012 non ancora online; ogni altro errore si mostra con «Riprova»
        const c = String(mf.error.code || ""), gone = c === "42883" || c === "PGRST202";
        return gone ? { st: "missing", err: mf.error.message } : { st: "error", err: mf.error.message || t("common.error") };
      }
      const row = mf.data && mf.data[0], d = empty();
      if (!row) { d.invites = await SUPA.invites(); return { st: "ok", d }; } // inviti per la mia email verificata (0014)
      d.family = { id: row.family_id, name: row.family_name };
      d.me = { member_id: row.member_id, role: row.role };
      const res = await Promise.all([sb.from("members").select("id,name,role,color,user_id,email,created_at"),
        sb.from("calendars").select("id,name,display_name,owner_member_id,kind,created_at"), ...TABLES.map((t) => sb.from(t).select("*")),
        sb.from("families").select("timezone").eq("id", row.family_id), sb.from("slot_substitutions").select("*"), sb.from("slot_forcings").select("*"),
        sb.from("member_work_hours").select("*"), sb.from("member_unavailability").select("*"), sb.from("member_work_overrides").select("*"), sb.from("help_requests").select("*"), sb.from("member_location_days").select("*"), sb.from("slot_skips").select("*"),
        sb.from("family_holidays").select("*"), sb.from("member_leaves").select("*"),
        sb.from("slot_forcings").select("child_id").limit(1)]); // prova: la colonna c'e' solo con la 0033
      d.members = must(res[0]); d.calendars = must(res[1]);
      TABLES.forEach((t, i) => { d[t] = must(res[i + 2]); });
      const [tz, subs, forc, wh, un, wo, hr, ld, skp, hol, lvs, care] = res.slice(TABLES.length + 2);
      d.timezone = (!tz.error && tz.data[0] && tz.data[0].timezone) || "Europe/Rome";
      d.slot_substitutions = subs.error ? null : subs.data; // null = migrazione 0016 non ancora online
      d.slot_forcings = forc.error ? null : forc.data; // null = migrazione 0017 non ancora online
      d.slot_skips = skp.error ? null : skp.data; // null = migrazione 0030 non ancora online
      d.member_work_hours = wh.error ? null : wh.data; // null = migrazione 0019 non ancora online
      d.member_unavailability = un.error ? null : un.data;
      d.member_work_overrides = wo.error ? null : wo.data; // null = migrazione 0020 non ancora online
      d.member_location_days = ld.error ? null : ld.data; // null = migrazione 0029 non ancora online
      d.help_requests = hr.error ? null : hr.data; // null = migrazione 0021 non ancora online
      d.family_holidays = hol.error ? null : hol.data; // null = migrazione 0032 non ancora online
      d.member_leaves = lvs.error ? null : lvs.data;
      d.care_actions = !care.error; // false = migrazione 0033 non ancora online: sulla custodia niente azioni
      // stato degli inviti (solo gli adulti li leggono; senza la migrazione 0014 resta null)
      const inv = await sb.from("member_invites").select("member_id,status,expires_at").eq("status", "pending");
      d.member_invites = inv.error ? null : inv.data;
      return { st: "ok", d };
    },
    async ins(t, row) { return must(await sb.from(t).insert(row).select().single()); },
    async upd(t, id, patch) { must(await sb.from(t).update(patch).eq("id", id)); },
    async del(t, id) { must(await sb.from(t).delete().eq("id", id)); },
    async ups(t, row, onConflict) { return must(await sb.from(t).upsert(row, { onConflict }).select().single()); },
    async delWhere(t, col, v) { must(await sb.from(t).delete().eq(col, v)); },
    async setAssignees(slot, list) { must(await sb.rpc("set_slot_assignees", { p_slot: slot, p_list: list })); },
    async setSub(slot, date, who) { // sostituzione di un giorno: una per turno e giorno; who nullo = si torna alla catena
      const [k, v] = ref(slot);
      if (!who) return must(await sb.from("slot_substitutions").delete().eq(k, v).eq("on_date", date));
      must(await sb.from("slot_substitutions").upsert({ [k]: v, family_id: fam(), on_date: date,
        member_id: who.type === "member" ? who.id : null, support_id: who.type === "support" ? who.id : null }, { onConflict: k + ",on_date" }));
    },
    async setSkip(slot, date, who, on) { // «Rimuovi assegnatario» per un giorno: on = togli, altrimenti rimetti
      const col = who.type === "member" ? "member_id" : "support_id", [k, v] = ref(slot);
      if (!on) return must(await sb.from("slot_skips").delete().eq(k, v).eq("on_date", date).eq(col, who.id));
      const r = await sb.from("slot_skips").insert({ [k]: v, family_id: fam(), on_date: date, [col]: who.id });
      if (r.error && r.error.code !== "23505") must(r); // 23505: gia' tolta (doppio tocco o altro dispositivo)
    },
    async setForce(slot, date, data) { // «Ci sono io» a nome proprio; data nullo = annulla (la riga resta per l'avviso)
      const me = F.d.me.member_id, [k, v] = ref(slot);
      if (!data) return must(await sb.from("slot_forcings").update({ cancelled_at: new Date().toISOString() }).eq(k, v).eq("on_date", date).eq("member_id", me));
      must(await sb.from("slot_forcings").upsert({ [k]: v, family_id: fam(), on_date: date, member_id: me,
        leaves_at: data.leavesAt || null, note: data.note || "", cancelled_at: null }, { onConflict: k + ",on_date" }));
    },
    async askHelp(slot, date, recipient) { // «Chiedi aiuto»: il server ricava famiglia e stato, avvisa il destinatario
      const [k, v] = ref(slot);
      must(await sb.from("help_requests").insert({ [k]: v, on_date: date, requester_id: F.d.me.member_id, recipient_id: recipient }));
    },
    async answerHelp(r, accept) { // «Ci sono io» = prima la forzatura a mio nome, poi la risposta; «Non posso» = solo la risposta
      const up = must(await sb.from("help_requests").update({ status: accept ? "accepted" : "declined" }).eq("id", r.id).eq("status", "open").select("id"));
      if (!up || !up.length) throw new Error(t("fam.helpClosed")); // risposta gia' data o richiesta ritirata: niente forzatura
      if (accept) {
        try { await this.setForce(r.slot_id, r.on_date, { leavesAt: null, note: "" }); }
        catch (e) { await sb.from("help_requests").update({ status: "open" }).eq("id", r.id); throw e; } // la richiesta torna aperta
      }
    },
    async createFamily(f, me, color) { must(await sb.rpc("create_family", { p_family: f, p_name: me, p_color: color || null })); },
    async renameFamily(id, name) { must(await sb.from("families").update({ name }).eq("id", id)); },
    async afterMember() { // ogni figlio ha come tutori tutti gli adulti (servono al motore di notifiche): si ricalcolano i mancanti
      const f = fam(), [ms, gs] = await Promise.all([sb.from("members").select("id,role").eq("family_id", f), sb.from("guardianships").select("guardian_id,dependent_id").eq("family_id", f)]);
      const all = must(ms), have = new Set(must(gs).map((g) => g.guardian_id + "|" + g.dependent_id));
      const rows = [];
      for (const a of all.filter((z) => z.role === "adult")) for (const k of all.filter((z) => z.role !== "adult")) if (!have.has(a.id + "|" + k.id)) rows.push({ family_id: f, guardian_id: a.id, dependent_id: k.id });
      if (rows.length) must(await sb.from("guardianships").insert(rows));
    },
  };

  /* ---------- dati: Anteprima (solo su questo dispositivo, niente database) ---------- */
  const Demo = {
    get() { try { return JSON.parse(localStorage.getItem("famDemo")); } catch { return null; } },
    put(d) { localStorage.setItem("famDemo", JSON.stringify(d)); },
    async seed() { // parte dalle persone e dai calendari veri (solo lettura), se l'accesso c'e'
      const d = empty();
      try {
        if (window.SUPA) {
          await SUPA.ready;
          if (SUPA.session) {
            const [m, c, f] = await Promise.all([sb.from("members").select("id,name,role,color,user_id,email,created_at"),
              sb.from("calendars").select("id,name,owner_member_id,kind,created_at"), sb.from("families").select("id,name,timezone")]);
            const me = (m.data || []).find((p) => p.user_id === SUPA.session.user.id);
            if (me && f.data && f.data[0]) {
              d.family = { id: f.data[0].id, name: f.data[0].name };
              d.timezone = f.data[0].timezone || "Europe/Rome";
              d.me = { member_id: me.id, role: me.role };
              d.members = m.data;
              d.calendars = (c.data || []).map((k) => ({ ...k, display_name: k.owner_member_id ? null : "Comune" }));
            }
          }
        }
      } catch { /* senza rete: si parte da zero */ }
      this.put(d);
      return d;
    },
    async load() { const d = this.get() || await this.seed(); for (const t of ["member_work_hours", "member_unavailability", "member_work_overrides", "member_location_days", "family_holidays", "member_leaves"]) d[t] = d[t] || []; return { st: "ok", d }; }, // dati salvati prima della 0019: tabelle nuove vuote
    mut(fn) { const d = this.get() || empty(); for (const t of ["member_work_hours", "member_unavailability", "member_work_overrides", "member_location_days", "family_holidays", "member_leaves"]) d[t] = d[t] || []; const r = fn(d); this.put(d); return r; },
    async ins(t, row) { return this.mut((d) => { const r = { id: uuid(), created_at: new Date().toISOString(), ...row }; (d[t] = d[t] || []).push(r); return r; }); },
    async ups(t, row, onConflict) { const ks = onConflict.split(","); return this.mut((d) => { const a = (d[t] = d[t] || []); const r = a.find((z) => ks.every((k) => z[k] === row[k])); if (r) { Object.assign(r, row); return r; } const n = { id: uuid(), created_at: new Date().toISOString(), ...row }; a.push(n); return n; }); },
    async upd(t, id, patch) { this.mut((d) => { const r = (d[t] || []).find((z) => z.id === id); if (r) Object.assign(r, patch); }); },
    async del(t, id) {
      this.mut((d) => {
        d[t] = (d[t] || []).filter((z) => z.id !== id);
        const drop = (tb, f) => { d[tb] = d[tb].filter((z) => !f(z)); };
        if (t === "members") { drop("member_work_hours", (z) => z.member_id === id); drop("member_unavailability", (z) => z.member_id === id); drop("member_work_overrides", (z) => z.member_id === id); drop("member_location_days", (z) => z.member_id === id); drop("member_leaves", (z) => z.member_id === id); drop("routines", (z) => z.child_id === id); drop("critical_slots", (z) => z.child_id === id); drop("slot_assignees", (z) => z.member_id === id); }
        if (t === "support_people") { drop("support_availability", (z) => z.support_id === id); drop("slot_assignees", (z) => z.support_id === id); }
        if (t === "critical_slots") { drop("slot_assignees", (z) => z.slot_id === id); drop("slot_exceptions", (z) => z.slot_id === id); }
        if (t === "vehicles") d.critical_slots.forEach((z) => { if (z.vehicle_id === id) z.vehicle_id = null; });
        if (t === "routines") d.critical_slots.forEach((z) => { if (z.routine_id === id) z.routine_id = null; });
        const live = new Set(d.critical_slots.map((z) => z.id));
        drop("slot_assignees", (z) => !live.has(z.slot_id));
      });
    },
    async delWhere(t, col, v) { this.mut((d) => { d[t] = (d[t] || []).filter((z) => z[col] !== v); }); },
    async setAssignees(slot, list) {
      this.mut((d) => {
        d.slot_assignees = d.slot_assignees.filter((z) => z.slot_id !== slot)
          .concat(list.map((p, i) => ({ id: uuid(), slot_id: slot, position: i, member_id: p.member_id || null, support_id: p.support_id || null })));
      });
    },
    async createFamily(f, me, color) {
      this.mut((d) => {
        const fam = uuid(), mid = uuid();
        d.family = { id: fam, name: f }; d.me = { member_id: mid, role: "adult" };
        d.members = [{ id: mid, name: me, role: "adult", color: color || null, user_id: "demo", created_at: new Date().toISOString() }];
        d.calendars = [{ id: uuid(), name: "Comune", display_name: "Comune", owner_member_id: null, kind: "shared" }];
      });
    },
    async renameFamily(id, name) { this.mut((d) => { d.family.name = name; }); },
    async afterMember() {},
    async setSub(slot, date, who) {
      this.mut((d) => {
        d.slot_substitutions = (d.slot_substitutions || []).filter((z) => !(z.slot_id === slot && z.on_date === date));
        if (who) d.slot_substitutions.push({ id: uuid(), slot_id: slot, on_date: date, member_id: who.type === "member" ? who.id : null, support_id: who.type === "support" ? who.id : null });
      });
    },
    async setSkip(slot, date, who, on) {
      this.mut((d) => {
        const col = who.type === "member" ? "member_id" : "support_id";
        d.slot_skips = (d.slot_skips || []).filter((z) => !(z.slot_id === slot && z.on_date === date && z[col] === who.id));
        if (on) d.slot_skips.push({ id: uuid(), slot_id: slot, on_date: date, member_id: who.type === "member" ? who.id : null, support_id: who.type === "support" ? who.id : null });
      });
    },
    async askHelp(slot, date, recipient) {
      this.mut((d) => { (d.help_requests = d.help_requests || []).push({ id: uuid(), slot_id: slot, on_date: date, requester_id: d.me.member_id, recipient_id: recipient, status: "open", reply: "" }); });
    },
    async answerHelp(r, accept) {
      if (accept) await this.setForce(r.slot_id, r.on_date, { leavesAt: null, note: "" });
      this.mut((d) => { const z = (d.help_requests || []).find((q) => q.id === r.id); if (z) z.status = accept ? "accepted" : "declined"; });
    },
    async setForce(slot, date, data) {
      this.mut((d) => {
        d.slot_forcings = (d.slot_forcings || []).filter((z) => !(z.slot_id === slot && z.on_date === date));
        if (data) d.slot_forcings.push({ id: uuid(), slot_id: slot, on_date: date, member_id: d.me.member_id, leaves_at: data.leavesAt || null, note: data.note || "", cancelled_at: null });
      });
    },
    /** Esempio per provare la copertura: un figlio, la nonna, un'auto, entrata e uscita da scuola, nuoto con l'auto.
     *  Usa gli adulti veri (cosi' contano i loro impegni in calendario); non tocca il database. */
    example() {
      this.mut((d) => {
        if (!d.family) return;
        const now = new Date().toISOString(), adults = d.members.filter((m) => m.role === "adult");
        const me = adults.find((m) => d.me && m.id === d.me.member_id) || adults[0], other = adults.find((m) => m !== me) || me;
        let kid = d.members.find((m) => m.role === "child");
        if (!kid) { kid = { id: uuid(), name: "Ludo", role: "child", color: PALETTE[2], user_id: null, created_at: now }; d.members.push(kid); }
        const nonna = { id: uuid(), family_id: d.family.id, name: "Nonna Rita", kind: "grandparent", phone: null, color: null, note: "", created_at: now };
        d.support_people.push(nonna);
        d.support_availability.push({ id: uuid(), support_id: nonna.id, family_id: d.family.id, weekdays: [1, 2, 3, 4, 5], starts: "14:00", ends: "19:00" });
        const car = { id: uuid(), family_id: d.family.id, name: "Panda", kind: "car", seats: 5, child_seats: 1, note: "", created_at: now };
        d.vehicles.push(car);
        const rou = { id: uuid(), family_id: d.family.id, child_id: kid.id, title: "Scuola", weekdays: [1, 2, 3, 4, 5], starts: "08:15", ends: "16:15", location: "Scuola", created_at: now };
        d.routines.push(rou);
        const slot = (kind, at, days, travel, car_, chain, label = "") => {
          const s = { id: uuid(), family_id: d.family.id, child_id: kid.id, kind, label, weekdays: days, at, location: kind === "sport" ? "Piscina" : "Scuola",
            travel_minutes: travel, needs_car: !!car_, vehicle_id: car_ || null, routine_id: kind === "sport" ? null : rou.id, created_at: now };
          d.critical_slots.push(s);
          chain.forEach((w, i) => d.slot_assignees.push({ id: uuid(), slot_id: s.id, position: i, member_id: w.support ? null : w.id, support_id: w.support ? w.id : null }));
        };
        slot("school_in", "08:15", [1, 2, 3, 4, 5], 15, null, [me, other]);
        slot("school_out", "16:15", [1, 2, 3, 4, 5], 20, null, [other, { id: nonna.id, support: true }, me]);
        slot("sport", "17:30", [2, 4], 15, car.id, [me, other], "Nuoto");
      });
    },
  };
  const api = () => (F.demo ? Demo : Remote);
  /** Errore con chip al posto del testo grezzo (es. «0028 non ancora online»). */
  const chipError = (code, txt) => { const e = new Error(code + " " + txt); e.chipHtml = `<span class="fm-tag bad"><b>${x(code)}</b></span> ${x(txt)}`; return e; };
  /** Colonna facoltativa (migrazione piu' recente) che il database non ha ancora: l'errore la nomina. */
  const colMissing = (e, keys) => keys.some((k) => String(e && e.message).includes(k)) && /column|schema cache|does not exist|could not find|colonna/i.test(String(e.message));
  /** Prova a scrivere anche le colonne facoltative; se il database dice che non esistono, riprova senza. */
  const optWrite = async (fn, row, opt) => { try { return await fn(row); } catch (e) { if (!colMissing(e, opt)) throw e; const r = { ...row }; opt.forEach((k) => delete r[k]); return fn(r); } };
  /** Sostituisce un gruppo di righe senza perdere le vecchie se il salvataggio fallisce: prima le nuove, poi si tolgono le vecchie per id. */
  const replaceRows = async (table, oldRows, newRows) => {
    const made = [];
    try { for (const r of newRows) made.push(await api().ins(table, r)); }
    catch (e) { for (const m of made) { try { await api().del(table, m.id); } catch { /* resta il doppione, meglio che perdere */ } } throw e; }
    for (const o of oldRows) await api().del(table, o.id);
  };

  /* ---------- aiuti di disegno ---------- */
  const isAdult = () => !!F.d && !!F.d.me && F.d.me.role === "adult";
  const ini = (name) => { const w = String(name || "?").trim().split(/\s+/); return (w.length > 1 ? w[0][0] + w[1][0] : w[0].slice(0, 1)).toUpperCase(); };
  const memberColor = (m) => {
    const k = typeof OWNER !== "undefined" ? OWNER[m.name] : null; // Francesco blu, Alice rosa: come nel resto dell'app
    if (k && KNOWN[k]) return KNOWN[k];
    if (m.color && /^#[0-9a-f]{6}$/i.test(m.color)) return m.color;
    return PALETTE[Math.max(0, F.d.members.indexOf(m)) % PALETTE.length];
  };
  const supColor = (s) => (s.color && /^#[0-9a-f]{6}$/i.test(s.color) ? s.color : PALETTE[(F.d.support_people.indexOf(s) + 3) % PALETTE.length]);
  /** Persona: iniziali su fondo del suo colore (componente) o con il solo bordo (figura di supporto, senza account). */
  const whoM = (m, big, full) => (m ? `<i class="fm-who${big ? " big" : ""}${full ? " full" : ""}" style="--o:${memberColor(m)}" title="${x(m.name)}">${x(full ? m.name : ini(m.name))}</i>` : "");
  const whoS = (s, big, full) => (s ? `<i class="fm-who sup${big ? " big" : ""}${full ? " full" : ""}" style="--o:${supColor(s)}" title="${x(s.name)}">${x(full ? s.name : ini(s.name))}</i>` : "");
  const t5 = (t) => String(t || "").slice(0, 5);
  const mem = (id) => F.d.members.find((m) => m.id === id);
  const sup = (id) => F.d.support_people.find((s) => s.id === id);
  const kids = () => F.d.members.filter((m) => m.role !== "adult");
  /** Orario di lavoro (fasce in cui non e' disponibile) e periodi di non disponibilita' di un adulto o ragazzo. */
  /** Lunedi' della settimana di una data AAAA-MM-GG (la 0024 vuole la prima settimana A come lunedi'). */
  const mondayOf = (iso) => { const [y, m, d] = String(iso).slice(0, 10).split("-").map(Number), t = new Date(Date.UTC(y, m - 1, d)); t.setUTCDate(t.getUTCDate() - ((t.getUTCDay() + 6) % 7)); return t.toISOString().slice(0, 10); };
  /** «Non ci sono»: finestra del turno come la calcola il motore (ora - tragitto, ora + tragitto), dentro la giornata. */
  const STEP = "Non ci sono: ";
  const stepWin = (s) => { const [h, m] = String(s.at).split(":").map(Number), at = h * 60 + m, tr = Math.max(0, +s.travel_minutes || 0);
    const f = (v) => `${String(Math.floor(v / 60)).padStart(2, "0")}:${String(v % 60).padStart(2, "0")}`; return [f(Math.max(0, at - tr)), f(Math.min(1439, at + Math.max(tr, 1)))]; };
  const slotKl0 = (s) => (SLOT_KIND[s.kind] || SLOT_KIND.other)[0];
  const stepRow = (slotId, date) => { const s = F.d && F.d.critical_slots.find((z) => z.id === slotId), me = F.d && F.d.me && F.d.me.member_id; if (!s || !me) return null;
    const w = stepWin(s); return (F.d.member_unavailability || []).find((u) => u.member_id === me && u.from_date === date && u.to_date === date && String(u.note || "").startsWith(STEP) && t5(u.from_time) === w[0] && t5(u.to_time) === w[1]) || null; };
  const workOf = (mid) => (F.d.member_work_hours || []).filter((w) => w.member_id === mid).sort((a, b) => String(a.starts).localeCompare(String(b.starts)));
  const availOf = (sid) => F.d.support_availability.filter((a) => a.support_id === sid);
  /** Festivita' della famiglia e ferie/congedi (0032) nel formato del motore; tabelle assenti (null) = nessuna. */
  const holidaysOf = (d) => (d.family_holidays || []).map((h) => ({ startsOn: String(h.starts_on).slice(0, 10), endsOn: String(h.ends_on).slice(0, 10), name: h.name || "" }));
  const leavesOf = (d) => (d.member_leaves || []).map((l) => ({ memberId: l.member_id, startsOn: String(l.starts_on).slice(0, 10), endsOn: String(l.ends_on).slice(0, 10), kind: l.kind || "vacation", note: l.note || "" }));
  /** Una routine non crea da sola il turno: se non ne ha, un pulsante lo propone (copia figlio, giorni, luogo e ora). */
  /** Routine senza turno: compare comunque come turno provvisorio, senza nessuno assegnato (quindi scoperto, in rosso). */
  const isOut = (r) => /usc|fine|ritiro|out/i.test(r.title || "");
  const mins = (t) => { const [h, m] = String(t || "0:0").split(":"); return +h * 60 + +m; };
  /** Una routine ha gia' il suo turno se e' collegata, oppure se c'e' un turno dello stesso figlio, tipo e ora (creato a mano). */
  const routineAt = (r) => (isOut(r) && mins(r.ends) - mins(r.starts) > 180 ? r.ends : r.starts);
  const same = (d, r) => d.critical_slots.filter((z) => z.routine_id === r.id || (z.child_id === r.child_id && z.kind === (isOut(r) ? "school_out" : "school_in") && String(z.at).slice(0, 5) === String(routineAt(r)).slice(0, 5)));
  /** Giorni della routine che nessun turno copre ancora (un turno solo per alcuni giorni non basta). */
  const missingDays = (d, r) => { const have = new Set(same(d, r).flatMap((z) => z.weekdays || [])); return (r.weekdays || []).filter((w) => !have.has(w)); };
  const covered = (d, r) => !missingDays(d, r).length;
  const draftSlots = (d) => d.routines.filter((r) => !covered(d, r)).map((r) => ({
    id: "r:" + r.id, child_id: r.child_id, kind: isOut(r) ? "school_out" : "school_in", label: "", weekdays: missingDays(d, r),
    at: routineAt(r), location: r.location || "", travel_minutes: 0, needs_car: false, vehicle_id: null, draft: true }));
  const chainOf = (sid) => F.d.slot_assignees.filter((a) => a.slot_id === sid).sort((a, b) => a.position - b.position);
  /** Mini-calendario della settimana tipo: una colonna per giorno, i turni in ordine d'ora con figlio, tipo e responsabile principale. */
  const slotView = () => (localStorage.getItem("fmSlots") === "list" ? "list" : "cal");
  /** Quanti turni dei prossimi 7 giorni non sono coperti (stesso motore del calendario). */
  function uncoveredCount() {
    try {
      const inp = typeof state !== "undefined" && state.cov && state.cov.input;
      if (!inp || !window.COVERAGE) return 0;
      const from = new Date().toLocaleDateString("sv-SE");
      return COVERAGE.computeCoverage({ ...inp, events: (state.covIn && state.covIn.events) || [] }, from, 7).filter((o) => o.status === "uncovered").length;
    } catch { return 0; }
  }
  /** Settimane A/B visibili solo se scelto nella guida (su questo dispositivo) o se ci sono gia' orari A/B salvati. */
  function shiftWork() {
    const ls = localStorage.getItem("famShift");
    if (ls !== null) return ls === "1";
    return !!(F.d && (F.d.member_work_hours || []).some((w) => w.week_parity));
  }

  /** Avvia la lettura dei dati se la pagina e' in attesa (idle); a fine lettura ridisegna. */
  F.kick = () => { if (F.st === "idle") { F.st = "loading"; F.reload().then(() => { if (state.tab === "family") F.render(); }); } };
  F.render = () => {
    // aperta dalla Settimana («Modifica tutti i giorni»): salvare non deve disegnare la pagina Famiglia sopra la settimana
    if (typeof state !== "undefined" && state.tab !== "family") return;
    // la pagina la disegna Preact (web/src/pagine/Famiglia.tsx): qui si legge solo il database e si chiede il ridisegno (anche dell'indirizzo: Guida / Tutto)
    F.kick(); dispatchEvent(new Event("fj:render"));
  };

  F.reload = async () => {
    try {
      const r = await api().load();
      F.st = r.st; F.err = r.err || ""; F.d = r.d || null;
      if (F.d && F.d.family) applyCommonName();
    } catch (e) { F.st = "error"; F.err = e.message; }
  };
  /** Il nome del calendario comune vale anche nel resto dell'app (legenda, persone). */
  function applyCommonName() {
    const c = F.d.calendars.find((k) => !k.owner_member_id && k.display_name);
    if (c && !F.demo) setCommon(c.display_name);
  }
  function setCommon(n) {
    if (typeof NAME === "undefined" || !n) return;
    NAME.casa = n;
  }

  /* ---------- moduli per tipo ---------- */
  const fam = () => F.d.family.id;
  const childList = () => (F.d && F.d.members ? F.d.members.filter((m) => m.role !== "adult") : []);

  /* ---------- verso il resto dell'app ---------- */
  let hasFamily = null;
  window.FAM = {
    /** Modalita' della pagina Famiglia ("all" / "wizard"): serve all'indirizzo della pagina (app.js, #famiglia[/guida]). */
    getMode: () => F.mode,
    setMode(m) { F.mode = m === "wizard" ? "wizard" : "all"; if (F.mode === "wizard" && F.step >= SECTIONS.length) F.step = 0; F.st = "idle"; },
    /** Figli della famiglia (da dati gia' caricati; vuoto se la Famiglia non e' ancora stata letta). */
    children: () => childList().map((m) => ({ id: m.id, name: m.name, color: memberColor(m) })),
    isAdult: () => isAdult(),
    /** Nuovo impegno di un figlio (solo adulti, solo app: nessuna scrittura su Google). */
    newChildEvent: (dateISO) => FJ_FORME.nuovoImpegno(dateISO),
    /** Modifica o elimina (cestino a due tocchi) un impegno creato dall'app; gli eventi di Google non si aprono. */
    editChildEvent: (eventId) => FJ_FORME.modificaImpegno(eventId),
    /** Apre la pagina Famiglia (dal menu): "all" = gestione, "wizard" = guida passo passo. */
    open(mode) {
      F.mode = mode === "wizard" ? "wizard" : "all";
      if (mode === "wizard") F.step = 0;
      F.st = "idle";
      const ev = document.getElementById("ev"); if (ev && ev.open) ev.close(); // il pannello del turno non resta sopra la Famiglia
      state.tab = "family";
      render();
      window.scrollTo(0, 0);
    },
    /** Account senza famiglia (e migrazione online): si parte dalla scheda guidata. Su ogni errore: false (app come oggi). */
    async isNew() {
      try {
        if (!window.SUPA) return false;
        await SUPA.ready;
        if (!SUPA.session) return false;
        const uid = SUPA.session.user.id;
        if (hasFamily === uid) return false; // gia' controllato per questo account: niente richieste a ogni cambio di settimana
        const r = await sb.rpc("my_family");
        const isNew = !r.error && Array.isArray(r.data) && r.data.length === 0;
        if (!isNew) hasFamily = uid;
        return isNew;
      } catch { return false; }
    },
    /** Nome del calendario comune scelto dagli adulti (null se la migrazione non c'e' o non e' stato cambiato). */
    async commonName() {
      try {
        if (!window.SUPA || !SUPA.session) return null;
        const r = await sb.from("calendars").select("display_name").is("owner_member_id", null).not("display_name", "is", null).limit(1);
        return r.error || !r.data.length ? null : r.data[0].display_name;
      } catch { return null; }
    },
    /** Per la pagina Preact (web/src/pagine/Famiglia.tsx): dati e stato della pagina, in sola lettura, con i calcoli che restano qui. */
    vista: () => ({ st: F.st, err: F.err, calErr: F.calErr || "", demo: F.demo, mode: F.mode, step: F.step, d: F.d, adulto: isAdult(), turni: shiftWork(), vistaTurni: slotView(),
      nonCoperti: uncoveredCount(), esempio: COVT().ui.example, colore: (m) => memberColor(m), coloreSupporto: (s) => supColor(s) }),
    kick: () => F.kick(),
    /** Per le definizioni dei moduli e il click della pagina (web/src/moduli/definizioni.ts, pagine/Famiglia.tsx): gli stessi oggetti e aiuti di qui, senza copie. */
    ponte: () => ({ F, api, Remote, Demo, empty, sb, must, optWrite, replaceRows, chipError, colMissing, x, IC, ACT, DIR, ROLE, SUPPORT_KIND, VEH_KIND, SLOT_KIND, REASON, COIN, PALETTE,
      whoM, whoS, mem, sup, kids, workOf, availOf, chainOf, same, routineAt, missingDays, isOut, shiftWork, mondayOf, actOf, kindFrom, slotKl, t5, isAdult, setCommon,
      passi: SECTIONS.length, azzeraFamiglia: () => { hasFamily = null; } }),
    setCommon,
    slotFromRoutine: (rid) => FJ_FORME.turnoDaRoutine(rid),
    editSlot: (id) => FJ_FORME.MODULI.slots(id),
    /** Trasforma una routine nel suo turno, senza nessuno assegnato: poi ogni giorno si copre da solo (sostituto o «Ci sono io»). */
    async materialise(rid) {
      const r = F.d.routines.find((z) => z.id === rid); if (!r) throw new Error(t("fam.routineQ"));
      const d = draftSlots(F.d).find((z) => z.id === "r:" + rid);
      if (!d) { const have = same(F.d, r)[0]; if (have) return have.id; throw new Error(t("fam.routineQ")); } // turno gia' creato (altro tocco o altro dispositivo): niente doppioni
      const row = { child_id: r.child_id, kind: d.kind, weekdays: d.weekdays, at: d.at, location: r.location || "", travel_minutes: 0, needs_car: false, vehicle_id: null, routine_id: r.id };
      const made = await api().ins("critical_slots", { ...row, family_id: fam() });
      await F.reload();
      return made.id;
    },
    /** Orario straordinario in un giorno anche senza fascia standard: si sceglie la persona (adulti), poi il modulo del giorno. */
    canEditDay: () => isAdult() && (F.demo || F.d.member_work_overrides != null),
    pickDay: (date) => FJ_FORME.scegliGiorno(date),
    editDay: (memberId, date) => FJ_FORME.modificaGiorno(memberId, date),
    /** Orari di lavoro e periodi «fuori» per la griglia della settimana (null se i dati non sono pronti). */
    availability() {
      const d = F.d; if (!d || F.st !== "ok") return null;
      // off(memberId, date): festivita' (adulti) o ferie/congedo (0032) = niente fasce di lavoro quel giorno (stessa regola del motore)
      const off = (mid, date) => !!(window.COVERAGE && COVERAGE.offWork) && COVERAGE.offWork({ holidays: holidaysOf(d), leaves: leavesOf(d) }, d.members.find((m) => m.id === mid), date);
      return { work: d.member_work_hours || [], away: d.member_unavailability || [], over: d.member_work_overrides || [], locDays: d.member_location_days || [], off, key: (typeof SUPA !== "undefined" && SUPA.people) || {} };
    },
    /** Dati per il motore di copertura (coverage.js) senza gli eventi, o null se la famiglia non ha turni (la riga
     *  «Copertura» non compare). In Anteprima i dati sono quelli del dispositivo. `force` rilegge. */
    async coverageInput(force) {
      if (force || F.st !== "ok" || !F.d) await F.reload();
      const d = F.d;
      if (F.st !== "ok" || !d || !d.family || !((d.critical_slots || []).length || draftSlots(d).length)) return null;
      const hh = (t) => String(t || "").slice(0, 5);
      return {
        demo: F.demo, canSub: isAdult() && (F.demo || d.slot_substitutions !== null), subsOnline: F.demo || d.slot_substitutions !== null,
        canForce: isAdult() && (F.demo || d.slot_forcings !== null), stepOnline: isAdult() && (F.demo || d.member_unavailability !== null), forceOnline: F.demo || d.slot_forcings !== null,
        canSkip: isAdult() && (F.demo || (d.slot_skips != null)), me: d.me ? d.me.member_id : null,
        careOnline: F.demo || !!d.care_actions, // azioni sul turno di custodia (0033)
        // «Chiedi aiuto» (0021): gli altri adulti con account a cui chiedere, e le richieste aperte
        helpOnline: F.demo || (d.help_requests !== null && d.slot_forcings !== null),
        helpAdults: d.members.filter((m) => m.role === "adult" && d.me && m.id !== d.me.member_id && (F.demo || m.user_id)).map((m) => ({ id: m.id, name: m.name })),
        // slot_id: il turno o, per la custodia (0033), il suo id sintetico (come Occurrence.slotId)
        helpOpen: (d.help_requests || []).filter((r) => r.status === "open").map((r) => ({ id: r.id, slot_id: rowSlot(r), on_date: r.on_date, requester_id: r.requester_id, recipient_id: r.recipient_id })),
        input: {
          timezone: d.timezone || "Europe/Rome",
          members: d.members.map((m) => ({ id: m.id, name: m.name, role: m.role, workHours: (d.member_work_hours || []).filter((w) => w.member_id === m.id).map((w) => ({ weekParity: w.week_parity || null, parityFrom: w.parity_from || null, weekdays: w.weekdays, starts: hh(w.starts), ends: hh(w.ends), label: w.label || "" })) })),
          workOverrides: (d.member_work_overrides || []).map((o) => ({ memberId: o.member_id, date: o.on_date, starts: o.starts ? hh(o.starts) : null, ends: o.ends ? hh(o.ends) : null, note: o.note || "" })),
          holidays: holidaysOf(d), leaves: leavesOf(d), // 0032: senza le tabelle (null) nessuna
          unavailability: (d.member_unavailability || []).map((u) => ({ memberId: u.member_id, from: u.from_date, to: u.to_date, fromTime: u.from_time ? hh(u.from_time) : null, toTime: u.to_time ? hh(u.to_time) : null, note: u.note || "" })),
          routines: d.routines.map((r) => ({ id: r.id, starts: hh(r.starts), ends: hh(r.ends) })),
          support: d.support_people.map((p) => ({ id: p.id, name: p.name, kind: p.kind, paid: p.paid != null ? !!p.paid : null, availability: availOf(p.id).map((a) => ({ weekdays: a.weekdays, starts: hh(a.starts), ends: hh(a.ends) })) })),
          vehicles: d.vehicles.map((v) => ({ id: v.id, name: v.name })),
          slots: d.critical_slots.concat(draftSlots(d)).map((s) => ({ id: s.id, childId: s.child_id, kind: s.kind, activity: actOf(s).activity, direction: actOf(s).direction, activityName: actOf(s).name, label: s.label || "", weekdays: s.weekdays, at: hh(s.at), location: s.location || "",
            travelMinutes: +s.travel_minutes || 0, needsCar: !!s.needs_car || !!s.vehicle_id, vehicleId: s.vehicle_id || null, validFrom: s.valid_from || null, validTo: s.valid_to || null, routineId: s.routine_id || (String(s.id).startsWith("r:") ? String(s.id).slice(2) : null) })),
          assignees: d.slot_assignees.map((a) => ({ slotId: a.slot_id, position: a.position, memberId: a.member_id || null, supportId: a.support_id || null })),
          // child_id (0031) arriva con la lettura di tutte le colonne; senza la colonna resta null = tutta la famiglia
          exceptions: d.slot_exceptions.map((e) => ({ slotId: e.slot_id || null, childId: e.child_id || null, startsOn: e.starts_on, endsOn: e.ends_on, reason: e.reason || "other" })),
          overrides: (d.slot_substitutions || []).map((o) => ({ slotId: rowSlot(o), date: o.on_date, memberId: o.member_id || null, supportId: o.support_id || null })),
          forcings: (d.slot_forcings || []).filter((f) => !f.cancelled_at).map((f) => ({ slotId: rowSlot(f), date: f.on_date, memberId: f.member_id, leavesAt: f.leaves_at ? hh(f.leaves_at) : null, note: f.note || "" })),
          skips: (d.slot_skips || []).map((x) => ({ slotId: rowSlot(x), date: x.on_date, memberId: x.member_id || null, supportId: x.support_id || null })),
        },
      };
    },
    /** Sostituzione per un giorno (who = {type, id} oppure null per togliere). */
    async substitute(slotId, date, who) { await api().setSub(slotId, date, who); await F.reload(); document.dispatchEvent(new Event("fam-changed")); },
    /** «Rimuovi assegnatario» per un giorno (who = {type, id}; on = togli, false = rimetti nella catena). */
    async skip(slotId, date, who, on) { await api().setSkip(slotId, date, who, !!on); await F.reload(); document.dispatchEvent(new Event("fam-changed")); },
    /** Persona tolta da quel turno in quel giorno? */
    skipped(slotId, date, who) { const col = who.type === "member" ? "member_id" : "support_id"; return !!(F.d && (F.d.slot_skips || []).some((x) => rowSlot(x) === slotId && x.on_date === date && x[col] === who.id)); },
    /** «Ci sono io» per un giorno (data = {leavesAt, note} oppure null per annullare). */
    async force(slotId, date, data) { await api().setForce(slotId, date, data); await F.reload(); },
    /** «Chiedi aiuto» su un turno scoperto (recipient = id dell'adulto). */
    async askHelp(slotId, date, recipient) { await api().askHelp(slotId, date, recipient); await F.reload(); },
    /** Risposta a una richiesta: accept = «Ci sono io» (crea la forzatura a mio nome), altrimenti «Non posso». */
    async answerHelp(req, accept) { await api().answerHelp(req, accept); await F.reload(); },
    /** «Non ci sono» per un giorno: mi segno non disponibile nella finestra del turno (member_unavailability, 0019).
     *  Il motore passa al successivo della catena o lascia il turno scoperto; notify-run avvisa gli altri adulti. */
    stepped(slotId, date) { return !!stepRow(slotId, date); },
    async stepOut(slotId, date, on) {
      const me = F.d.me.member_id;
      if (on) {
        const s = F.d.critical_slots.find((z) => z.id === slotId); if (!s) return;
        const w = stepWin(s), kid = mem(s.child_id), name = `${slotKl0(s)}${kid ? " " + kid.name : ""} ${t5(s.at)}`;
        if ((F.d.slot_forcings || []).some((f) => rowSlot(f) === slotId && f.on_date === date && f.member_id === me && !f.cancelled_at)) await api().setForce(slotId, date, null);
        await api().ins("member_unavailability", { member_id: me, family_id: fam(), from_date: date, to_date: date, from_time: w[0], to_time: w[1], note: (STEP + name).slice(0, 120) });
      } else {
        const r = stepRow(slotId, date); if (r) await api().del("member_unavailability", r.id);
      }
      await F.reload(); document.dispatchEvent(new Event("fam-changed"));
    },
    /** Persona come nel resto della pagina: iniziali sul colore (componente) o con il solo bordo (figura di supporto). */
    who(w, big, full) { if (!w || !F.d) return ""; return w.type === "member" ? whoM(mem(w.id), big, full) : whoS(sup(w.id), big, full); },
    slotIcon: (kind) => (SLOT_KIND[kind] || SLOT_KIND.other)[1],
    /** Icona dell'attivita' con la freccia della direzione, da un turno (anche solo {kind}). */
    slotIc: (s) => slotIc(s),
    icon: (k) => IC[k] || "",
  };
})();
