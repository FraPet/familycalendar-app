/* Famiglia: scheda iniziale guidata e pagina di gestione (componenti, figure di supporto, auto, routine dei figli,
   turni critici con responsabile e sostituti, eccezioni, nomi dei calendari). Dati da Supabase (migrazioni 0012-0013).
   Se la migrazione non e' ancora online (o senza accesso) resta un'Anteprima con dati SOLO su questo dispositivo:
   non scrive nulla nel database. Modificano solo gli adulti (lo impone anche la RLS). Da qui la Settimana prende anche i
   dati per la riga «Copertura» (motore in coverage.js) e salva le sostituzioni di un giorno (slot_substitutions, 0016)
   e il «Ci sono io» di un adulto per un giorno (slot_forcings, 0017) e le persone tolte da un turno per un giorno
   («Rimuovi assegnatario», slot_skips, 0030).
   Si carica prima di app.js: usa le sue funzioni (state, render, NAME) solo quando viene chiamato. */
(() => {
  const DAYS = t("rail.dows").split(","); // 1 = lunedi' ... 7 = domenica (ISO, come nel database)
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
  const empty = () => ({ family: null, me: null, members: [], calendars: [], member_work_hours: [], member_unavailability: [], member_work_overrides: [], member_location_days: [], ...Object.fromEntries(TABLES.map((t) => [t, []])) });
  const byCreated = (a, b) => String(a.created_at || "").localeCompare(String(b.created_at || ""));
  const uuid = () => (crypto.randomUUID ? crypto.randomUUID() : "x" + Date.now() + Math.random().toString(16).slice(2));

  /* ---------- dati: Supabase ---------- */
  const must = (r) => { if (r.error) throw new Error(r.error.message); return r.data; };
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
        sb.from("member_work_hours").select("*"), sb.from("member_unavailability").select("*"), sb.from("member_work_overrides").select("*"), sb.from("help_requests").select("*"), sb.from("member_location_days").select("*"), sb.from("slot_skips").select("*")]);
      d.members = must(res[0]); d.calendars = must(res[1]);
      TABLES.forEach((t, i) => { d[t] = must(res[i + 2]); });
      const [tz, subs, forc, wh, un, wo, hr, ld, skp] = res.slice(TABLES.length + 2);
      d.timezone = (!tz.error && tz.data[0] && tz.data[0].timezone) || "Europe/Rome";
      d.slot_substitutions = subs.error ? null : subs.data; // null = migrazione 0016 non ancora online
      d.slot_forcings = forc.error ? null : forc.data; // null = migrazione 0017 non ancora online
      d.slot_skips = skp.error ? null : skp.data; // null = migrazione 0030 non ancora online
      d.member_work_hours = wh.error ? null : wh.data; // null = migrazione 0019 non ancora online
      d.member_unavailability = un.error ? null : un.data;
      d.member_work_overrides = wo.error ? null : wo.data; // null = migrazione 0020 non ancora online
      d.member_location_days = ld.error ? null : ld.data; // null = migrazione 0029 non ancora online
      d.help_requests = hr.error ? null : hr.data; // null = migrazione 0021 non ancora online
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
      if (!who) return must(await sb.from("slot_substitutions").delete().eq("slot_id", slot).eq("on_date", date));
      must(await sb.from("slot_substitutions").upsert({ slot_id: slot, family_id: fam(), on_date: date,
        member_id: who.type === "member" ? who.id : null, support_id: who.type === "support" ? who.id : null }, { onConflict: "slot_id,on_date" }));
    },
    async setSkip(slot, date, who, on) { // «Rimuovi assegnatario» per un giorno: on = togli, altrimenti rimetti
      const col = who.type === "member" ? "member_id" : "support_id";
      if (!on) return must(await sb.from("slot_skips").delete().eq("slot_id", slot).eq("on_date", date).eq(col, who.id));
      const r = await sb.from("slot_skips").insert({ slot_id: slot, family_id: fam(), on_date: date, [col]: who.id });
      if (r.error && r.error.code !== "23505") must(r); // 23505: gia' tolta (doppio tocco o altro dispositivo)
    },
    async setForce(slot, date, data) { // «Ci sono io» a nome proprio; data nullo = annulla (la riga resta per l'avviso)
      const me = F.d.me.member_id;
      if (!data) return must(await sb.from("slot_forcings").update({ cancelled_at: new Date().toISOString() }).eq("slot_id", slot).eq("on_date", date).eq("member_id", me));
      must(await sb.from("slot_forcings").upsert({ slot_id: slot, family_id: fam(), on_date: date, member_id: me,
        leaves_at: data.leavesAt || null, note: data.note || "", cancelled_at: null }, { onConflict: "slot_id,on_date" }));
    },
    async askHelp(slot, date, recipient) { // «Chiedi aiuto»: il server ricava famiglia e stato, avvisa il destinatario
      must(await sb.from("help_requests").insert({ slot_id: slot, on_date: date, requester_id: F.d.me.member_id, recipient_id: recipient }));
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
    async load() { const d = this.get() || await this.seed(); for (const t of ["member_work_hours", "member_unavailability", "member_work_overrides", "member_location_days"]) d[t] = d[t] || []; return { st: "ok", d }; }, // dati salvati prima della 0019: tabelle nuove vuote
    mut(fn) { const d = this.get() || empty(); for (const t of ["member_work_hours", "member_unavailability", "member_work_overrides", "member_location_days"]) d[t] = d[t] || []; const r = fn(d); this.put(d); return r; },
    async ins(t, row) { return this.mut((d) => { const r = { id: uuid(), created_at: new Date().toISOString(), ...row }; (d[t] = d[t] || []).push(r); return r; }); },
    async ups(t, row, onConflict) { const ks = onConflict.split(","); return this.mut((d) => { const a = (d[t] = d[t] || []); const r = a.find((z) => ks.every((k) => z[k] === row[k])); if (r) { Object.assign(r, row); return r; } const n = { id: uuid(), created_at: new Date().toISOString(), ...row }; a.push(n); return n; }); },
    async upd(t, id, patch) { this.mut((d) => { const r = (d[t] || []).find((z) => z.id === id); if (r) Object.assign(r, patch); }); },
    async del(t, id) {
      this.mut((d) => {
        d[t] = (d[t] || []).filter((z) => z.id !== id);
        const drop = (tb, f) => { d[tb] = d[tb].filter((z) => !f(z)); };
        if (t === "members") { drop("member_work_hours", (z) => z.member_id === id); drop("member_unavailability", (z) => z.member_id === id); drop("member_work_overrides", (z) => z.member_id === id); drop("member_location_days", (z) => z.member_id === id); drop("routines", (z) => z.child_id === id); drop("critical_slots", (z) => z.child_id === id); drop("slot_assignees", (z) => z.member_id === id); }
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
  const daysHtml = (ds) => `<span class="fm-days" aria-label="${t("fam.days")}">${DAYS.map((l, i) => `<i class="${(ds || []).includes(i + 1) ? "on" : ""}">${l}</i>`).join("")}</span>`;
  const dmy = (iso) => { const [, m, d] = String(iso).split("-"); return `${d}/${m}`; };
  const range = (a, b) => (a === b ? dmy(a) : `${dmy(a)}–${dmy(b)}`);
  const tag = (ic, txt, cls = "") => `<span class="fm-tag ${cls}">${ic || ""}${txt != null && txt !== "" ? `<b>${x(txt)}</b>` : ""}</span>`;
  const mem = (id) => F.d.members.find((m) => m.id === id);
  const sup = (id) => F.d.support_people.find((s) => s.id === id);
  const kids = () => F.d.members.filter((m) => m.role !== "adult");
  const editBtn = (k, id) => (isAdult() ? `<button class="cfm fm-ed" data-fa="edit" data-k="${k}" data-id="${id}" aria-label="${t("common.edit")}" title="${t("common.edit")}">${IC.edit}</button>` : "");

  /* ---------- sezioni ---------- */
  function secFamily() {
    const f = F.d.family;
    return `<div class="fm-row"><span class="fm-big">${x(f.name)}</span>${editBtn("family", f.id)}</div>`;
  }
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
  const awayOf = (mid) => (F.d.member_unavailability || []).filter((u) => u.member_id === mid && u.to_date >= new Date().toLocaleDateString("sv-SE")).sort((a, b) => a.from_date.localeCompare(b.from_date));
  const dm = (iso) => { const [, m, d] = String(iso).split("-"); return `${d}/${m}`; };
  function availHtml(m) {
    if (F.d.member_work_hours === null) return "";
    const kid = m.role !== "adult", wl = kid ? t("fam.school") : t("fam.atWork");
    const work = workOf(m.id).map((w) => `<span class="fm-slotlet" title="${wl}${w.location === "home" ? t("fam.atHome") : w.location === "office" ? t("fam.atOffice") : ""}${w.week_parity ? t("fam.weeks", { p: w.week_parity }) : ""}">${kid ? ACT.school[1] : IC.work}${w.location === "home" ? IC.pHome : w.location === "office" ? IC.pOffice : ""}${daysHtml(w.weekdays)}<b>${t5(w.starts)}–${t5(w.ends)}</b>${w.week_parity ? `<em class="fm-parb">${w.week_parity}</em>` : ""}</span>`).join("");
    const away = awayOf(m.id).map((u) => { const inner = `${IC.away}<b>${dm(u.from_date)}${u.to_date !== u.from_date ? "–" + dm(u.to_date) : ""}${u.from_time ? " " + t5(u.from_time) + "–" + t5(u.to_time) : ""}</b>`;
      return isAdult() ? `<button type="button" class="fm-tag away" data-fa="edit" data-k="away" data-id="${u.id}" title="${x(u.note || t("fam.unavailable"))}">${inner}</button>`
        : `<span class="fm-tag away" title="${x(u.note || t("fam.unavailable"))}">${inner}</span>`; }).join("");
    const add = isAdult() && m.role !== "child" ? `<button class="cfm fm-ed" data-fa="edit" data-k="away" data-id="new:${m.id}" aria-label="${t("fam.unavailable")}" title="${t("fam.unavailableTip")}">${IC.away}${IC.plus}</button>` : "";
    return `<div class="fm-avrow">${work}${away}${add}</div>`;
  }
  function secPeople() {
    return F.d.members.slice().sort((a, b) => ["adult", "teen", "child"].indexOf(a.role) - ["adult", "teen", "child"].indexOf(b.role) || byCreated(a, b)).map((m) => {
      const acc = m.user_id ? tag(IC.link, "", "ok") : m.email ? inviteTag(m) : "";
      return `<div class="fm-row">${whoM(m, true)}<span class="fm-name">${x(m.name)}</span>${tag(ROLE[m.role][1], ROLE[m.role][0])}${acc}${editBtn("people", m.id)}</div>${availHtml(m)}`;
    }).join("");
  }
  /** Invito: tratteggiato = in attesa, rosso = scaduto o rifiutato (si rinnova salvando di nuovo l'email). */
  function inviteTag(m) {
    if (!F.d.member_invites) return tag(IC.mail, "", "wait");
    const p = F.d.member_invites.find((i) => i.member_id === m.id && Date.parse(i.expires_at) > Date.now());
    return p ? `<span class="fm-tag wait" title="${t("prop.pending")}">${IC.mail}</span>` : `<span class="fm-tag bad" title="${t("fam.expired")}">${IC.mail}</span>`;
  }
  /** Inviti per me (account senza famiglia): famiglia, persona, chi invita; accetta o rifiuta. */
  function invitesHtml() {
    const list = (F.d && F.d.invites) || [];
    if (!list.length) return "";
    return list.map((i) => `<div class="card fm-invite"><div class="fm-h">${IC.mail}<h2>${x(i.family_name)}</h2></div>
      <div class="fm-row"><i class="fm-who big" style="--o:${PALETTE[0]}" title="${x(i.member_name)}">${x(ini(i.member_name))}</i><span class="fm-name">${x(i.member_name)}${i.invited_by_name ? `<small>${x(i.invited_by_name)}</small>` : ""}</span>${tag((ROLE[i.member_role] || ROLE.adult)[1], (ROLE[i.member_role] || ROLE.adult)[0])}
      <button class="cfm" data-fa="inv-no" data-id="${x(i.invite_id)}" aria-label="${t("prop.decline")}" title="${t("prop.decline")}">${IC.no}</button><button class="btn primary" data-fa="inv-yes" data-id="${x(i.invite_id)}" aria-label="${t("fam.accept")}" title="${t("fam.accept")}">${IC.check}</button></div>
      <p class="form-error" role="alert"></p></div>`).join("");
  }
  const availOf = (sid) => F.d.support_availability.filter((a) => a.support_id === sid);
  function secSupport() {
    return F.d.support_people.slice().sort(byCreated).map((s) => `<div class="fm-row">${whoS(s, true)}<span class="fm-name">${x(s.name)}${s.note ? `<small>${x(s.note)}</small>` : ""}</span>${tag("", SUPPORT_KIND[s.kind] || "")}
      ${s.phone ? `<a class="fm-tag" href="tel:${x(s.phone.replace(/[^0-9+]/g, ""))}">${IC.phone}<b>${x(s.phone)}</b></a>` : ""}
      <span class="fm-av">${availOf(s.id).map((a) => `<span class="fm-slotlet">${daysHtml(a.weekdays)}<b>${t5(a.starts)}–${t5(a.ends)}</b></span>`).join("")}</span>${editBtn("support", s.id)}</div>`).join("");
  }
  function secCars() {
    return F.d.vehicles.slice().sort(byCreated).map((v) => `<div class="fm-row"><span class="fm-ic">${IC.car}</span><span class="fm-name">${x(v.name)}</span>${tag("", VEH_KIND[v.kind] || "")}
      ${tag(IC.seat, String(v.seats))}${v.child_seats ? tag(IC.baby, String(v.child_seats)) : ""}${editBtn("cars", v.id)}</div>`).join("");
  }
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
  function slotFromRoutine(rid) {
    if (window.FJ_FORME) return FJ_FORME.turnoDaRoutine(rid); // con il bundle: definizione in web/src/moduli/definizioni.ts
    const r = F.d.routines.find((z) => z.id === rid); if (!r) return;
    const f = FORMS.slots(null); if (!f) return;
    f.pick("routine", r.id); f.pick("activity", "school"); f.pick("direction", isOut(r) ? "out" : "in");
    const miss = missingDays(F.d, r); if (miss.length) f.set("days", miss);
  }
  const hasSlot = (r) => covered(F.d, r);
  const slotFromBtn = (r) => (isAdult() && !hasSlot(r) ? `<button class="cfm fm-ed fm-mk" data-fa="slotfrom" data-id="${r.id}" title="${t("fam.slotFrom")}" aria-label="${t("fam.slotFrom")}">${IC.plus}${IC.slot}</button>` : "");
  function secRoutine() {
    return kids().map((k) => {
      const rs = F.d.routines.filter((r) => r.child_id === k.id).sort((a, b) => String(a.starts).localeCompare(String(b.starts)));
      if (!rs.length) return "";
      return `<div class="fm-group">${whoM(k, true)}<div class="fm-glist">${rs.map((r) => `<div class="fm-row">${daysHtml(r.weekdays)}<b class="fm-time">${t5(r.starts)}–${t5(r.ends)}</b><span class="fm-name">${x(r.title)}${r.location ? `<small>${x(r.location)}</small>` : ""}</span>${editBtn("routine", r.id)}</div>`).join("")}</div></div>`;
    }).join("");
  }
  const chainOf = (sid) => F.d.slot_assignees.filter((a) => a.slot_id === sid).sort((a, b) => a.position - b.position);
  function chainHtml(sid) {
    const ch = chainOf(sid);
    if (!ch.length) return `<span class="fm-tag bad" title="${t("fam.nobody")}">${IC.close}</span>`;
    return `<span class="fm-chain">${ch.map((a, i) => (i ? IC.next : "") + (a.member_id ? whoM(mem(a.member_id), i === 0) : whoS(sup(a.support_id), i === 0))).join("")}</span>`;
  }
  /** Mini-calendario della settimana tipo: una colonna per giorno, i turni in ordine d'ora con figlio, tipo e responsabile principale. */
  const slotView = () => (localStorage.getItem("fmSlots") === "list" ? "list" : "cal");
  function slotsCal() {
    const slots = F.d.critical_slots.slice().sort((a, b) => String(a.at).localeCompare(String(b.at)));
    const col = (i) => slots.filter((s) => (s.weekdays || []).includes(i + 1)).map((s) => {
      const first = chainOf(s.id)[0], r = first ? (first.member_id ? whoM(mem(first.member_id)) : whoS(sup(first.support_id))) : `<i class="fm-x" title="${t("fam.nobody")}">${IC.close}</i>`;
      const kl = slotKl(s), ki = slotIc(s);
      return `<button type="button" class="fm-mc${first ? "" : " bad"}" data-fa="edit" data-k="slots" data-id="${s.id}" title="${x(kl + " " + t5(s.at) + (s.location ? " · " + s.location : ""))}">${ki}<b>${t5(s.at)}</b>${whoM(mem(s.child_id))}<span class="fm-mcl"></span>${r}</button>`;
    }).join("") || '<span class="fm-mce">—</span>';
    return `<div class="fm-mcal" role="table" aria-label="${t("fam.weekShifts")}">${DAYS.map((d, i) => `<div class="fm-mcd${i > 4 ? " we" : ""}"><span class="fm-mch">${d}</span>${col(i)}</div>`).join("")}</div>`;
  }
  const slotSeg = () => `<div class="mseg fm-vseg" role="group" aria-label="${t("fam.shiftView")}">${[["cal", IC.cal, t("fam.calendar")], ["list", IC.list, t("view.list")]].map(([k, ic, l]) => `<button type="button" data-fa="slotview" data-v="${k}" aria-pressed="${slotView() === k}" title="${l}" aria-label="${l}">${ic}</button>`).join("")}</div>`;
  function secSlots() {
    if (slotView() === "cal" && F.d.critical_slots.length) return uncoveredHtml() + slotSeg() + slotsCal() + slotsExtra();
    return uncoveredHtml() + (F.d.critical_slots.length ? slotSeg() : "") + slotsList();
  }
  function slotsExtra() { return slotsList(true); }
  function slotsList(onlyEx) {
    const vs = (id) => F.d.vehicles.find((v) => v.id === id);
    const rows = F.d.critical_slots.slice().sort((a, b) => String(a.at).localeCompare(String(b.at))).map((s) => {
      const kl = slotKl(s), ki = slotIc(s);
      return `<div class="fm-row fm-slot">${whoM(mem(s.child_id), true)}${tag(ki, s.label || kl)}<b class="fm-time big">${t5(s.at)}</b>${daysHtml(s.weekdays)}
        <span class="fm-name">${s.location ? `<small>${x(s.location)}</small>` : ""}</span>${tag(IC.road, s.travel_minutes + "'")}${s.needs_car ? tag(IC.car, s.vehicle_id && vs(s.vehicle_id) ? vs(s.vehicle_id).name : "", "car") : ""}
        ${chainHtml(s.id)}${editBtn("slots", s.id)}</div>`;
    }).join("");
    const ex = F.d.slot_exceptions.slice().sort((a, b) => String(a.starts_on).localeCompare(String(b.starts_on)));
    const slotName = (id) => { const s = F.d.critical_slots.find((z) => z.id === id); if (!s) return ""; const k = mem(s.child_id); return `${whoM(k)}${tag(slotIc(s), t5(s.at))}`; };
    const exHtml = `<div class="fm-sub"><span class="fm-subh">${IC.ban}<b>${t("fam.holidays")}</b><em>${ex.length}</em>${isAdult() ? `<button class="cfm" data-fa="add" data-k="except" aria-label="${t("fam.addHolidays")}">${IC.plus}</button>` : ""}</span>
      ${ex.map((e) => `<div class="fm-row">${tag(IC.cal, range(e.starts_on, e.ends_on))}${tag("", REASON[e.reason] || "")}${e.slot_id ? slotName(e.slot_id) : tag(IC.slot, t("fam.all"))}<span class="fm-name">${e.note ? `<small>${x(e.note)}</small>` : ""}</span>${editBtn("except", e.id)}</div>`).join("")}</div>`;
    return (onlyEx ? "" : rows) + (rows || ex.length ? exHtml : "");
  }
  /** Quanti turni dei prossimi 7 giorni non sono coperti (stesso motore del calendario). */
  function uncoveredCount() {
    try {
      const inp = typeof state !== "undefined" && state.cov && state.cov.input;
      if (!inp || !window.COVERAGE) return 0;
      const from = new Date().toLocaleDateString("sv-SE");
      return COVERAGE.computeCoverage({ ...inp, events: (state.covIn && state.covIn.events) || [] }, from, 7).filter((o) => o.status === "uncovered").length;
    } catch { return 0; }
  }
  function uncoveredHtml() {
    const n = uncoveredCount();
    return n ? `<div class="fm-unc" title="${t("fam.uncoveredTip")}">${IC.close}<b>${n}</b><small>${t("fam.uncovered")}</small></div>` : "";
  }
  function secCals() {
    return F.d.calendars.slice().sort((a, b) => (a.owner_member_id ? 1 : 0) - (b.owner_member_id ? 1 : 0) || String(a.name).localeCompare(String(b.name))).map((c) => {
      const o = c.owner_member_id ? whoM(mem(c.owner_member_id), true) : `<i class="fm-who big" style="--o:var(--casa)" title="Comune">${x(ini(c.display_name || "Comune"))}</i>`;
      const shown = c.display_name || (c.owner_member_id ? "" : "Comune");
      const field = isAdult() ? `<input class="fm-calname" data-cal="${c.id}" value="${x(shown)}" placeholder="${x(c.name)}" maxlength="40" aria-label="${t("fam.calName")}"><button class="cfm" data-fa="cal-save" data-id="${c.id}" aria-label="${t("common.save")}" title="${t("common.save")}">${IC.check}</button>`
        : `<span class="fm-name">${x(shown || c.name)}</span>`;
      return `<div class="fm-row">${o}${field}<small class="fm-g" title="Google">${x(c.name)}</small></div>`;
    }).join("");
  }
  const SEC = { family: secFamily, people: secPeople, support: secSupport, cars: secCars, routine: secRoutine, slots: secSlots, cals: secCals };
  const COUNT = { family: () => 1, people: () => F.d.members.length, support: () => F.d.support_people.length, cars: () => F.d.vehicles.length,
    routine: () => F.d.routines.length, slots: () => F.d.critical_slots.length, cals: () => F.d.calendars.length };
  const ADDABLE = new Set(["people", "support", "cars", "routine", "slots"]);

  function section([k, title, ic]) {
    const body = SEC[k]();
    const add = isAdult() && ADDABLE.has(k) ? `<button class="cfm" data-fa="add" data-k="${k}" aria-label="${t("common.add")}" title="${t("common.add")}">${IC.plus}</button>` : "";
    const none = body.trim() ? body : isAdult() && ADDABLE.has(k) ? `<button class="fm-empty" data-fa="add" data-k="${k}" aria-label="${t("common.add")}">${IC.plus}</button>` : `<div class="fm-empty">—</div>`;
    // domanda della guida: «Qualcuno lavora a turni?» (settimane A/B). Senza un sì le settimane alternate restano nascoste.
    const q = k === "people" && isAdult() && (F.mode === "wizard" || shiftWork()) ? `<div class="fm-q"><span>${t("fam.shiftQ")}</span><span class="mseg" role="group">${[["1", t("common.yes")], ["0", t("common.no")]].map(([v, l]) => `<button type="button" data-fa="shift" data-v="${v}" aria-pressed="${shiftWork() === (v === "1")}">${l}</button>`).join("")}</span></div>` : "";
    return `<section class="fm-sec" id="fm-${k}"><div class="fm-h">${ic}<h2>${title}</h2>${k !== "family" ? `<em>${COUNT[k]()}</em>` : ""}${add}</div>${q}${none}</section>`;
  }
  /** Settimane A/B visibili solo se scelto nella guida (su questo dispositivo) o se ci sono gia' orari A/B salvati. */
  function shiftWork() {
    const ls = localStorage.getItem("famShift");
    if (ls !== null) return ls === "1";
    return !!(F.d && (F.d.member_work_hours || []).some((w) => w.week_parity));
  }

  /* ---------- pagina ---------- */
  function setHead() {
    if (window.FJ_TITOLO) return; // con il bundle: web/src/guscio/Titolo.tsx
    const tt = document.getElementById("title"), s = document.getElementById("subtitle");
    tt.textContent = t("tab.family");
    s.textContent = F.d && F.d.family ? F.d.family.name : "";
  }
  const view = () => document.getElementById("view");
  const demoBar = () => (F.demo ? `<div class="fm-demo">${IC.eye}<b>${t("fam.preview")}</b><small>${t("fam.localOnly")}</small><button class="cfm" data-fa="demo-example" title="${x(COVT().ui.example)}">${IC.slot}<small>${x(COVT().ui.example)}</small></button><button class="cfm" data-fa="demo-reset" title="${t("fam.fromScratch")}">${IC.routine}<small>${t("fam.fromScratch")}</small></button><button class="cfm" data-fa="demo-off" title="${t("common.exit")}">${IC.close}</button></div>` : "");

  function createForm() {
    return `<form class="fm-create card" id="fm-create"><div class="fm-h">${IC.home}<h2>${t("fam.newFamily")}</h2></div>
      <label>${t("fam.family")}<input name="family" required maxlength="60" autocomplete="off"></label>
      <label>${t("fam.yourName")}<input name="me" required maxlength="40" autocomplete="given-name"></label>
      ${fieldHtml({ k: "color", type: "color", label: t("fam.color"), value: PALETTE[0] })}
      <p class="form-error" id="fm-create-err" role="alert"></p>
      <div class="actions"><button class="btn primary" type="submit">${IC.check} ${t("fam.create")}</button></div></form>`;
  }

  /** Avvia la lettura dei dati se la pagina e' in attesa (idle); a fine lettura ridisegna. */
  F.kick = () => { if (F.st === "idle") { F.st = "loading"; F.reload().then(() => { if (state.tab === "family") F.render(); }); } };
  F.render = () => {
    // aperta dalla Settimana («Modifica tutti i giorni»): salvare non deve disegnare la pagina Famiglia sopra la settimana
    if (typeof state !== "undefined" && state.tab !== "family") return;
    if (window.syncUrl) syncUrl(); // Guida / Tutto cambiano l'indirizzo
    // pagina gia' in Preact (web/src/pagine/Famiglia.tsx): qui si legge solo il database e si chiede il ridisegno
    if (window.FJ_MIGRATE && FJ_MIGRATE.has("family")) { F.kick(); dispatchEvent(new Event("fj:render")); return; }
    setHead();
    const v = view();
    F.kick();
    if (F.st === "loading") { v.innerHTML = '<div class="skeleton"></div>'.repeat(4); return; }
    if (!F.demo && F.st === "nologin") { v.innerHTML = `<div class="err login"><button class="btn" id="login-go">${t("menu.login")}</button> <button class="btn" data-fa="demo-on">${IC.eye} ${t("fam.preview")}</button></div>`; return; }
    if (!F.demo && F.st === "missing") {
      v.innerHTML = `<div class="card fm-note"><div class="fm-h">${IC.ban}<h2>Database</h2></div><div class="fm-row">${tag("", "0012", "bad")}<span class="fm-name">${t("fam.notOnline")}</span><button class="btn primary" data-fa="demo-on">${IC.eye} ${t("fam.preview")}</button></div></div>`;
      return;
    }
    if (F.st === "error") { v.innerHTML = `<div class="err">${x(F.err)}<div class="actions"><button class="btn" data-fa="retry">${t("common.retry")}</button></div></div>`; return; }
    if (!F.d.family) { v.innerHTML = demoBar() + invitesHtml() + stepBar(true) + createForm(); return; }
    const mode = `<div class="me"><div class="seg" role="group" aria-label="${t("view.group")}">${[["wizard", t("fam.guide")], ["all", t("fam.everything")]].map(([k, l]) => `<button data-fa="mode" data-v="${k}" aria-pressed="${F.mode === k}">${l}</button>`).join("")}</div>${isAdult() ? "" : tag(IC.eye, t("fam.readOnly"))}</div>`;
    if (F.mode === "wizard") {
      const st = SECTIONS[F.step];
      const nav = `<div class="actions fm-nav"><button class="btn" data-fa="step" data-v="${F.step - 1}" ${F.step ? "" : "disabled"}>‹</button><span class="fm-pos">${F.step + 1} / ${SECTIONS.length}</span>${F.step < SECTIONS.length - 1
        ? `<button class="btn primary" data-fa="step" data-v="${F.step + 1}">${t("fam.next")}</button>` : `<button class="btn primary" data-fa="mode" data-v="all">${IC.check} ${t("fam.done")}</button>`}</div>`;
      v.innerHTML = demoBar() + mode + stepBar(false) + section(st) + nav;
    } else v.innerHTML = demoBar() + mode + SECTIONS.map(section).join("");
  };
  function stepBar(onlyFirst) {
    return `<nav class="fm-steps" aria-label="${t("fam.steps")}">${SECTIONS.map(([k, l, ic], i) => {
      const n = onlyFirst || k === "family" ? "" : COUNT[k]();
      return `<button data-fa="step" data-v="${i}" aria-current="${(onlyFirst ? 0 : F.step) === i && (onlyFirst || F.mode === "wizard") ? "step" : "false"}" ${onlyFirst && i ? "disabled" : ""} title="${l}">${ic}<small>${l}</small>${n !== "" ? `<em class="${n ? "" : "zero"}">${n}</em>` : ""}</button>`;
    }).join("")}</nav>`;
  }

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
    if (typeof INITIAL !== "undefined") INITIAL.casa = ini(n).slice(0, 1);
  }

  /* ---------- moduli (finestra) ---------- */
  function fieldHtml(f) {
    const box = (inner) => `<div class="fm-f" data-field="${f.k}" data-type="${f.type}"><span class="fm-l">${x(f.label)}</span>${inner}</div>`;
    const v = f.value;
    switch (f.type) {
      case "days": return box(`<span class="fm-dayset">${DAYS.map((d, i) => `<button type="button" data-day="${i + 1}" aria-pressed="${(v || []).includes(i + 1)}">${d}</button>`).join("")}</span>`);
      case "seg": case "pick": return box(`<span class="fm-seg${f.type === "pick" ? " pick" : ""}"${f.none ? ' data-none="1"' : ""}>${f.opts.map(([k, html]) => `<button type="button" data-v="${x(k)}" aria-pressed="${String(v) === String(k)}">${html}</button>`).join("") || "—"}</span>`);
      case "color": return box(`<span class="fm-seg fm-colors">${PALETTE.map((c) => `<button type="button" data-v="${c}" aria-pressed="${v === c}" style="--o:${c}" aria-label="${t("fam.colorN", {p0: c})}"><i></i></button>`).join("")}</span>`);
      case "order": return box(`<ol class="fm-ord">${(v || []).map((k) => ordLi(k, f.opts)).join("")}</ol><div class="fm-pool">${f.opts.map(([k, html]) => `<button type="button" class="fm-pick" data-addp="${k}" ${(v || []).includes(k) ? "hidden" : ""}>${html}</button>`).join("")}</div>`);
      case "avail": return box(`<div class="fm-avl"${f.parity ? ' data-par="1"' : ""}${f.loc ? ' data-loc="1"' : ""}>${(v || []).slice().sort((a, b) => String(a.starts).localeCompare(String(b.starts))).map((a) => availRow(a, f.parity, f.loc)).join("")}</div><button type="button" class="cfm fm-addfascia" data-addav="1" aria-label="${t("fam.addBand")}" title="${t("fam.addBandTip")}">${IC.plus}<small>${t("fam.band")}</small></button>${f.parity ? `<label class="fm-parfrom" title="${t("fam.parFromTip")}">${IC.cal}<small>${t("fam.parFrom")}</small><input type="date" data-parfrom value="${x(f.parityFrom || "")}"></label>` : ""}`);
      default: return `<label class="fm-f" data-field="${f.k}" data-type="input">${x(f.label)}<input name="${f.k}" type="${f.type}" value="${x(v ?? "")}"${f.req ? " required" : ""}${f.max ? ` maxlength="${f.max}"` : ""}${f.min != null ? ` min="${f.min}"` : ""}${f.maxv != null ? ` max="${f.maxv}"` : ""}${f.ph ? ` placeholder="${x(f.ph)}"` : ""} autocomplete="off"></label>`;
    }
  }
  const ordLi = (k, opts) => { const o = opts.find(([z]) => z === k); return `<li data-v="${k}">${o ? o[1] : "?"}<span class="fm-mv"><button type="button" data-mv="up" aria-label="${t("fam.up")}">${IC.up}</button><button type="button" data-mv="down" aria-label="${t("fam.down")}">${IC.down}</button><button type="button" data-mv="rm" aria-label="${t("fam.remove")}">${IC.close}</button></span></li>`; };
  const parBtns = (a) => `<span class="fm-par" role="group" aria-label="${t("fam.weeksGroup")}">${[["", t("fam.everyWeekShort")], ["A", "A"], ["B", "B"]].map(([k, l]) => `<button type="button" data-par="${k}" aria-pressed="${(a.week_parity || "") === k}" title="${k ? t("fam.onlyWeeks", { k }) : t("fam.everyWeek")}">${l}</button>`).join("")}</span>`;
  const locBtns = (a) => `<span class="fm-loc" role="group" aria-label="${t("fam.location")}">${[["home", IC.pHome, t("cal.home")], ["office", IC.pOffice, t("cal.office")]].map(([k, ic, l]) => `<button type="button" data-loc="${k}" aria-pressed="${a.location === k}" aria-label="${l}" title="${l}">${ic}</button>`).join("")}</span>`;
  const availRow = (a, par, loc) => `<div class="fm-avr"><span class="fm-dayset">${DAYS.map((d, i) => `<button type="button" data-day="${i + 1}" aria-pressed="${(a.weekdays || []).includes(i + 1)}">${d}</button>`).join("")}</span><input type="time" value="${x(String(a.starts || "15:00").slice(0, 5))}" aria-label="${t("common.from")}"><input type="time" value="${x(String(a.ends || "19:00").slice(0, 5))}" aria-label="${t("common.at")}">${par ? parBtns(a) : ""}${loc ? locBtns(a) : ""}<button type="button" class="cfm" data-rmav="1" aria-label="${t("fam.remove")}">${IC.close}</button></div>`;

  function readForm(form, spec) {
    const out = {};
    for (const f of spec) {
      const el = form.querySelector(`[data-field="${f.k}"]`);
      if (!el) continue;
      if (f.type === "days") out[f.k] = [...el.querySelectorAll("[data-day][aria-pressed=true]")].map((b) => +b.dataset.day);
      else if (f.type === "seg" || f.type === "pick" || f.type === "color") { const b = el.querySelector("[data-v][aria-pressed=true]"); out[f.k] = b ? b.dataset.v : null; }
      else if (f.type === "order") out[f.k] = [...el.querySelectorAll("li[data-v]")].map((li) => li.dataset.v);
      else if (f.type === "avail") out[f.k] = [...el.querySelectorAll(".fm-avr")].map((r) => { const pb = r.querySelector(".fm-par [aria-pressed=true]"), pf = el.querySelector("[data-parfrom]");
        return { weekdays: [...r.querySelectorAll("[data-day][aria-pressed=true]")].map((b) => +b.dataset.day), starts: r.querySelectorAll("input[type=time]")[0].value, ends: r.querySelectorAll("input[type=time]")[1].value,
          location: (r.querySelector(".fm-loc [aria-pressed=true]") || { dataset: {} }).dataset.loc || null, week_parity: pb && pb.dataset.par ? pb.dataset.par : null, parityFrom: pf ? pf.value || null : null }; });
      else out[f.k] = el.querySelector("input").value.trim();
    }
    return out;
  }

  let dlg = null, current = null;
  function dialog() {
    if (dlg) return dlg;
    dlg = document.createElement("dialog");
    dlg.id = "fam-dlg";
    dlg.innerHTML = `<form method="dialog" class="fm-form" novalidate></form>`;
    document.body.appendChild(dlg);
    const form = dlg.querySelector("form");
    form.addEventListener("submit", async (ev) => {
      ev.preventDefault();
      if (!current) return;
      const err = form.querySelector(".form-error"), btn = form.querySelector("[type=submit]");
      err.textContent = "";
      try {
        const vals = readForm(form, current.spec);
        const bad = current.check && current.check(vals);
        if (bad) { err.textContent = bad; return; }
        btn.disabled = true;
        await current.save(vals);
        dlg.close();
        await F.reload(); F.render(); document.dispatchEvent(new Event("fam-changed"));
      } catch (e) { if (e.chipHtml) err.innerHTML = e.chipHtml; else err.textContent = e.message; } finally { btn.disabled = false; }
    });
    form.addEventListener("click", async (ev) => {
      const b = ev.target.closest("button");
      if (!b || !form.contains(b)) return;
      const fld = b.closest("[data-field]");
      if (b.dataset.day) { b.setAttribute("aria-pressed", b.getAttribute("aria-pressed") !== "true"); return; }
      if (b.dataset.v && fld) {
        const seg = b.closest(".fm-seg"), was = b.getAttribute("aria-pressed") === "true";
        seg.querySelectorAll("[data-v]").forEach((z) => z.setAttribute("aria-pressed", "false"));
        b.setAttribute("aria-pressed", was && seg.dataset.none ? "false" : "true");
        const f = current.spec.find((z) => z.k === fld.dataset.field);
        if (f && f.onpick) f.onpick(was && seg.dataset.none ? null : b.dataset.v, domApi(form));
        return;
      }
      if (b.dataset.addp) { // aggiunge in coda all'ordine (principale = il primo)
        const f = current.spec.find((z) => z.k === fld.dataset.field);
        fld.querySelector(".fm-ord").insertAdjacentHTML("beforeend", ordLi(b.dataset.addp, f.opts));
        b.hidden = true; return;
      }
      if (b.dataset.mv) {
        const li = b.closest("li");
        if (b.dataset.mv === "up" && li.previousElementSibling) li.parentNode.insertBefore(li, li.previousElementSibling);
        else if (b.dataset.mv === "down" && li.nextElementSibling) li.parentNode.insertBefore(li.nextElementSibling, li);
        else if (b.dataset.mv === "rm") { const p = fld.querySelector(`[data-addp="${li.dataset.v}"]`); if (p) p.hidden = false; li.remove(); }
        return;
      }
      if (b.dataset.loc && b.closest(".fm-loc")) { const was = b.getAttribute("aria-pressed") === "true"; b.closest(".fm-loc").querySelectorAll("button").forEach((z) => z.setAttribute("aria-pressed", "false")); b.setAttribute("aria-pressed", String(!was)); return; }
      if (b.dataset.par !== undefined && b.closest(".fm-par")) { b.closest(".fm-par").querySelectorAll("button").forEach((z) => z.setAttribute("aria-pressed", String(z === b))); return; }
      if (b.dataset.addav) { const l = fld.querySelector(".fm-avl"); l.insertAdjacentHTML("beforeend", availRow({ weekdays: [1, 2, 3, 4, 5] }, l.dataset.par === "1", l.dataset.loc === "1")); return; }
      if (b.dataset.rmav) { b.closest(".fm-avr").remove(); return; }
      if (b.dataset.fx === "cancel") { dlg.close(); return; }
      if (b.dataset.fx === "del") {
        if (!b.classList.contains("armed")) { b.classList.add("armed"); b.innerHTML = IC.trash + t("fam.deleteQ"); setTimeout(() => { if (b.isConnected) { b.classList.remove("armed"); b.innerHTML = IC.trash; } }, 4000); return; }
        b.disabled = true;
        try { await current.remove(); dlg.close(); await F.reload(); F.render(); document.dispatchEvent(new Event("fam-changed")); } catch (e) { form.querySelector(".form-error").textContent = e.message; b.disabled = false; }
      }
    });
    return dlg;
  }
  /** Il modulo visto da onpick e da slotFromRoutine nel motore classico (il motore Preact ha lo stesso oggetto: get/set/pick/nascondi). */
  const domApi = (form) => {
    const el = (k) => form.querySelector(`[data-field="${k}"]`);
    return {
      get(k) { const e = el(k); if (!e) return null; const ty = e.dataset.type;
        if (ty === "days") return [...e.querySelectorAll("[data-day][aria-pressed=true]")].map((b) => +b.dataset.day);
        if (ty === "input") return e.querySelector("input").value;
        const b = e.querySelector("[data-v][aria-pressed=true]"); return b ? b.dataset.v : null; },
      set(k, v) { const e = el(k); if (!e) return; const ty = e.dataset.type; if (ty === "days") setDays(form, k, v); else if (ty === "input") setInput(form, k, v); else setPick(form, k, v); },
      pick(k, v) { const b = form.querySelector(`[data-field="${k}"] [data-v="${v}"]`); if (b) b.click(); },
      nascondi(k, h) { const e = el(k); if (e) e.hidden = h; },
    };
  };
  function openForm(title, ic, spec, save, remove, check) {
    if (window.FJ_MODULO) return FJ_MODULO.apri({ title, ic, spec, palette: PALETTE, save, remove, check, fatto: async () => { await F.reload(); F.render(); document.dispatchEvent(new Event("fam-changed")); } });
    const d = dialog();
    current = { spec, save, remove, check };
    d.querySelector("form").innerHTML = `<div class="fm-h">${ic}<h2>${x(title)}</h2></div>${spec.map(fieldHtml).join("")}<p class="form-error" role="alert"></p>
      <div class="actions">${remove ? `<button type="button" class="cfm del" data-fx="del" aria-label="${t("fam.delete")}" title="${t("fam.delete")}">${IC.trash}</button>` : ""}<button type="button" class="btn" data-fx="cancel">${t("common.cancel")}</button><button type="submit" class="btn primary">${IC.check} ${t("common.save")}</button></div>`;
    d.showModal();
    return domApi(d.querySelector("form"));
  }
  const setPick = (form, k, v) => { const el = form.querySelector(`[data-field="${k}"]`); if (el) el.querySelectorAll("[data-v]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.v === String(v)))); };
  const setDays = (form, k, ds) => { const el = form.querySelector(`[data-field="${k}"]`); if (el) el.querySelectorAll("[data-day]").forEach((b) => b.setAttribute("aria-pressed", String(ds.includes(+b.dataset.day)))); };
  const setInput = (form, k, v) => { const el = form.querySelector(`[data-field="${k}"] input`); if (el) el.value = v; };
  const need = (cond, msg) => (cond ? null : msg);

  /* ---------- moduli per tipo ---------- */
  const fam = () => F.d.family.id;
  const FORMS = {
    family(id) {
      openForm(t("fam.family"), IC.home, [{ k: "name", type: "text", label: t("fam.name"), value: F.d.family.name, req: true, max: 60 }],
        (v) => api().renameFamily(id, v.name), null, (v) => need(v.name, t("fam.nameQ")));
    },
    people(id) {
      const m = id ? mem(id) : null, self = m && F.d.me && m.id === F.d.me.member_id;
      const spec = [{ k: "name", type: "text", label: t("fam.name"), value: m ? m.name : "", req: true, max: 40 },
        ...(self ? [] : [{ k: "role", type: "seg", label: t("fam.role"), value: m ? m.role : "child", opts: Object.entries(ROLE).map(([k, [l, ic]]) => [k, `${ic}<small>${l}</small>`]) }]),
        { k: "color", type: "color", label: t("fam.color"), value: m && m.color ? m.color : PALETTE[F.d.members.length % PALETTE.length] },
        ...(m && m.user_id ? [] : [{ k: "email", type: "email", label: t("fam.email"), value: m ? m.email || "" : "", max: 120, ph: t("fam.emailPh") }]),
        ...(m && F.d.member_work_hours !== null ? [{ k: "work", type: "avail", parity: shiftWork(), loc: m.role === "adult", label: m.role === "adult" ? t("fam.workNa") : t("fam.schoolNa"), value: workOf(m.id), parityFrom: ((workOf(m.id).find((w) => w.week_parity) || {}).parity_from) || "" }] : [])];
      const canDel = m && !self && !m.user_id;
      let made = m ? m.id : null; // creazione non atomica: dopo il primo inserimento riuscito un nuovo «Salva» aggiorna
      openForm(m ? m.name : t("fam.person"), IC.people, spec, async (v) => {
        const row = { name: v.name, color: v.color };
        if (!self) row.role = v.role || "child";
        if ("email" in v) row.email = row.role === "child" ? null : v.email || null;
        if (made) await api().upd("members", made, row);
        else made = (await api().ins("members", { ...row, family_id: fam() })).id;
        await api().afterMember(); // tutori mancanti (nuovo figlio, nuovo adulto, cambio di ruolo): l'errore si vede
        if (m && v.work) {
          const kid = (row.role || m.role) !== "adult"; let old = workOf(m.id); const today = new Date().toLocaleDateString("sv-SE");
          const useLoc = !kid && (v.work.some((a) => a.location) || old.some((w) => "location" in w)); // postazione (0029): solo adulti
          const mk = (withLoc) => v.work.map((a) => ({ member_id: m.id, family_id: fam(), weekdays: a.weekdays, starts: a.starts, ends: a.ends, ...(kid ? { label: "Scuola" } : {}), ...(withLoc ? { location: a.location || null } : {}), ...(a.week_parity ? { week_parity: a.week_parity, parity_from: mondayOf(a.parityFrom || today) } : {}) }));
          try { await replaceRows("member_work_hours", old, mk(useLoc)); }
          catch (e) {
            if (useLoc && colMissing(e, ["location"])) { // 0029 non ancora online: salvo senza postazione e lo dico
              await replaceRows("member_work_hours", old, mk(false)); await F.reload(); old = workOf(m.id);
              throw chipError("0029", t("fam.notOnline"));
            }
            if (row.role === "child" || (!row.role && m.role === "child")) throw chipError("0028", t("fam.notOnline")); throw e; } // prima della 0028 il database rifiuta i figli
        }
      }, canDel ? () => api().del("members", m.id) : null, (v) => need(v.name, t("fam.nameQ")) || need(!v.email || /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v.email), t("fam.emailQ")) || need(!v.work || v.work.every((a) => a.weekdays.length && a.starts && a.ends && a.ends > a.starts), t("fam.bandQ")));
    },
    away(id) {
      const isNew = String(id).startsWith("new:"), u = isNew ? null : (F.d.member_unavailability || []).find((z) => z.id === id), mid = isNew ? id.slice(4) : u && u.member_id, m = mem(mid);
      if (!m) return;
      const today = new Date().toLocaleDateString("sv-SE");
      const spec = [{ k: "from", type: "date", label: t("fam.from"), value: u ? u.from_date : today, req: true },
        { k: "to", type: "date", label: t("fam.toIncl"), value: u ? u.to_date : today, req: true },
        { k: "ft", type: "time", label: t("fam.fromTime"), value: u && u.from_time ? t5(u.from_time) : "" },
        { k: "tt", type: "time", label: t("common.at"), value: u && u.to_time ? t5(u.to_time) : "" },
        { k: "note", type: "text", label: t("common.note"), value: u ? u.note || "" : "", max: 120, ph: t("fam.awayPh") }];
      openForm(t("fam.nameUnavailable", {name: m.name}), IC.away, spec, async (v) => {
        const row = { from_date: v.from, to_date: v.to, from_time: v.ft || null, to_time: v.ft ? v.tt : null, note: v.note };
        if (u) return api().upd("member_unavailability", u.id, row);
        await api().ins("member_unavailability", { ...row, member_id: m.id, family_id: fam() });
      }, u ? () => api().del("member_unavailability", u.id) : null,
      (v) => need(v.from && v.to && v.to >= v.from, t("fam.datesQ")) || need(!v.ft === !v.tt, t("fam.bothTimes")) || need(!v.ft || v.tt > v.ft, t("fam.timeQ")));
    },
    /** Variazione dell'orario di lavoro per UN giorno: id = "memberId|YYYY-MM-DD". */
    day(id) {
      const [mid, date] = String(id).split("|"), m = mem(mid); if (!m || !date) return;
      const o = (F.d.member_work_overrides || []).find((z) => z.member_id === mid && z.on_date === date);
      const std = (F.d.member_work_hours || []).filter((w) => w.member_id === mid);
      const ld = (F.d.member_location_days || []).find((z) => z.member_id === mid && z.on_date === date), adult = m.role === "adult";
      const spec = [{ k: "free", type: "seg", label: t("fam.thatDay"), value: o ? (o.starts ? "no" : "si") : "std", opts: [["std", t("fam.asUsual")], ["si", t("fam.freeDay")], ["no", t("fam.otherHours")]] },
        { k: "st", type: "time", label: t("fam.workFrom"), value: o && o.starts ? t5(o.starts) : "" },
        { k: "en", type: "time", label: t("common.at"), value: o && o.ends ? t5(o.ends) : "" },
        { k: "note", type: "text", label: t("common.note"), value: o ? o.note || "" : "", max: 120, ph: t("fam.dayPh") },
        ...(adult ? [{ k: "loc", type: "seg", label: t("fam.location"), value: ld ? ld.location : "", opts: [["", t("fam.asUsualSmall")], ["home", IC.pHome + t("fam.homeSmall")], ["office", IC.pOffice + t("fam.officeSmall")]] }] : [])];
      openForm(t("fam.dayTitle", { name: m.name, what: m.role === "adult" ? t("fam.workLc") : t("fam.schoolLc"), date: date.split("-").reverse().join("/") }), m.role === "adult" ? IC.work : ACT.school[1], spec, async (v) => {
        if (v.free === "std") { if (o) await api().del("member_work_overrides", o.id); } // orario come sempre (eventuale variazione tolta)
        else {
          const row = { starts: v.free === "si" ? null : v.st, ends: v.free === "si" ? null : v.en, note: v.note };
          if (o) await api().upd("member_work_overrides", o.id, row);
          else await api().ins("member_work_overrides", { ...row, member_id: m.id, family_id: fam(), on_date: date });
        }
        if (adult && (v.loc || ld)) { // postazione del giorno (0029): scelta = upsert, «come sempre» = riga tolta
          if (F.d.member_location_days === null) throw chipError("0029", t("fam.notOnline"));
          try {
            if (v.loc) await api().ups("member_location_days", { member_id: m.id, family_id: fam(), on_date: date, location: v.loc }, "member_id,on_date");
            else if (ld) await api().del("member_location_days", ld.id);
          } catch (e) { if (/member_location_days|schema cache|does not exist/i.test(String(e && e.message))) throw chipError("0029", t("fam.notOnline")); throw e; }
        }
      }, o ? () => api().del("member_work_overrides", o.id) : null,
      (v) => need(v.free === "si" || v.free === "std" || (v.st && v.en && v.en > v.st), t("fam.timeQ")));
    },
    support(id) {
      const s = id ? sup(id) : null;
      const spec = [{ k: "name", type: "text", label: t("fam.name"), value: s ? s.name : "", req: true, max: 40 },
        { k: "kind", type: "seg", label: t("fam.who"), value: s ? s.kind : "grandparent", opts: Object.entries(SUPPORT_KIND).map(([k, l]) => [k, `<small>${l}</small>`]),
          onpick: (k, f) => { if (k === "babysitter") f.set("paid", "true"); } },
        { k: "paid", type: "seg", label: t("fam.paid"), value: String(s ? (s.paid != null ? !!s.paid : s.kind === "babysitter") : false), opts: [["false", IC.no], ["true", COIN + t("fam.yesSmall")]] },
        { k: "phone", type: "tel", label: t("fam.phone"), value: s ? s.phone || "" : "", max: 25 },
        { k: "avail", type: "avail", label: t("fam.available"), value: s ? availOf(s.id) : [{ weekdays: [1, 2, 3, 4, 5], starts: "15:00", ends: "19:00" }] },
        { k: "color", type: "color", label: t("fam.color"), value: s && s.color ? s.color : PALETTE[(F.d.support_people.length + 3) % PALETTE.length] },
        { k: "note", type: "text", label: t("common.note"), value: s ? s.note || "" : "", max: 300 }];
      let made = s ? s.id : null; // dopo il primo inserimento riuscito un nuovo «Salva» aggiorna invece di duplicare
      openForm(s ? s.name : t("fam.supportTitle"), IC.support, spec, async (v) => {
        const row = { name: v.name, kind: v.kind || "other", phone: v.phone || null, color: v.color, note: v.note, paid: v.paid === "true" }; // senza la 0025 si riprova senza `paid`: decide il server dal tipo
        if (made) await optWrite((r) => api().upd("support_people", made, r), row, ["paid"]);
        else made = (await optWrite((r) => api().ins("support_people", { ...r, family_id: fam() }), row, ["paid"])).id;
        await replaceRows("support_availability", availOf(made), v.avail.map((a) => ({ support_id: made, family_id: fam(), weekdays: a.weekdays, starts: a.starts, ends: a.ends })));
      }, s ? () => api().del("support_people", s.id) : null,
      (v) => need(v.name, t("fam.nameQ")) || need(!v.phone || /^[0-9+ ().-]{3,25}$/.test(v.phone), t("fam.phoneQ"))
        || need(v.avail.every((a) => a.weekdays.length && a.starts && a.ends && a.ends > a.starts), t("fam.bandQ")));
    },
    cars(id) {
      const c = id ? F.d.vehicles.find((z) => z.id === id) : null;
      const spec = [{ k: "name", type: "text", label: t("fam.name"), value: c ? c.name : "", req: true, max: 40, ph: "Panda" },
        { k: "kind", type: "seg", label: t("fam.type"), value: c ? c.kind : "car", opts: Object.entries(VEH_KIND).map(([k, l]) => [k, `<small>${l}</small>`]) },
        { k: "seats", type: "number", label: t("fam.seats"), value: c ? c.seats : 5, min: 1, maxv: 9 },
        { k: "child_seats", type: "number", label: t("fam.childSeats"), value: c ? c.child_seats : 0, min: 0, maxv: 9 }];
      openForm(c ? c.name : t("fam.carTitle"), IC.car, spec, async (v) => {
        const row = { name: v.name, kind: v.kind || "car", seats: +v.seats, child_seats: +v.child_seats };
        if (c) return api().upd("vehicles", c.id, row);
        await api().ins("vehicles", { ...row, family_id: fam() });
      }, c ? () => api().del("vehicles", c.id) : null,
      (v) => need(v.name, t("fam.nameQ")) || need(+v.seats >= 1 && +v.seats <= 9, t("fam.seatsQ")) || need(+v.child_seats >= 0 && +v.child_seats <= +v.seats, t("fam.childSeatsQ")));
    },
    routine(id) {
      const r = id ? F.d.routines.find((z) => z.id === id) : null;
      if (!kids().length) return FORMS.people(null);
      const spec = [{ k: "child", type: "pick", label: t("fam.child"), value: r ? r.child_id : kids()[0].id, opts: kids().map((k) => [k.id, whoM(k) + `<small>${x(k.name)}</small>`]) },
        { k: "title", type: "text", label: t("fam.activity"), value: r ? r.title : "", req: true, max: 60, ph: t("fam.phSchool") },
        { k: "days", type: "days", label: t("fam.daysLabel"), value: r ? r.weekdays : [1, 2, 3, 4, 5] },
        { k: "starts", type: "time", label: t("common.from"), value: r ? String(r.starts).slice(0, 5) : "08:15" },
        { k: "ends", type: "time", label: t("common.at"), value: r ? String(r.ends).slice(0, 5) : "16:15" },
        { k: "location", type: "text", label: t("fam.where"), value: r ? r.location : "", max: 120 }];
      openForm(r ? r.title : t("fam.routineTitle"), IC.routine, spec, async (v) => {
        const row = { child_id: v.child, title: v.title, weekdays: v.days, starts: v.starts, ends: v.ends, location: v.location };
        if (r) {
          // i turni nati da questa routine seguono il nuovo orario (solo quelli che avevano l'ora della routine: un'ora scelta a mano resta)
          const oldAt = String(routineAt(r)).slice(0, 5), newAt = String(routineAt({ ...r, ...row })).slice(0, 5);
          const linked = oldAt === newAt ? [] : same(F.d, r).filter((z) => String(z.at).slice(0, 5) === oldAt);
          await api().upd("routines", r.id, row);
          for (const z of linked) await api().upd("critical_slots", z.id, { at: newAt, routine_id: r.id });
          return;
        }
        await api().ins("routines", { ...row, family_id: fam() });
      }, r ? () => api().del("routines", r.id) : null,
      (v) => need(v.child, t("fam.childQ")) || need(v.title, t("fam.activityQ")) || need(v.days.length, t("fam.daysQ")) || need(v.starts && v.ends && v.ends > v.starts, t("fam.timeQ")));
    },
    slots(id) {
      const s = id ? F.d.critical_slots.find((z) => z.id === id) : null;
      /** Un turno creato a mano che coincideva con una routine (stesso figlio, tipo e ora) resta legato ad essa anche se ne cambi l'ora:
       *  altrimenti la routine, non piu' coperta, rimette il suo turno provvisorio alle ore di prima. */
      const oldRoutine = (z) => { if (!z) return null; if (z.routine_id) return z.routine_id; const r = F.d.routines.find((q) => q.id && same(F.d, q).some((y) => y.id === z.id)); return r ? r.id : null; };
      if (!kids().length) return FORMS.people(null);
      const pool = F.d.members.filter((m) => m.role !== "child").map((m) => ["m:" + m.id, whoM(m) + `<small>${x(m.name)}</small>`])
        .concat(F.d.support_people.map((p) => ["s:" + p.id, whoS(p) + `<small>${x(p.name)}</small>`]));
      const chain = s ? chainOf(s.id).map((a) => (a.member_id ? "m:" + a.member_id : "s:" + a.support_id)) : [];
      const spec = [
        ...(F.d.routines.length ? [{ k: "routine", type: "pick", label: t("fam.fromRoutine"), none: true, value: s ? s.routine_id : "", opts: F.d.routines.map((r) => [r.id, whoM(mem(r.child_id)) + `<small>${x(r.title)} ${t5(r.starts)}–${t5(r.ends)}</small>`]),
          onpick: (rid, f) => { const r = F.d.routines.find((z) => z.id === rid); if (!r) return; f.set("child", r.child_id); f.set("days", r.weekdays); f.set("location", r.location || "");
            f.set("at", String(f.get("direction") === "out" ? r.ends : r.starts).slice(0, 5)); } }] : []),
        { k: "child", type: "pick", label: t("fam.child"), value: s ? s.child_id : kids()[0].id, opts: kids().map((k) => [k.id, whoM(k) + `<small>${x(k.name)}</small>`]) },
        { k: "activity", type: "seg", label: t("fam.activity"), value: s ? actOf(s).activity : "school", opts: Object.entries(ACT).map(([k, [l, ic]]) => [k, `${ic}<small>${l}</small>`]) },
        { k: "aname", type: "text", label: t("fam.activityName"), value: s ? actOf(s).name : "", max: 40 },
        { k: "direction", type: "seg", label: t("fam.direction"), value: s ? actOf(s).direction : "in", opts: Object.entries(DIR).map(([k, [l, ic]]) => [k, `${ic}<small>${l}</small>`]),
          onpick: (k, f) => { const rid = f.get("routine"); const r = rid && F.d.routines.find((z) => z.id === rid); if (r) f.set("at", String(k === "out" ? r.ends : r.starts).slice(0, 5)); } },
        { k: "days", type: "days", label: t("fam.daysLabel"), value: s ? s.weekdays : [1, 2, 3, 4, 5] },
        { k: "at", type: "time", label: t("fam.hour"), value: s ? String(s.at).slice(0, 5) : "08:00" },
        { k: "location", type: "text", label: t("fam.where"), value: s ? s.location : "", max: 120 },
        { k: "travel", type: "number", label: t("fam.travel"), value: s ? s.travel_minutes : 15, min: 0, maxv: 240 },
        { k: "car", type: "seg", label: t("fam.carLabel"), value: s ? String(!!s.needs_car) : "false", opts: [["false", IC.no], ["true", IC.yes + IC.car]] },
        ...(F.d.vehicles.length ? [{ k: "vehicle", type: "pick", label: t("fam.whichCar"), none: true, value: s ? s.vehicle_id : "", opts: F.d.vehicles.map((c) => [c.id, IC.car + `<small>${x(c.name)}</small>`]) }] : []),
        { k: "who", type: "order", label: t("fam.whoCovers"), value: chain, opts: pool },
      ];
      let made = s ? s.id : null; // dopo il primo inserimento riuscito un nuovo «Salva» aggiorna invece di duplicare
      return openForm(s ? slotKl(s) : t("fam.slotTitle"), IC.slot, spec, async (v) => {
        const act = v.activity || "school", dir = v.direction || "time"; // senza la 0022 si riprova scrivendo solo kind
        // «Da routine»: non toccato (v.routine vuoto e il turno non ne aveva) = resta il legame implicito; tolto (aveva una routine, ora nessuna) = nessun legame
        const row = { child_id: v.child, kind: kindFrom(act, dir), activity: act, activity_name: (v.aname || "").trim().slice(0, 40), direction: dir, weekdays: v.days, at: v.at, location: v.location, travel_minutes: +v.travel || 0,
          needs_car: v.car === "true" || !!v.vehicle, vehicle_id: v.vehicle || null, routine_id: v.routine || (s && s.routine_id ? null : oldRoutine(s)) };
        const opt = ["activity", "activity_name", "direction"];
        if (made) await optWrite((r) => api().upd("critical_slots", made, r), row, opt);
        else made = (await optWrite((r) => api().ins("critical_slots", { ...r, family_id: fam() }), row, opt)).id;
        const sid = made;
        const list = v.who.filter((k) => k !== "m:" + v.child).map((k) => (k.startsWith("m:") ? { member_id: k.slice(2) } : { support_id: k.slice(2) }));
        await api().setAssignees(sid, list);
      }, s ? () => api().del("critical_slots", s.id) : null,
      (v) => need(v.child, t("fam.childQ")) || need(v.days.length, t("fam.daysQ")) || need(v.at, t("fam.hourQ")) || need(+v.travel >= 0 && +v.travel <= 240, t("fam.travelQ")));
    },
    except(id) {
      const e = id ? F.d.slot_exceptions.find((z) => z.id === id) : null;
      const today = new Date().toLocaleDateString("sv-SE");
      const spec = [{ k: "slot", type: "pick", label: t("fam.shiftLabel"), none: true, value: e ? e.slot_id || "" : "", opts: F.d.critical_slots.map((s) => [s.id, whoM(mem(s.child_id)) + (SLOT_KIND[s.kind] || SLOT_KIND.other)[1] + `<small>${t5(s.at)}</small>`]) },
        { k: "from", type: "date", label: t("fam.from"), value: e ? e.starts_on : today },
        { k: "to", type: "date", label: t("fam.toLabel"), value: e ? e.ends_on : today },
        { k: "reason", type: "seg", label: t("fam.why"), value: e ? e.reason : "holiday", opts: Object.entries(REASON).map(([k, l]) => [k, `<small>${l}</small>`]) },
        { k: "note", type: "text", label: t("common.note"), value: e ? e.note : "", max: 120 }];
      openForm(t("fam.holidaysTitle"), IC.ban, spec, async (v) => {
        const row = { slot_id: v.slot || null, starts_on: v.from, ends_on: v.to, reason: v.reason || "other", note: v.note };
        if (e) return api().upd("slot_exceptions", e.id, row);
        await api().ins("slot_exceptions", { ...row, family_id: fam() });
      }, e ? () => api().del("slot_exceptions", e.id) : null, (v) => need(v.from && v.to && v.to >= v.from, t("fam.datesQ")));
    },
  };

  /* ---------- clic sulla pagina ---------- */
  document.addEventListener("click", async (ev) => {
    const b = ev.target.closest("[data-fa]");
    if (!b || (typeof state !== "undefined" && state.tab !== "family")) return;
    if (window.FJ_FORME) return; // con il bundle il click delegato e' in web/src/pagine/Famiglia.tsx
    const a = b.dataset.fa;
    if (a === "shift") { localStorage.setItem("famShift", b.dataset.v); return F.render(); }
    if (a === "mode") { F.mode = b.dataset.v; if (F.mode === "wizard" && F.step >= SECTIONS.length) F.step = 0; return F.render(); }
    if (a === "step") { const n = +b.dataset.v; if (n >= 0 && n < SECTIONS.length) { F.step = n; F.mode = "wizard"; } F.render(); return window.scrollTo(0, 0); }
    if (a === "slotview") { localStorage.setItem("fmSlots", b.dataset.v); return F.render(); }
    if (a === "add") return FORMS[b.dataset.k](null);
    if (a === "edit") return FORMS[b.dataset.k](b.dataset.id);
    if (a === "slotfrom") return slotFromRoutine(b.dataset.id);
    if (a === "retry") { F.st = "idle"; return F.render(); }
    if (a === "inv-yes" || a === "inv-no") {
      const card = b.closest(".fm-invite");
      card.querySelectorAll("button").forEach((z) => { z.disabled = true; });
      try {
        if (a === "inv-no") { await SUPA.declineInvite(b.dataset.id); F.st = "idle"; return F.render(); }
        await SUPA.acceptInvite(b.dataset.id);
        hasFamily = null; state.tab = "week"; state.week = null; // dentro la famiglia: si torna alla Settimana
        return loadAll();
      } catch (e) {
        card.querySelectorAll("button").forEach((z) => { z.disabled = false; });
        card.querySelector(".form-error").textContent = e.message;
      }
      return;
    }
    if (a === "demo-example") { Demo.example(); F.st = "idle"; state.week = null; return F.render(); }
    if (a === "demo-on" || a === "demo-off" || a === "demo-reset") {
      if (a === "demo-reset") { localStorage.removeItem("famDemo"); F.mode = "wizard"; F.step = 0; Demo.put(empty()); }
      F.demo = a !== "demo-off";
      localStorage.setItem("famDemoOn", F.demo ? "1" : "0");
      F.st = "idle"; state.week = null; return F.render(); // la Settimana ricarica la copertura (Anteprima o dati veri)
    }
    if (a === "cal-save") {
      const inp = document.querySelector(`.fm-calname[data-cal="${b.dataset.id}"]`), name = inp.value.trim().slice(0, 40);
      b.disabled = true; F.calErr = "";
      try {
        await api().upd("calendars", b.dataset.id, { display_name: name || null });
        const c = F.d.calendars.find((k) => k.id === b.dataset.id);
        if (c && !c.owner_member_id && !F.demo) setCommon(name || "Comune");
        await F.reload(); F.render(); document.dispatchEvent(new Event("fam-changed"));
      } catch (e) { b.disabled = false; if (window.FJ_MIGRATE && FJ_MIGRATE.has("family")) { F.calErr = e.message; F.render(); } else view().insertAdjacentHTML("afterbegin", `<div class="err" role="alert">${x(e.message)}</div>`); }
    }
  });
  document.addEventListener("submit", async (ev) => {
    if (ev.target.id !== "fm-create" || window.FJ_FORME) return; // con il bundle: Famiglia.tsx
    ev.preventDefault();
    const f = ev.target, err = document.getElementById("fm-create-err");
    const name = f.family.value.trim(), me = f.me.value.trim(), c = f.querySelector('[data-field="color"] [aria-pressed=true]');
    if (!name || !me) { err.textContent = t("fam.namesQ"); return; }
    f.querySelector("[type=submit]").disabled = true;
    try { await api().createFamily(name, me, c ? c.dataset.v : null); F.mode = "wizard"; F.step = 1; await F.reload(); F.render(); document.dispatchEvent(new Event("fam-changed")); }
    catch (e) { err.textContent = e.message; f.querySelector("[type=submit]").disabled = false; }
  });
  // nome del calendario: Invio = spunta «Salva»
  document.addEventListener("keydown", (ev) => {
    if (window.FJ_FORME || ev.key !== "Enter" || ev.isComposing || !ev.target.classList || !ev.target.classList.contains("fm-calname")) return;
    const b = ev.target.parentElement.querySelector('[data-fa="cal-save"]');
    if (b && !b.disabled) { ev.preventDefault(); b.click(); }
  });
  // colori del modulo "Nuova famiglia" (fuori dalla finestra)
  document.addEventListener("click", (ev) => {
    const b = ev.target.closest("#fm-create .fm-seg [data-v]");
    if (!b || window.FJ_FORME) return;
    b.closest(".fm-seg").querySelectorAll("[data-v]").forEach((z) => z.setAttribute("aria-pressed", String(z === b)));
  });

  /* ---------- impegni dei figli (solo app, nessuna scrittura su Google) ---------- */
  const tzOff = (ms, tz) => { const p = {}; for (const q of new Intl.DateTimeFormat("en-GB", { timeZone: tz, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" }).formatToParts(new Date(ms))) p[q.type] = +q.value;
    return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - ms; };
  /** Istante (ISO UTC) di «giorno + HH:MM» nel fuso della famiglia, anche attorno al cambio d'ora. */
  const zonedISO = (day, hhmm, tz) => { const [y, m, d] = day.split("-").map(Number), [h, mi] = hhmm.split(":").map(Number), g = Date.UTC(y, m - 1, d, h, mi);
    let t = g - tzOff(g, tz); t = g - tzOff(t, tz); return new Date(t).toISOString(); };
  const nextDay = (day) => { const [y, m, d] = day.split("-").map(Number); return new Date(Date.UTC(y, m - 1, d + 1)).toISOString().slice(0, 10); };
  const localParts = (iso, tz) => { const p = {}; for (const q of new Intl.DateTimeFormat("en-GB", { timeZone: tz, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }).formatToParts(new Date(iso))) p[q.type] = q.value;
    return { day: `${p.year}-${p.month}-${p.day}`, hm: `${p.hour}:${p.minute}` }; };
  const childList = () => (F.d && F.d.members ? F.d.members.filter((m) => m.role !== "adult") : []);
  async function childCalendar(kid) { // calendario personale del figlio (solo app): si cerca, altrimenti si crea
    const f = await sb.from("calendars").select("id").eq("family_id", RD.family.id).eq("owner_member_id", kid.id).eq("kind", "personal").limit(1);
    const got = must(f); if (got.length) return got[0].id;
    return must(await sb.from("calendars").insert({ family_id: RD.family.id, kind: "personal", name: `Impegni di ${kid.name}`, owner_member_id: kid.id, visibility: "family" }).select("id").single()).id;
  }
  async function childEventForm(dateISO, ev, evKid) {
    const kids0 = RD.members.filter((m) => m.role !== "adult");
    const tz = RD.timezone || "Europe/Rome", loc = ev ? localParts(ev.starts_at, tz) : null, locEnd = ev ? localParts(ev.ends_at, tz) : null;
    const day0 = ev ? loc.day : /^\d{4}-\d{2}-\d{2}/.test(String(dateISO)) ? String(dateISO).slice(0, 10) : new Date().toLocaleDateString("sv-SE");
    const spec = [{ k: "child", type: "pick", label: t("fam.child"), value: evKid || (kids0.length === 1 ? kids0[0].id : null), opts: kids0.map((k) => [k.id, whoM(k) + `<small>${x(k.name)}</small>`]) },
      { k: "title", type: "text", label: t("fam.titleLabel"), value: ev ? ev.title : "", req: true, max: 120 },
      { k: "day", type: "date", label: t("fam.dayLabel"), value: day0, req: true },
      { k: "all", type: "seg", label: t("fam.allDay"), value: ev && ev.all_day ? "1" : "0", opts: [["0", DIR.time[1]], ["1", IC.cal + t("fam.allDaySmall")]], onpick: (v, f) => { for (const k of ["st", "en"]) f.nascondi(k, v === "1"); } },
      { k: "st", type: "time", label: t("common.from"), value: ev && !ev.all_day ? loc.hm : "15:00" },
      { k: "en", type: "time", label: t("common.at"), value: ev && !ev.all_day ? locEnd.hm : "16:00" },
      { k: "place", type: "text", label: t("fam.place"), value: ev ? ev.location || "" : "", max: 120 },
      { k: "note", type: "text", label: t("common.note"), value: ev ? ev.description || "" : "", max: 500 }];
    let made = ev ? ev.id : null;
    const done = () => document.dispatchEvent(new Event("events-changed"));
    const fapi = openForm(ev ? ev.title : t("fam.eventTitle"), IC.cal, spec, async (v) => {
      const kid = RD.members.find((m) => m.id === v.child), all = v.all === "1";
      const row = { title: v.title, all_day: all, location: v.place || "", status: "confirmed",
        starts_at: all ? zonedISO(v.day, "00:00", tz) : zonedISO(v.day, v.st, tz), ends_at: all ? zonedISO(nextDay(v.day), "00:00", tz) : zonedISO(v.day, v.en, tz), description: v.note || "" };
      const cal = await childCalendar(kid);
      if (made) {
        await optWrite((r) => sb.from("events").update({ ...r, calendar_id: cal }).eq("id", made).then(must), row, ["description"]);
        if (evKid !== kid.id) { // cambio di figlio: prima la nuova riga, poi si toglie la vecchia
          must(await sb.from("event_people").upsert({ event_id: made, member_id: kid.id, family_id: RD.family.id, role: "participant" }, { onConflict: "event_id,member_id,role" }));
          if (evKid) must(await sb.from("event_people").delete().eq("event_id", made).eq("member_id", evKid).eq("role", "participant"));
          evKid = kid.id;
        }
        return done();
      }
      const ins = await optWrite((r) => sb.from("events").insert({ ...r, calendar_id: cal, family_id: RD.family.id, created_by: RD.me.member_id }).select("id").single().then(must), row, ["description"]);
      try { must(await sb.from("event_people").insert({ event_id: ins.id, member_id: kid.id, family_id: RD.family.id, role: "participant" })); }
      catch (e) { await sb.from("events").delete().eq("id", ins.id); throw e; } // niente evento senza il suo figlio
      made = ins.id; evKid = kid.id; done();
    }, ev ? async () => { must(await sb.from("events").delete().eq("id", ev.id)); done(); } : null,
    (v) => need(v.child, t("fam.childQ")) || need(v.title, t("fam.titleQ")) || need(/^\d{4}-\d{2}-\d{2}$/.test(v.day), t("fam.dayQ")) || need(v.all === "1" || (v.st && v.en && v.en > v.st), t("fam.timeQ")));
    if (fapi) for (const k of ["st", "en"]) fapi.nascondi(k, !!(ev && ev.all_day));
  }
  /* Impegni dei figli: sempre sui dati VERI della famiglia, anche con l'Anteprima accesa nella pagina Famiglia.
     Se qualcosa impedisce di aprire il modulo, lo si dice (prima il «+» non faceva nulla). */
  let RD = null;
  function ceSay(msg) { if (window.FJ_MODULO) { FJ_MODULO.avviso(IC.cal, t("fam.event"), msg); return false; } const d = dialog(); current = { spec: [], save: async () => {}, remove: null, check: () => "" }; d.querySelector("form").innerHTML = `<div class="fm-h">${IC.cal}<h2>${t("fam.event")}</h2></div><p class="form-error" role="alert">${x(msg)}</p><div class="actions"><button type="button" class="btn" data-fx="cancel">${t("common.close")}</button></div>`; if (!d.open) d.showModal(); return false; }
  async function readyForChildEvents() {
    try {
      if (!F.demo && (!F.d || !F.d.family)) await F.reload();
      RD = F.demo ? (await Remote.load()).d : F.d;
    } catch (e) { return ceSay(e.message); }
    if (!RD || !RD.family) return ceSay(t("fam.noFamily"));
    if (!RD.me || RD.me.role !== "adult") return ceSay(t("fam.adultsOnly"));
    if (!RD.members.some((m) => m.role !== "adult")) return ceSay(t("fam.noKids"));
    return true;
  }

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
    async newChildEvent(dateISO) { if (window.FJ_FORME) return FJ_FORME.nuovoImpegno(dateISO); if (await readyForChildEvents()) await childEventForm(dateISO, null, null); },
    /** Modifica o elimina (cestino a due tocchi) un impegno creato dall'app; gli eventi di Google non si aprono. */
    async editChildEvent(eventId) {
      if (window.FJ_FORME) return FJ_FORME.modificaImpegno(eventId);
      if (!(await readyForChildEvents())) return;
      const r = await sb.from("events").select("*").eq("id", eventId).limit(1);
      const ev = !r.error && r.data && r.data[0]; if (!ev || ev.google_event_id) return;
      const pe = await sb.from("event_people").select("member_id").eq("event_id", eventId).eq("role", "participant");
      const cal = await sb.from("calendars").select("owner_member_id").eq("id", ev.calendar_id).limit(1);
      const kidIds = new Set(RD.members.filter((m) => m.role !== "adult").map((k) => k.id));
      const kid = ((!pe.error && pe.data) || []).map((z) => z.member_id).find((id) => kidIds.has(id)) || (!cal.error && cal.data[0] && kidIds.has(cal.data[0].owner_member_id) ? cal.data[0].owner_member_id : null);
      await childEventForm(null, ev, kid);
    },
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
    render: () => F.render(),
    /** Per la pagina Preact (web/src/pagine/Famiglia.tsx): dati e stato della pagina, in sola lettura, con i calcoli che restano qui. */
    vista: () => ({ st: F.st, err: F.err, calErr: F.calErr || "", demo: F.demo, mode: F.mode, step: F.step, d: F.d, adulto: isAdult(), turni: shiftWork(), vistaTurni: slotView(),
      nonCoperti: uncoveredCount(), esempio: COVT().ui.example, colore: (m) => memberColor(m), coloreSupporto: (s) => supColor(s) }),
    kick: () => F.kick(),
    /** Per le definizioni dei moduli e il click della pagina (web/src/moduli/definizioni.ts, pagine/Famiglia.tsx): gli stessi oggetti e aiuti di qui, senza copie. */
    ponte: () => ({ F, api, Remote, Demo, empty, sb, must, optWrite, replaceRows, chipError, colMissing, x, IC, ACT, DIR, ROLE, SUPPORT_KIND, VEH_KIND, SLOT_KIND, REASON, COIN, PALETTE,
      whoM, whoS, mem, sup, kids, workOf, availOf, chainOf, same, routineAt, missingDays, isOut, shiftWork, mondayOf, actOf, kindFrom, slotKl, t5, isAdult, setCommon,
      passi: SECTIONS.length, azzeraFamiglia: () => { hasFamily = null; } }),
    setCommon,
    slotFromRoutine: (rid) => slotFromRoutine(rid),
    editSlot: (id) => (window.FJ_FORME ? FJ_FORME.MODULI.slots(id) : FORMS.slots(id)),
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
    /** Apre il form della variazione di un giorno (solo adulti, con la 0020 online). */
    /** Orario straordinario in un giorno anche senza fascia standard: si sceglie la persona (adulti), poi il modulo del giorno. */
    canEditDay: () => isAdult() && (F.demo || F.d.member_work_overrides != null),
    pickDay(date) {
      if (window.FJ_FORME) return FJ_FORME.scegliGiorno(date);
      if (!isAdult() || !(F.demo || F.d.member_work_overrides != null)) return;
      const ad = F.d.members.filter((m) => m.role === "adult");
      if (ad.length === 1) return FORMS.day(ad[0].id + "|" + date);
      openForm(t("fam.workOn", { date: date.split("-").reverse().join("/") }), IC.work, [{ k: "who", type: "pick", label: t("fam.whoLabel"), value: ad[0].id, opts: ad.map((m) => [m.id, whoM(m) + `<small>${x(m.name)}</small>`]) }],
        async (v) => { setTimeout(() => FORMS.day(v.who + "|" + date), 60); }, null, (v) => need(v.who, t("fam.whoQ")));
    },
    editDay(memberId, date) { if (window.FJ_FORME) return FJ_FORME.modificaGiorno(memberId, date); if (isAdult() && (F.demo || F.d.member_work_overrides !== null)) FORMS.day(memberId + "|" + date); },
    /** Orari di lavoro e periodi «fuori» per la griglia della settimana (null se i dati non sono pronti). */
    availability() {
      const d = F.d; if (!d || F.st !== "ok") return null;
      return { work: d.member_work_hours || [], away: d.member_unavailability || [], over: d.member_work_overrides || [], locDays: d.member_location_days || [], key: (typeof SUPA !== "undefined" && SUPA.people) || {} };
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
        // «Chiedi aiuto» (0021): gli altri adulti con account a cui chiedere, e le richieste aperte
        helpOnline: F.demo || (d.help_requests !== null && d.slot_forcings !== null),
        helpAdults: d.members.filter((m) => m.role === "adult" && d.me && m.id !== d.me.member_id && (F.demo || m.user_id)).map((m) => ({ id: m.id, name: m.name })),
        helpOpen: (d.help_requests || []).filter((r) => r.status === "open").map((r) => ({ id: r.id, slot_id: r.slot_id, on_date: r.on_date, requester_id: r.requester_id, recipient_id: r.recipient_id })),
        input: {
          timezone: d.timezone || "Europe/Rome",
          members: d.members.map((m) => ({ id: m.id, name: m.name, role: m.role, workHours: (d.member_work_hours || []).filter((w) => w.member_id === m.id).map((w) => ({ weekParity: w.week_parity || null, parityFrom: w.parity_from || null, weekdays: w.weekdays, starts: hh(w.starts), ends: hh(w.ends), label: w.label || "" })) })),
          workOverrides: (d.member_work_overrides || []).map((o) => ({ memberId: o.member_id, date: o.on_date, starts: o.starts ? hh(o.starts) : null, ends: o.ends ? hh(o.ends) : null, note: o.note || "" })),
          unavailability: (d.member_unavailability || []).map((u) => ({ memberId: u.member_id, from: u.from_date, to: u.to_date, fromTime: u.from_time ? hh(u.from_time) : null, toTime: u.to_time ? hh(u.to_time) : null, note: u.note || "" })),
          routines: d.routines.map((r) => ({ id: r.id, starts: hh(r.starts), ends: hh(r.ends) })),
          support: d.support_people.map((p) => ({ id: p.id, name: p.name, kind: p.kind, paid: p.paid != null ? !!p.paid : null, availability: availOf(p.id).map((a) => ({ weekdays: a.weekdays, starts: hh(a.starts), ends: hh(a.ends) })) })),
          vehicles: d.vehicles.map((v) => ({ id: v.id, name: v.name })),
          slots: d.critical_slots.concat(draftSlots(d)).map((s) => ({ id: s.id, childId: s.child_id, kind: s.kind, activity: actOf(s).activity, direction: actOf(s).direction, activityName: actOf(s).name, label: s.label || "", weekdays: s.weekdays, at: hh(s.at), location: s.location || "",
            travelMinutes: +s.travel_minutes || 0, needsCar: !!s.needs_car || !!s.vehicle_id, vehicleId: s.vehicle_id || null, validFrom: s.valid_from || null, validTo: s.valid_to || null, routineId: s.routine_id || (String(s.id).startsWith("r:") ? String(s.id).slice(2) : null) })),
          assignees: d.slot_assignees.map((a) => ({ slotId: a.slot_id, position: a.position, memberId: a.member_id || null, supportId: a.support_id || null })),
          exceptions: d.slot_exceptions.map((e) => ({ slotId: e.slot_id || null, startsOn: e.starts_on, endsOn: e.ends_on })),
          overrides: (d.slot_substitutions || []).map((o) => ({ slotId: o.slot_id, date: o.on_date, memberId: o.member_id || null, supportId: o.support_id || null })),
          forcings: (d.slot_forcings || []).filter((f) => !f.cancelled_at).map((f) => ({ slotId: f.slot_id, date: f.on_date, memberId: f.member_id, leavesAt: f.leaves_at ? hh(f.leaves_at) : null, note: f.note || "" })),
          skips: (d.slot_skips || []).map((x) => ({ slotId: x.slot_id, date: x.on_date, memberId: x.member_id || null, supportId: x.support_id || null })),
        },
      };
    },
    /** Sostituzione per un giorno (who = {type, id} oppure null per togliere). */
    async substitute(slotId, date, who) { await api().setSub(slotId, date, who); await F.reload(); document.dispatchEvent(new Event("fam-changed")); },
    /** «Rimuovi assegnatario» per un giorno (who = {type, id}; on = togli, false = rimetti nella catena). */
    async skip(slotId, date, who, on) { await api().setSkip(slotId, date, who, !!on); await F.reload(); document.dispatchEvent(new Event("fam-changed")); },
    /** Persona tolta da quel turno in quel giorno? */
    skipped(slotId, date, who) { const col = who.type === "member" ? "member_id" : "support_id"; return !!(F.d && (F.d.slot_skips || []).some((x) => x.slot_id === slotId && x.on_date === date && x[col] === who.id)); },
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
        if ((F.d.slot_forcings || []).some((f) => f.slot_id === slotId && f.on_date === date && f.member_id === me && !f.cancelled_at)) await api().setForce(slotId, date, null);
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
