/* GENERATO da supabase/functions/_shared/coverage.ts (repo familycalendar) con `node scripts/coverage-js.mjs`.
   Non modificare a mano: cambia il .ts e rigenera (il test di equivalenza controlla che sia aggiornato). */
(function (root) {
"use strict";
// Motore di COPERTURA degli orari critici (passo 2): per ogni giorno e ogni turno critico (critical_slots, 0012) dice
// se e' coperto, da chi, e perche'. Funzioni pure, senza database ne' rete, come notify.ts: girano in Node (test), nelle
// funzioni Supabase (Deno, notify-run) e nella PWA (copia generata da `node scripts/coverage-js.mjs`, stessa logica).
// Per questo il file non importa nulla e usa solo sintassi TypeScript "cancellabile" (niente enum, niente namespace).
//
// Regole
// - Occorrenze: giorni della settimana del turno (ISO 1 = lunedi' ... 7 = domenica, data locale della famiglia), periodo
// di validita', meno i giorni di slot_exceptions (del turno, del figlio del turno (0031) o di tutta la famiglia).
// - Turno di CUSTODIA (kind "care", 0031): generato al volo, non salvato. Se la scuola di un figlio e' chiusa e i genitori
// lavorano, qualcuno deve stare con lui per tutta la fascia scolastica. Nasce per ogni figlio X (bambino o ragazzo) e
// giorno D con:
// . una slot_exception attiva in D SENZA turno (slot_id nullo), di X (child_id = X) o di tutta la famiglia (child_id
// nullo = tutti i figli), con motivo holiday o strike. Non nasce per sick (il figlio malato e' un altro caso: non c'e'
// una fascia scolastica da coprire ma una giornata intera, si gestira' a parte) ne' per other (motivo generico,
// predefinito delle righe vecchie). Un'eccezione con slot_id annulla solo quel turno, come prima: nessuna custodia;
// . D giorno di scuola di X, REGOLA GENERALE: X ha almeno un turno scuola (entrata/uscita) valido quel giorno della
// settimana; la fascia va dal primo all'ultimo di quei turni (i turni che la chiusura toglie diventano un solo turno di
// custodia). Ripiego se non ha turni scuola quel giorno: l'orario scolastico member_work_hours (0028, settimane A/B
// 0024). Una variazione del giorno (0020) senza orari = niente scuola = niente turno.
// Finestra: dalla fascia, meno il tragitto del turno d'entrata (il primo per ora) e piu' quello del turno d'uscita
// (l'ultimo per ora); senza turno 0; almeno 1 minuto. Nessun luogo, nessuna auto. Ora del turno (at) = inizio fascia.
// Catena: unione ordinata senza doppioni delle catene dei turni scuola di X validi in D (entrata poi uscita): prima i
// principali di ciascun turno, poi i sostituti nell'ordine dei turni; senza turni scuola quel giorno, quelli di X di
// qualunque giorno. Sceglie il motore e non una tabella: cambiando la catena dei turni scuola cambia anche questa.
// Id sintetico stabile "care:<childId>:<data>" (careSlotId/careRef): sostituzione, «Ci sono io», «Rimuovi
// assegnatario» e «Chiedi aiuto» del giorno si riferiscono al turno con questo id. Nel database (0033) quelle righe
// hanno child_id al posto di slot_id: refSlotId le risolve sull'id sintetico (unico punto, anche dentro
// computeCoverage), slotColumns fa il contrario per scriverle. Copre UNA persona per tutta la finestra: un genitore libero solo a
// meta' giornata non copre (niente staffette, per ora). Non ingloba e non e' inglobata dalle routine; i turni scuola
// di X di quel giorno non ci sono (li toglie la stessa eccezione), quindi non si sovrappone a loro.
// - Turno nato da una routine (critical_slots.routine_id) INGLOBATO: non c'e' in un giorno in cui, per lo stesso figlio
// e lo stesso tipo (entrata con entrata...), c'e' un altro turno attivo (non della stessa routine) con l'ora dentro la
// fascia della routine, estremi compresi (fascia d'entrata 08:15-10:15, Alice porta Ludo alle 09:00: il turno delle
// 08:15 sparisce). Due turni di routine che si inglobano a vicenda: resta il primo in ordine di orario.
// - Finestra: ora del turno meno il tragitto prima e piu' il tragitto dopo (almeno 1 minuto), nel fuso della famiglia.
// Puo' scavalcare la mezzanotte (turno alle 00:10 con 20 minuti di tragitto: dalle 23:50 del giorno prima).
// - Catena: «Ci sono io» di quel giorno (0017) se c'e', poi la sostituzione decisa per quel giorno (0016), poi il
// responsabile principale (position piu' bassa), poi i sostituti in ordine. Copre il primo libero.
// - «Rimuovi assegnatario» (0030): una persona tolta da quel turno in quel giorno resta nella catena (motivo «skipped»)
// ma non copre: si passa al successivo o il turno resta scoperto. Vale anche sulla sostituzione del giorno; non vale
// su chi ha detto «Ci sono io» quel giorno (lo dice la persona stessa: la sua parola vale piu' della rimozione).
// - «Ci sono io» (forzatura, solo un adulto per se'): i suoi impegni non lo rendono occupato ma restano come conflitto
// gestito («conflitto con Git Basics 10:00-17:00, gestito»); con l'ora di uscita gli impegni finiscono a quell'ora (se esce
// prima della finestra il conflitto sparisce). Un altro turno sovrapposto che copre gia' resta segnalato («copre gia'»).
// - Componente libero: nessun evento (non cancellato, non proposta, non "tutto il giorno") in cui partecipa o
// accompagna che si sovrappone alla finestra. Le proposte «?» non sono un impegno e gli eventi di tutto il giorno non
// dicono l'orario: non lo rendono occupato, ma il turno diventa «da confermare».
// - Orario di lavoro (member_work_hours, 0019) e periodi di non disponibilita' (member_unavailability, 0019) di un
// componente: occupano come un impegno se si sovrappongono alla finestra («Francesco è al lavoro 09:00-17:00»). Orario
// spezzato = piu' fasce lo stesso giorno: nella pausa e' libero; fasce che si toccano (12:00) non occupano la finestra
// che finisce o inizia proprio li'; le motivazioni sono in ordine di orario qualunque sia l'ordine d'ingresso. Con
// «Ci sono io» restano conflitto gestito, accorciati all'ora di uscita. Campi assenti = nessuna fascia, nessun periodo.
// Settimane alternate (0024): una fascia con parita' A o B vale solo nei giorni la cui settimana (lunedi'-domenica,
// data locale della famiglia) ha quella parita': settimane contate a 7 giorni dal lunedi' di parityFrom, pari = A,
// dispari = B (anche prima di quella data; niente numero ISO: cambio d'anno e settimana 53 non rompono l'alternanza).
// Senza parita' = ogni settimana; parita' senza data valida = ogni settimana (prudente: non libera nessuno).
// Orario di un solo giorno (member_work_overrides, 0020): sostituisce le fasce standard di quella data (nessuna =
// libero; altrimenti «Francesco è al lavoro 14:00-18:00 (orario del giorno)»); non tocca periodi ed eventi.
// Festivita' e ferie (0032): in un giorno (data locale della famiglia, intervalli con estremi compresi, anche a
// cavallo dell'anno) coperto da una festivita' della famiglia (family_holidays, solo per gli ADULTI) o da ferie /
// congedo della persona (member_leaves, adulti e ragazzi) le sue fasce di lavoro non occupano: ne' quelle standard
// (A/B comprese) ne' la variazione del giorno, che perde. La persona e' libera dal lavoro (anche per la custodia).
// Restano gli eventi in cui partecipa, i periodi «non disponibile» (sono un impegno), le proposte e le figure di
// supporto. Una festivita' NON toglie la scuola ai figli (bambini e ragazzi): la scuola chiusa e' una slot_exception
// (0012/0031), ed e' quella a generare la custodia; le ferie di un ragazzo lo liberano per coprire turni ma non
// cambiano la sua fascia scolastica per la custodia. Campi assenti = nessuna festivita', nessuna ferie (come prima).
// - Figura di supporto (senza calendario): libera se la finestra sta dentro una sua fascia di disponibilita'.
// - Un bambino non copre turni; il figlio del turno non copre il proprio (vale anche per i ragazzi).
// - Persone e auto sono beni comuni: in ordine di orario, chi copre gia' un turno sovrapposto non e' libero, salvo stesso
// luogo e stessa ora (due figli nella stessa scuola). Un turno con l'auto prende la sua auto prenotata o un'altra
// libera; senza auto libera e' scoperto.
// Esiti: covered (principale libero), substitute (copre un sostituto o la sostituzione del giorno), tentative (chi copre
// ha una proposta o un evento di tutto il giorno: da confermare), forced («Ci sono io»), uncovered (nessuno libero, o
// nessuna auto).

/** "care" = turno di custodia generato dal motore (0031), mai salvato in critical_slots. */

/** Fascia ricorrente di lavoro (member_work_hours, 0019): in quei giorni e in quell'ora la persona NON e' disponibile.
 * Settimane alternate (0024, facoltative): weekParity "A" o "B" = solo nelle settimane A o B, contate da parityFrom
 * ("YYYY-MM-DD", lunedi' della prima settimana A); assenti o nulle = ogni settimana. */

/** Orario di lavoro di un solo giorno (member_work_overrides, 0020): SOSTITUISCE le fasce standard di quel giorno;
 * starts/ends nulli = libero tutto il giorno (nessuna fascia), altrimenti la sola fascia starts-ends. */

/** Festivita' / chiusura della famiglia (family_holidays, 0032): giorni startsOn..endsOn compresi ("YYYY-MM-DD" locali).
 * Libera dal lavoro gli adulti; non tocca la scuola dei figli. */

/** Ferie / congedo / altro di una persona (member_leaves, 0032): giorni startsOn..endsOn compresi; libera dal lavoro. */

/** Periodo di non disponibilita' (member_unavailability, 0019): giorni from..to compresi; senza orari = giornate intere,
 * con orari = quella fascia in ogni giorno del periodo. */

                                                                                      // "HH:MM" locali

/** Routine del figlio (tabella routines, 0012): serve solo la fascia per inglobare i turni che ne nascono. */
                                                                                                                                 // "HH:MM" locali

/** Giorni senza turno (slot_exceptions, 0012): di un turno (slotId), di un figlio (childId, 0031) o di tutta la famiglia
 * (entrambi nulli). reason: holiday | strike | sick | other (holiday e strike senza turno generano la custodia). */

/** Riferimento di una riga del giorno: un turno salvato (slotId, anche l'id sintetico della custodia) oppure, come nel
 * database dalla 0033, la custodia di un figlio (childId, slotId vuoto) nel giorno `date` della riga. */

/** Sostituzione per un solo giorno (tabella slot_substitutions, 0016). */

/** «Ci sono io» per un solo giorno (tabella slot_forcings, 0017): un adulto copre anche se il calendario lo da' occupato.
 * leavesAt "HH:MM" locale del giorno del turno: i suoi impegni finiscono a quell'ora. Solo quelle attive. */

/** «Rimuovi assegnatario» per un solo giorno (tabella slot_skips, 0030): quella persona non copre quel turno quel giorno. */

/** Evento nel formato del motore di notifiche (EventSnapshot), gia' con lo stato effettivo dell'app (overlay). */

const MIN = 60_000;

// ---------- date e fusi ----------
function parts(ms, tz) {
  const f = new Intl.DateTimeFormat("en-US", {
    timeZone: tz, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit",
  });
  const p = {};
  for (const x of f.formatToParts(new Date(ms))) p[x.type] = x.value;
  return { y: +p.year, m: +p.month, d: +p.day, h: +p.hour, min: +p.minute, s: +p.second };
}
function offsetMin(ms, tz) {
  const p = parts(ms, tz);
  return Math.round((Date.UTC(p.y, p.m - 1, p.d, p.h, p.min, p.s) - ms) / MIN);
}
/** Istante (ms) di un'ora "a muro" nel fuso indicato (come zonedToUtc di notify.ts). */
function wallToMs(y, m, d, h, min, tz) {
  const guess = Date.UTC(y, m - 1, d, h, min);
  let t = guess - offsetMin(guess, tz) * MIN;
  t = guess - offsetMin(t, tz) * MIN;
  return t;
}
const pad = (n) => String(n).padStart(2, "0");
/** Giorno locale "YYYY-MM-DD" di un istante. */
function localDate(ms, tz) {
  const p = parts(ms, tz);
  return `${p.y}-${pad(p.m)}-${pad(p.d)}`;
}
function localMinutes(ms, tz) {
  const p = parts(ms, tz);
  return p.h * 60 + p.min;
}
function addDays(date, n) {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}
/** 1 = lunedi' ... 7 = domenica. */
function weekdayIso(date) {
  const [y, m, d] = date.split("-").map(Number);
  return ((new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7) + 1;
}
/** Parita' ("A" o "B") della settimana (lunedi'-domenica) del giorno `date`, con la prima settimana A che contiene
 * `firstA` (di norma il suo lunedi'); null se `firstA` manca o non e' una data. */
function weekParityOf(date, firstA) {
  if (!firstA || !/^\d{4}-\d{2}-\d{2}/.test(String(firstA))) return null;
  const monday = (x) => {
    const [y, m, d] = x.slice(0, 10).split("-").map(Number);
    return Math.round(Date.UTC(y, m - 1, d) / 86_400_000) - (weekdayIso(x.slice(0, 10)) - 1);
  };
  const weeks = Math.round((monday(String(date)) - monday(String(firstA))) / 7);
  return weeks % 2 === 0 ? "A" : "B";
}
/** La fascia vale nella settimana di `date`? Senza parita' (o con un valore che non e' A/B, o senza data) sempre. */
function inParityWeek(w, date) {
  const want = w.weekParity === "A" || w.weekParity === "B" ? w.weekParity : null;
  if (!want) return true;
  const got = weekParityOf(date, w.parityFrom);
  return got === null || got === want;
}
function hm(t) {
  const [h, m] = String(t).split(":").map(Number);
  return h * 60 + (m || 0);
}
const overlaps = (a0, a1, b0, b1) => a0 < b1 && a1 > b0;
const isProposalTitle = (t) => String(t || "").trim().endsWith("?");
const whoKey = (w) => (w ? `${w.type === "member" ? "m" : "s"}:${w.id}` : "");
function whoFromKey(k) {
  if (k.startsWith("m:")) return { type: "member", id: k.slice(2) };
  if (k.startsWith("s:")) return { type: "support", id: k.slice(2) };
  return null;
}
const whoOf = (a) =>
  a.memberId ? { type: "member", id: a.memberId } : a.supportId ? { type: "support", id: a.supportId } : null;
const place = (s) => String(s.location || "").trim().toLowerCase();

// ---------- festivita' e ferie (0032) ----------
/** Il componente e' libero dal lavoro in quel giorno locale? Ferie/congedo suoi (qualunque ruolo le abbia nei dati) o
 * festivita' della famiglia se e' un adulto. Estremi compresi; confronto tra stringhe "YYYY-MM-DD" (anche a cavallo
 * dell'anno). Senza dati: no. */
function offWork(input, m, date) {
  if (!m) return false;
  const inside = (a, b) => !!a && !!b && String(a).slice(0, 10) <= date && date <= String(b).slice(0, 10);
  if ((input.leaves || []).some((l) => l.memberId === m.id && inside(l.startsOn, l.endsOn))) return true;
  return m.role === "adult" && (input.holidays || []).some((h) => inside(h.startsOn, h.endsOn));
}

// ---------- turno di custodia (0031) ----------
/** Id sintetico e stabile del turno di custodia del figlio in quel giorno. */
const careSlotId = (childId, date) => `care:${childId}:${date}`;
/** Figlio e giorno di un id di custodia, null se non lo e'. */
function careRef(slotId) {
  const m = /^care:(.+):(\d{4}-\d{2}-\d{2})$/.exec(String(slotId || ""));
  return m ? { childId: m[1], date: m[2] } : null;
}
/** Id del turno a cui si riferisce una riga del giorno (sostituzione, «Ci sono io», rimozione, richiesta d'aiuto): il
 * turno salvato (slotId) o, senza, la custodia del figlio (childId, 0033) in quel giorno. "" se manca tutto. */
function refSlotId(x) {
  return x.slotId ? String(x.slotId) : x.childId ? careSlotId(String(x.childId), String(x.date).slice(0, 10)) : "";
}
/** Colonne del database per scrivere una riga del giorno su un turno (0033): { child_id } per la custodia, altrimenti
 * { slot_id }. Solo la colonna che serve: senza la 0033 online le righe dei turni salvati si scrivono come prima. */
function slotColumns(slotId) {
  const c = careRef(slotId);
  return c ? { child_id: c.childId } : { slot_id: slotId };
}
/** Righe del giorno con slotId risolto (refSlotId): il motore confronta solo slotId. */
function withRefs(input) {
  const fix = (list) => list && list.map((x) => (x.slotId ? x : { ...x, slotId: refSlotId(x) }));
  return { ...input, overrides: fix(input.overrides), forcings: fix(input.forcings), skips: fix(input.skips) };
}
/** Turno per le etichette: quello salvato o, per la custodia, uno sintetico senza ora (l'ora cambia col giorno). */
function slotOf(slotId, slots) {
  const s = slots.find((z) => z.id === slotId);
  if (s) return s;
  const c = careRef(slotId);
  return c ? { id: String(slotId), childId: c.childId, kind: "care", weekdays: [weekdayIso(c.date)], at: "", location: "", travelMinutes: 0, needsCar: false } : null;
}

// ---------- occorrenze ----------
                                                                                                   // chain: solo la custodia
function occurrencesOf(input, first, days) {
  const out = [];
  for (let i = 0; i < days; i++) {
    const date = addDays(first, i), wd = weekdayIso(date), [y, m, d] = date.split("-").map(Number);
    const day = [];
    for (const slot of input.slots) {
      if (!slot.weekdays.includes(wd)) continue;
      if ((slot.validFrom && date < slot.validFrom) || (slot.validTo && date > slot.validTo)) continue;
      if (input.exceptions.some((x) => (!x.slotId || x.slotId === slot.id) && (!x.childId || x.childId === slot.childId)
        && x.startsOn <= date && date <= x.endsOn)) continue;
      const [h, mi] = String(slot.at).split(":").map(Number);
      const at = wallToMs(y, m, d, h, mi || 0, input.timezone);
      const travel = Math.max(0, Number(slot.travelMinutes) || 0);
      day.push({ slot, date, at, from: at - travel * MIN, to: at + Math.max(travel, 1) * MIN });
    }
    // la custodia si aggiunge dopo: non ingloba e non e' inglobata dalle routine
    out.push(...absorbRoutineSlots(input, day, y, m, d), ...careOccurrences(input, date));
  }
  return out.sort((a, b) => a.from - b.from || a.at - b.at || (a.slot.id < b.slot.id ? -1 : a.slot.id > b.slot.id ? 1 : 0));
}

/** Fasce scolastiche del figlio in quel giorno (minuti locali): variazione del giorno (0020) o fasce standard con A/B.
 * Festivita' e ferie (0032) qui non contano: la scuola chiusa la dice la slot_exception. */
function schoolHours(input, m, date) {
  const ov = (input.workOverrides || []).find((x) => x.memberId === m.id && x.date === date);
  if (ov) return ov.starts && ov.ends ? [{ lo: hm(ov.starts), hi: hm(ov.ends) }] : [];
  const wd = weekdayIso(date);
  return (m.workHours || []).filter((w) => w.weekdays.includes(wd) && inParityWeek(w, date)).map((w) => ({ lo: hm(w.starts), hi: hm(w.ends) }));
}

/** Turni di custodia del giorno (vedi le regole in testa). */
function careOccurrences(input, date) {
  const closures = input.exceptions.filter((x) => !x.slotId && (x.reason === "holiday" || x.reason === "strike") && x.startsOn <= date && date <= x.endsOn);
  if (!closures.length) return [];
  const out = [], wd = weekdayIso(date), [y, mo, d] = date.split("-").map(Number);
  const byAt = (a, b) => hm(a.at) - hm(b.at) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
  for (const kid of input.members) {
    if (kid.role === "adult" || !closures.some((x) => !x.childId || x.childId === kid.id)) continue;
    // turni scuola del figlio validi quel giorno (ignorando l'eccezione, che li toglie); se non ce ne sono, quelli di
    // qualunque giorno (per la catena; il tragitto resta 0 se il turno non c'e' quel giorno)
    const school = input.slots.filter((s) => s.childId === kid.id && (s.kind === "school_in" || s.kind === "school_out"));
    const today = school.filter((s) => s.weekdays.includes(wd) && !(s.validFrom && date < s.validFrom) && !(s.validTo && date > s.validTo));
    const ins = today.filter((s) => s.kind === "school_in").sort(byAt), outs = today.filter((s) => s.kind === "school_out").sort(byAt).reverse();
    // Fascia: REGOLA GENERALE = dal primo all'ultimo turno scuola di quel giorno (i turni che la chiusura toglie diventano
    // un solo turno di custodia). Senza turni scuola quel giorno, ripiego sull'orario scolastico (member_work_hours, 0028).
    // Una variazione del giorno senza orari (0020) dice che quel giorno la scuola non c'e': niente custodia.
    const ov = (input.workOverrides || []).find((x) => x.memberId === kid.id && x.date === date);
    if (ov && !(ov.starts && ov.ends)) continue;
    let lo, hi;
    if (today.length) { lo = Math.min(...today.map((s) => hm(s.at))); hi = Math.max(...today.map((s) => hm(s.at))); }
    else {
      const hours = schoolHours(input, kid, date);
      if (!hours.length) continue;
      lo = Math.min(...hours.map((h) => h.lo)); hi = Math.max(...hours.map((h) => h.hi));
    }
    const travel = (s) => (s ? Math.max(0, Number(s.travelMinutes) || 0) : 0);
    const tIn = travel(ins[0]), tOut = travel(outs[0]);
    const src = today.length ? [...ins, ...outs] : [...school].sort((a, b) => (a.kind === b.kind ? byAt(a, b) : a.kind === "school_in" ? -1 : 1));
    const lists = src.map((s) => input.assignees.filter((a) => a.slotId === s.id).sort((a, b) => a.position - b.position)
      .map(whoOf).filter((w) => !!w));
    const chain = [];
    for (const w of [...lists.map((l) => l[0]), ...lists.flatMap((l) => l.slice(1))]) if (w && !chain.some((z) => whoKey(z) === whoKey(w))) chain.push(w);
    const at = wallToMs(y, mo, d, Math.floor(lo / 60), lo % 60, input.timezone), end = wallToMs(y, mo, d, Math.floor(hi / 60), hi % 60, input.timezone);
    const from = at - tIn * MIN, to = Math.max(end + tOut * MIN, from + MIN);
    const slot = { id: careSlotId(kid.id, date), childId: kid.id, kind: "care", weekdays: [wd], at: `${pad(Math.floor(lo / 60))}:${pad(lo % 60)}`,
      location: "", travelMinutes: 0, needsCar: false };
    out.push({ slot, date, at, from, to, chain });
  }
  return out;
}

/** Turni di routine inglobati da un altro turno attivo dello stesso figlio e tipo dentro la fascia della routine. */
function absorbRoutineSlots(input, day, y, m, d) {
  const routines = new Map((input.routines || []).map((r) => [r.id, r]));
  if (!routines.size) return day;
  const sorted = [...day].sort((a, b) => a.at - b.at || (a.slot.id < b.slot.id ? -1 : a.slot.id > b.slot.id ? 1 : 0));
  const range = (o) => {
    const r = o.slot.routineId ? routines.get(o.slot.routineId) : undefined;
    if (!r) return null;
    const [h0, m0] = String(r.starts).split(":").map(Number), [h1, m1] = String(r.ends).split(":").map(Number);
    return { id: r.id, lo: wallToMs(y, m, d, h0, m0 || 0, input.timezone), hi: wallToMs(y, m, d, h1, m1 || 0, input.timezone) };
  };
  // t ingloba s: stesso figlio e tipo, altro turno non della stessa routine, ora di t dentro la fascia di s
  const absorbs = (t, s) => {
    const rs = range(s);
    return !!rs && t !== s && t.slot.id !== s.slot.id && t.slot.routineId !== rs.id && t.slot.childId === s.slot.childId
      && t.slot.kind === s.slot.kind && t.at >= rs.lo && t.at <= rs.hi;
  };
  const removed = new Set ();
  for (const s of sorted) {
    // a vicenda: resta il primo in ordine di orario (s, che viene prima di t, non si toglie)
    if (sorted.some((t) => !removed.has(t) && absorbs(t, s) && !(absorbs(s, t) && sorted.indexOf(s) < sorted.indexOf(t)))) removed.add(s);
  }
  return day.filter((o) => !removed.has(o));
}

// ---------- disponibilita' ----------
/** Una figura di supporto e' libera se ogni pezzo della finestra (uno per giorno locale) sta in una sua fascia.
 * Senza fasce indicate e' sempre libera: le fasce si scrivono solo dopo averla contattata (decisione di Francesco). */
function supportFree(s, from, to, tz) {
  if (!s.availability.length) return true;
  let t = from;
  while (t < to) {
    const date = localDate(t, tz), [y, m, d] = date.split("-").map(Number);
    const next = wallToMs(y, m, d + 1, 0, 0, tz);
    const end = Math.min(to, next);
    const a0 = localMinutes(t, tz), a1 = end === next ? 1440 : localMinutes(end, tz);
    const wd = weekdayIso(date);
    if (!s.availability.some((a) => a.weekdays.includes(wd) && hm(a.starts) <= a0 && a1 <= hm(a.ends))) return false;
    t = end;
  }
  return true;
}

function clashWith(list, o) {
  return (list || []).find((b) => overlaps(b.from, b.to, o.from, o.to) && !(b.at === o.at && b.place && b.place === place(o.slot)));
}

/** Fasce di lavoro e periodi di non disponibilita' di un componente che toccano la finestra (istanti, nel fuso). */
function blocksOf(input, who, o) {
  const out = [];
  const m = input.members.find((x) => x.id === who.id);
  const tz = input.timezone, first = localDate(o.from, tz), last = localDate(Math.max(o.from, o.to - 1), tz);
  const at = (date, t) => { const [y, mo, d] = date.split("-").map(Number), [h, mi] = String(t).split(":").map(Number); return wallToMs(y, mo, d, h, mi || 0, tz); };
  for (let date = first; date <= last; date = addDays(date, 1)) {
    const wd = weekdayIso(date);
    // orario del giorno (0020): sostituisce le fasce standard di quella data (anche per ogni pezzo a cavallo della mezzanotte)
    const ov = (input.workOverrides || []).find((x) => x.memberId === who.id && x.date === date);
    // festivita' o ferie (0032): nessuna fascia quel giorno, vince anche sull'orario del giorno; periodi ed eventi restano
    const hours = offWork(input, m, date) ? []
      : ov ? (ov.starts && ov.ends ? [{ weekdays: [wd], starts: ov.starts, ends: ov.ends, label: COVERAGE_TEXT.dayHours }] : [])
      : (m && m.workHours) || [];
    // orari spezzati (piu' fasce lo stesso giorno, es. 08:00-12:00 e 14:00-18:00): ognuna occupa solo la sua ora, nella
    // pausa la persona e' libera; in ordine di orario, cosi' le motivazioni non dipendono dall'ordine delle righe nel db
    for (const w of [...hours].sort((a, b) => hm(a.starts) - hm(b.starts) || hm(a.ends) - hm(b.ends))) {
      if (!w.weekdays.includes(wd) || !inParityWeek(w, date)) continue; // settimane alternate (0024)
      const start = at(date, w.starts), end = at(date, w.ends);
      if (overlaps(start, end, o.from, o.to)) out.push({ start, end, reason: { code: "work", who, title: w.label || "", from: new Date(start).toISOString(), to: new Date(end).toISOString() } });
    }
    for (const u of input.unavailability || []) {
      if (u.memberId !== who.id || date < u.from || date > u.to) continue;
      const timed = !!u.fromTime && !!u.toTime;
      const start = timed ? at(date, u.fromTime) : at(u.from, "00:00"), end = timed ? at(date, u.toTime) : at(addDays(u.to, 1), "00:00");
      if (!overlaps(start, end, o.from, o.to) || out.some((b) => b.reason.code === "away" && b.start === start)) continue;
      out.push({ start, end, reason: { code: "away", who, title: u.note || "", from: new Date(start).toISOString(), to: new Date(end).toISOString(),
        period: { from: u.from, to: u.to, fromTime: timed ? hhmm(u.fromTime) : null, toTime: timed ? hhmm(u.toTime) : null } } });
    }
  }
  return out;
}

/** `forced`: «Ci sono io» di questa persona (leave = fine degli impegni in ms, o null se non ha detto l'ora di uscita). */
function check(input, o, who, override, people, forced) {
  const reasons = [];
  let busy = false, tentative = false;
  const isForced = !!forced;
  if (who.type === "member") {
    const m = input.members.find((x) => x.id === who.id);
    if (!m) return { who, override, forced: isForced, free: false, tentative: false, reasons: [{ code: "unknown", who }] };
    if (m.role === "child" || m.id === o.slot.childId) return { who, override, forced: isForced, free: false, tentative: false, reasons: [{ code: "not_allowed", who }] };
    const evs = input.events
      // eventi di tutto il giorno (compleanni, promemoria): non occupano e non rendono il turno da confermare (Francesco, 17/12/2026)
      .filter((e) => !e.allDay && e.status !== "cancelled" && e.people.some((p) => p.memberId === who.id && p.role !== "informed")
        && overlaps(Date.parse(e.start), Date.parse(e.end), o.from, o.to))
      .sort((a, b) => Date.parse(a.start) - Date.parse(b.start));
    for (const e of evs) {
      const r = { code: "busy", who, title: e.title, from: e.start, to: e.end };
      if (forced) {
        // ha detto «ci sono io»: le proposte non contano; un impegno vero resta come conflitto gestito,
        // accorciato all'ora di uscita (se finisce prima della finestra non c'e' piu' conflitto)
        if (isProposalTitle(e.title)) continue;
        const end = forced.leave === null ? Date.parse(e.end) : Math.min(Date.parse(e.end), forced.leave);
        if (overlaps(Date.parse(e.start), end, o.from, o.to)) reasons.push({ ...r, code: "forced" });
        continue;
      }
      if (isProposalTitle(e.title)) { reasons.push({ ...r, code: "proposal" }); tentative = true; }
      else { reasons.push(r); busy = true; }
    }
    // orario di lavoro e non disponibilita' (0019): occupano come un impegno; con «ci sono io» conflitto gestito
    for (const b of blocksOf(input, who, o)) {
      if (forced) {
        const end = forced.leave === null ? b.end : Math.min(b.end, forced.leave);
        const title = b.reason.title || (b.reason.code === "work" ? COVERAGE_TEXT.workTitle : COVERAGE_TEXT.awayTitle);
        if (overlaps(b.start, end, o.from, o.to)) reasons.push({ ...b.reason, code: "forced", title });
        continue;
      }
      reasons.push(b.reason); busy = true;
    }
  } else {
    const s = input.support.find((x) => x.id === who.id);
    if (!s) return { who, override, forced: isForced, free: false, tentative: false, reasons: [{ code: "unknown", who }] };
    if (!supportFree(s, o.from, o.to, input.timezone)) {
      reasons.push({ code: s.availability.length ? "unavailable" : "no_availability", who, from: new Date(o.from).toISOString(), to: new Date(o.to).toISOString() });
      // la disponibilita' dichiarata di una figura di supporto e' solo un'indicazione: se l'hanno scelta per quel giorno
      // (sostituto del giorno) vale come «da confermare», non come esclusa
      if (override) tentative = true; else busy = true;
    }
  }
  // un componente scelto per quel giorno (sostituto del giorno) ma occupato in calendario: come per le figure di supporto,
  // vale «da confermare» e non viene saltato (chi sceglie sa che quell'impegno si sposta); il doppio turno resta escluso sotto
  if (who.type === "member" && override && !forced && busy) { busy = false; tentative = true; }
  const b = clashWith(people.get(whoKey(who)), o);
  // con «ci sono io» il doppio turno non lo toglie dalla copertura (l'ha deciso lui) ma resta segnalato
  if (b) { reasons.unshift({ code: "double", who, slotId: b.slotId }); if (!forced) busy = true; }
  // un impegno vero vale piu' di una proposta: le note «da confermare» restano solo se e' libero
  return { who, override, forced: isForced, free: !busy, tentative: !busy && tentative, reasons: busy ? reasons.filter((r) => r.code !== "proposal" && r.code !== "allday") : reasons };
}

/** Copertura di tutti i turni da `first` (giorno locale "YYYY-MM-DD") per `days` giorni, in ordine di orario. */
function computeCoverage(input0, first, days) {
  const input = withRefs(input0); // righe della custodia salvate con child_id (0033)
  // Si parte dal giorno prima: un turno della sera prima (o a cavallo della mezzanotte) puo' gia' occupare persone e auto.
  const occs = occurrencesOf(input, addDays(first, -1), days + 1);
  const people = new Map (), cars = new Map ();
  const out = [];
  for (const o of occs) {
    const base = o.chain || input.assignees.filter((a) => a.slotId === o.slot.id).sort((a, b) => a.position - b.position)
      .map(whoOf).filter((w) => !!w);
    const ovRow = (input.overrides || []).find((x) => x.slotId === o.slot.id && x.date === o.date);
    const ov = ovRow ? whoOf(ovRow) : null;
    const fRow = (input.forcings || []).find((x) => x.slotId === o.slot.id && x.date === o.date && !!x.memberId);
    const fw = fRow ? { type: "member", id: fRow.memberId } : null;
    let leave = null;
    if (fRow && fRow.leavesAt) {
      const [y, m, d] = o.date.split("-").map(Number), [h, mi] = String(fRow.leavesAt).split(":").map(Number);
      leave = wallToMs(y, m, d, h, mi || 0, input.timezone);
    }
    const chain = [];
    for (const w of [fw, ov, ...base]) if (w && !chain.some((z) => whoKey(z) === whoKey(w))) chain.push(w);
    // rimossi per quel giorno (0030): restano visibili nella catena ma non coprono
    const skipped = new Set((input.skips || []).filter((x) => x.slotId === o.slot.id && x.date === o.date).map((x) => whoKey(whoOf(x))).filter((k) => !!k));
    const checks = [];
    let chosen = null;
    for (const w of chain) {
      const f = !!fw && whoKey(w) === whoKey(fw), isOv = !!ov && whoKey(w) === whoKey(ov);
      if (!f && skipped.has(whoKey(w))) {
        checks.push({ who: w, override: isOv, forced: false, free: false, tentative: false, reasons: [{ code: "skipped", who: w }] });
        continue;
      }
      const c = check(input, o, w, isOv, people, f ? { leave } : undefined);
      checks.push(c);
      if (!chosen && c.free) chosen = c;
    }
    const reasons = [];
    if (!chain.length) reasons.push({ code: "no_one" });
    // auto: prima quella prenotata, poi le altre; libera = nessun turno sovrapposto (salvo stesso luogo e ora)
    let vehicleId = null;
    if (chosen && o.slot.needsCar) {
      const known = (id) => !!id && input.vehicles.some((v) => v.id === id);
      const pref = known(o.slot.vehicleId) ? (o.slot.vehicleId) : null;
      const order = [pref, ...input.vehicles.map((v) => v.id).filter((id) => id !== pref)].filter((id) => !!id);
      vehicleId = order.find((id) => !clashWith(cars.get(id), o)) || null;
      if (pref && vehicleId !== pref) reasons.push({ code: "car_taken", vehicleId: pref, slotId: (clashWith(cars.get(pref), o)).slotId });
      if (!vehicleId) reasons.push({ code: "no_car" });
    }
    const ok = !!chosen && (!o.slot.needsCar || !!vehicleId);
    let status = "uncovered";
    if (ok && chosen) {
      status = chosen.forced ? "forced" : chosen.tentative ? "tentative" : whoKey(chosen.who) === whoKey(base[0]) ? "covered" : "substitute";
      const bk = { from: o.from, to: o.to, at: o.at, place: place(o.slot), slotId: o.slot.id };
      people.set(whoKey(chosen.who), [...(people.get(whoKey(chosen.who)) || []), bk]);
      if (vehicleId) cars.set(vehicleId, [...(cars.get(vehicleId) || []), bk]);
    }
    // motivazioni: chi prima di chi copre non poteva (o tutti, se scoperto), piu' le note di chi copre
    const upTo = chosen && ok ? checks.indexOf(chosen) : checks.length - 1;
    const why = checks.slice(0, upTo + 1).flatMap((c) => c.reasons);
    out.push({
      slotId: o.slot.id, childId: o.slot.childId, kind: o.slot.kind, date: o.date,
      at: new Date(o.at).toISOString(), from: new Date(o.from).toISOString(), to: new Date(o.to).toISOString(),
      status, responsible: ok && chosen ? chosen.who : null, principal: base[0] || null, override: !!ov,
      forced: fRow ? { memberId: fRow.memberId, leavesAt: fRow.leavesAt ? String(fRow.leavesAt).slice(0, 5) : null, note: fRow.note || "" } : null,
      vehicleId: ok ? vehicleId : null, checks, reasons: [...why, ...reasons],
    });
  }
  return out.filter((o) => o.date >= first).sort((a, b) => Date.parse(a.at) - Date.parse(b.at) || (a.slotId < b.slotId ? -1 : 1));
}

/** Chi potrebbe coprire quel turno in quel giorno (per la scelta di un sostituto): componenti adulti e ragazzi (non il
 * figlio del turno) e figure di supporto, ciascuno valutato come se fosse la sostituzione del giorno (senza la sua
 * eventuale rimozione di quel giorno: sceglierlo la toglie). */
function possibleSubstitutes(input0, slotId, date) {
  const input = withRefs(input0);
  const slot = slotOf(slotId, input.slots); // anche la custodia (0031): figlio dall'id sintetico
  if (!slot) return [];
  const pool = [
    ...input.members.filter((m) => m.role !== "child" && m.id !== slot.childId).map((m) => ({ type: "member", id: m.id })),
    ...input.support.map((s) => ({ type: "support", id: s.id })),
  ];
  const others = (input.overrides || []).filter((o) => !(o.slotId === slotId && o.date === date));
  // la scelta del sostituto si valuta senza il «ci sono io» di quel giorno
  const forcings = (input.forcings || []).filter((f) => !(f.slotId === slotId && f.date === date));
  const out = [];
  for (const who of pool) {
    const overrides = [...others, { slotId, date, memberId: who.type === "member" ? who.id : null, supportId: who.type === "support" ? who.id : null }];
    const skips = (input.skips || []).filter((x) => !(x.slotId === slotId && x.date === date && whoKey(whoOf(x)) === whoKey(who)));
    const occ = computeCoverage({ ...input, overrides, forcings, skips }, date, 1).find((o) => o.slotId === slotId && o.date === date);
    if (occ) out.push({ who, occurrence: occ });
  }
  return out;
}

// ---------- testi (un solo punto, per la traduzione futura) ----------
const COVERAGE_TEXT = {
  title: "Copertura",
  status: { covered: "Coperto", substitute: "Sostituto", tentative: "Da confermare", forced: "Ci sono io", uncovered: "Scoperto" },
  kind: { school_in: "Entrata", school_out: "Uscita", sport: "Sport", other: "Turno", care: "Custodia" },
  reason: {
    busy: "{who} ha {title} {from}-{to}",
    allday: "{who} ha {title} (tutto il giorno)",
    proposal: "{who} forse ha {title} {from}-{to}",
    unavailable: "{who} non disponibile {from}-{to}",
    no_availability: "{who} senza disponibilità",
    double: "{who} copre già {slot}",
    not_allowed: "{who} non può coprire",
    unknown: "persona non trovata",
    no_one: "nessuno assegnato",
    no_car: "nessuna auto libera",
    car_taken: "{vehicle} già prenotata per {slot}",
    forced: "conflitto con {title} {when}, gestito",
    work: "{who} è al lavoro {from}-{to}{label}",
    away: "{who} non è disponibile {period}{label}",
    skipped: "{who} non c'è",
  },
  workTitle: "lavoro", awayTitle: "non disponibile", dayHours: "orario del giorno",
  // interfaccia (PWA)
  ui: {
    today: "Oggi", substituteFor: "Sostituto per oggi", remove: "Togli", travel: "Tragitto", car: "Auto",
    preview: "Anteprima", notOnline: "0016 non ancora online", example: "Esempio", chain: "Catena",
    modeTop: "In alto", modeTime: "Sull'ora",
    forceMe: "Ci sono io", forceUndo: "Annulla", leavesAt: "Esco alle", note: "Nota", forceNotOnline: "0017 non ancora online",
  },
  // notifiche (notify.ts)
  notice: {
    uncovered: "Scoperto", changed: "Cambia chi copre", now: "Ora", why: "Perché lo ricevi", yourTurn: "tocca a te", about: "riguarda {name}",
    forced: "Ci sono io", unforced: "Annullato «Ci sono io»", leaves: "esce alle {time}", inChain: "eri nella catena",
  },
};

/** Ora mostrata all'utente, sempre HH:MM: "08:30", "10:00" (es. «Git Basics 10:00-17:00»). */
function shortTime(iso, tz) {
  const p = parts(Date.parse(iso), tz);
  return `${pad(p.h)}:${pad(p.min)}`;
}
/** "8:30", "08:30:00" -> "08:30" (orari salvati come time). */
function hhmm(t) {
  const [h, m] = String(t).split(":").map(Number);
  return `${pad(h || 0)}:${pad(m || 0)}`;
}
function whoName(w, n) {
  if (!w) return "?";
  const list = w.type === "member" ? n.members : n.support;
  const x = list.find((z) => z.id === w.id);
  return x ? x.name : "?";
}
/** Turno in breve: "Uscita Ludo 16:15", "Entrata Ludo 08:30" (etichetta del turno se c'e'); custodia: "Custodia Ludo". */
function slotName(slotId, n) {
  const s = slotOf(slotId, n.slots);
  if (!s) return "?";
  const child = n.members.find((m) => m.id === s.childId);
  return `${s.label || COVERAGE_TEXT.kind[s.kind] || COVERAGE_TEXT.kind.other}${child ? " " + child.name : ""}${s.at ? " " + hhmm(s.at) : ""}`;
}
const dm = (date) => `${date.slice(8, 10)}/${date.slice(5, 7)}`;
/** «il 15/12», «dal 15/12 al 18/12», con la fascia se c'e': «dal 15/12 al 18/12, 10:00-12:00». */
function periodText(p) {
  const days = p.from === p.to ? `il ${dm(p.from)}` : `dal ${dm(p.from)} al ${dm(p.to)}`;
  return p.fromTime && p.toTime ? `${days}${p.from === p.to ? "" : ","} ${p.fromTime}-${p.toTime}` : days;
}
/** Motivazione leggibile, es. «Francesco ha Git Basics 10:00-17:00». */
function describe(r, n) {
  const t = COVERAGE_TEXT.reason[r.code] || r.code;
  const v = n.vehicles.find((z) => z.id === r.vehicleId);
  const vals = {
    who: whoName(r.who, n), title: r.title || "", slot: slotName(r.slotId, n), vehicle: v ? v.name : "?",
    from: r.from ? shortTime(r.from, n.timezone) : "", to: r.to ? shortTime(r.to, n.timezone) : "",
    label: r.title ? ` (${r.title})` : "", period: r.period ? periodText(r.period) : "",
    when: r.period ? periodText(r.period) : `${r.from ? shortTime(r.from, n.timezone) : ""}-${r.to ? shortTime(r.to, n.timezone) : ""}`,
  };
  return t.replace(/\{(\w+)\}/g, (_, k) => vals[k] ?? "");
}
root.COVERAGE = { wallToMs, localDate, addDays, weekdayIso, weekParityOf, isProposalTitle, whoKey, whoFromKey, offWork, careSlotId, careRef, refSlotId, slotColumns, slotOf, computeCoverage, possibleSubstitutes, COVERAGE_TEXT, shortTime, hhmm, whoName, slotName, describe };
})(typeof window !== "undefined" ? window : globalThis);
