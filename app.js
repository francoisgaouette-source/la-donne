// La Donne (app.ladonne.ai) : les règles des jeux, le groupe d'amis et les soirées de jeux.
// Aucune étape de compilation. Données : Supabase (projet La Donne), comptes : HoldingAI (compte.letabli.ai).
// Écrans (adresse après #) :
//   (vide)            catalogue des jeux          <id du jeu>        fiche, animation, carnet de points
//   ajouter           ajouter un jeu              modifier-<id>      modifier un jeu qu'on a ajouté
//   soirees           les soirées du groupe       soiree-<id>        une soirée : dates, réponses, jeux
//   nouvelle-soiree   proposer une soirée         groupe             le groupe, les joueurs, les invitations
(function () {
"use strict";
const C = window.APP_CONFIG || {};
const G = window.G || [], SCN = window.SCN || {};
const ADRESSE = (C.HOLDINGAI && C.HOLDINGAI.retour) || location.origin + "/";

/* ---------- Outils ---------- */
const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const store = { get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* rien */ } } };
const nouvelId = (p) => p + "-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const $ = (s) => document.querySelector(s);
const app = document.getElementById("app");
let toastT = null;
function toast(t) {
  let el = $("#toast");
  if (!el) { el = document.createElement("div"); el.id = "toast"; el.className = "toast"; el.setAttribute("role", "status"); document.body.appendChild(el); }
  el.textContent = t; el.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { el.hidden = true; }, 3200);
}
const erreurTexte = (e) => {
  const m = (e && (e.message || e.error_description || e.details)) || String(e || "");
  if (/fetch|network|Failed/i.test(m)) return "Pas de connexion Internet. Réessayez dans un instant.";
  return m.replace(/^.*?exception:\s*/i, "") || "Ça n'a pas fonctionné. Réessayez.";
};
const initiales = (n) => String(n || "?").trim().split(/\s+/).map((x) => x[0]).slice(0, 2).join("").toUpperCase() || "?";
const telAffiche = (p) => { const d = String(p || "").replace(/\D/g, "").slice(-10); return d.length === 10 ? `${d.slice(0, 3)} ${d.slice(3, 6)}-${d.slice(6)}` : p || ""; };
const smsLien = (num, corps) => `sms:${num || ""}${/iPhone|iPad|iPod/.test(navigator.userAgent) ? "&" : "?"}body=${encodeURIComponent(corps)}`;
const fmtDate = (s, court) => {
  const d = new Date(s); if (isNaN(d)) return s;
  const j = new Intl.DateTimeFormat("fr-CA", court ? { weekday: "short", day: "numeric", month: "short" } : { weekday: "long", day: "numeric", month: "long" }).format(d);
  const h = d.getHours() + " h" + (d.getMinutes() ? " " + String(d.getMinutes()).padStart(2, "0") : "");
  return j.charAt(0).toUpperCase() + j.slice(1) + ", " + h;
};
const passee = (s) => { const d = new Date(s); return !isNaN(d) && d.getTime() < Date.now() - 6 * 3600e3; };

/* ---------- Animation des règles (moteur repris de « Règles de jeux ») ---------- */
const RX = /^(-)?(\w+)(?::([a-z]):([^@]*))?(?:@(-?[\d.]+),(-?[\d.]+)(?:,(-?[\d.]+))?)?([!~^]*)$/u;
function stateAt(sc, k) { const m = new Map(); let z = 0; for (let i = 0; i <= k; i++) { for (const [id, v] of [...m]) { if (v.type === "t") m.delete(id); else v.hi = false; }
  for (const s of sc[i][1].split(" ").filter(Boolean)) { const r = RX.exec(s); if (!r) continue; const [, del, id, type, label, x, y, rot, fl] = r; if (del) { m.delete(id); continue; }
    let o = { ...(m.get(id) || { type: "t", label: "", x: 50, y: 50, rot: 0, down: false }) }; if (type) { o.type = type; o.label = (label || "").replace(/_/g, " "); o.down = fl.includes("~"); } else { if (fl.includes("~")) o.down = true; if (fl.includes("^")) o.down = false; }
    if (x != null) { o.x = +x; o.y = +y; if (rot != null) o.rot = +rot; } o.hi = fl.includes("!"); o.z = ++z; m.set(id, o); } } return m; }
const PIPS = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
function inner(o) { if (o.down) return ""; const L = o.label;
  if (o.type === "c") return `<b>${esc(L.slice(0, -1))}</b><i>${esc(L.slice(-1))}</i>`;
  if (o.type === "d") { const [a, b] = L.split("-"); return `<span>${esc(a)}</span><span>${esc(b)}</span>`; }
  if (o.type === "e") { const v = /^[a-z]/.test(L) ? L.slice(1) : L; return [...Array(9)].map((_, j) => `<i class="${(PIPS[v] || []).includes(j) ? "on" : ""}"></i>`).join(""); }
  if (o.type === "q" || o.type === "u") return `<b>${esc(L.slice(1))}</b>`;
  if (o.type === "t") return esc(L); return ""; }
let P = { g: null, k: 0, timer: null };
function draw() { const stg = document.getElementById("stg"); if (!stg || !P.g) return; const sc = SCN[P.g.id], m = stateAt(sc, P.k);
  for (const el of stg.children) if (!m.has(el.dataset.id)) { el.style.opacity = 0; el.classList.remove("hi"); }
  for (const [id, o] of m) { let el = stg.querySelector(`[data-id="${id}"]`);
    if (!el) { el = document.createElement("div"); el.dataset.id = id; el.style.opacity = 0; el.style.left = o.x + "%"; el.style.top = o.y + "%"; el.style.transform = `translate(-50%,-50%) rotate(${o.rot}deg)`; stg.appendChild(el); el.getBoundingClientRect(); }
    const sig = o.type + "|" + o.label + "|" + o.down; if (el.dataset.sig !== sig) { el.dataset.sig = sig; el.className = "tk " + o.type + (o.type === "u" || o.type === "q" ? " u" + o.label[0] : "") + (o.type === "e" && /^[a-z]/.test(o.label) ? " e" + o.label[0] : "") + (o.type === "u" && o.label.length > 4 ? " sm" : "") + (o.down ? " down" : "") + (o.type === "c" && /[♥♦]/.test(o.label) ? " red" : ""); el.innerHTML = inner(o); }
    el.classList.toggle("hi", o.hi); el.style.left = o.x + "%"; el.style.top = o.y + "%"; el.style.zIndex = o.z; el.style.transform = `translate(-50%,-50%) rotate(${o.rot}deg) scale(${o.hi ? 1.1 : 1})`; el.style.opacity = 1; }
  $("#cap").textContent = sc[P.k][0]; $("#cnt").textContent = `${P.k + 1} / ${sc.length}`;
  $("#prv").disabled = P.k === 0; $("#nxt").disabled = P.k === sc.length - 1; $("#ply").textContent = P.timer ? "Pause" : (P.k === sc.length - 1 ? "Revoir" : "Lecture"); }
function stopAnim() { clearInterval(P.timer); P.timer = null; }
function playAnim() { const n = SCN[P.g.id].length; if (P.timer) { stopAnim(); draw(); return; } if (P.k === n - 1) P.k = 0;
  P.timer = setInterval(() => { if (P.k < n - 1) { P.k++; if (P.k === n - 1) stopAnim(); draw(); } else { stopAnim(); draw(); } }, 3400); draw(); }

/* ---------- État ---------- */
const S = {
  session: null,     // { uid, phone, nom } du compte HoldingAI
  sb: null,          // client Supabase
  lien: null,        // { player_id, group_id } : le groupe actif de ce compte
  cands: [],         // groupes où ce cellulaire est inscrit (mes_groupes)
  groupe: null,      // { id, owner, organizers, data }
  joueurs: [],       // [{ id, acct, data }]
  tels: {},          // player_id → numéro (10 chiffres), visible par les membres du groupe
  soirees: [],       // [{ id, data, created_at }]
  remote: [],        // jeux ajoutés par la communauté (table jeux)
  pret: false,       // le groupe a fini de charger
  canal: null,
};
const moiJoueur = () => S.lien && S.joueurs.find((j) => j.id === S.lien.player_id);
const nomJoueur = (id) => { const j = S.joueurs.find((x) => x.id === id); return j ? (j.data.nom || "Sans nom") : "Ancien joueur"; };
const estOrga = () => !!(S.lien && S.groupe && (S.groupe.owner === S.lien.player_id || (S.groupe.organizers || []).includes(S.lien.player_id)));
const estProprio = () => !!(S.lien && S.groupe && S.groupe.owner === S.lien.player_id);

/* ---------- Jeux : catalogue + jeux ajoutés ---------- */
const KINDS = ["Cartes", "Dominos", "Dés", "Société"];
// Le nom affiché de chaque famille, au singulier (règle U13, 16 décembre 2026). Les valeurs de KINDS restent celles de la base.
const famille = (k) => ({ Tous: "Tout", Cartes: "Jeu de cartes", Dominos: "Domino", "Dés": "Jeu de dés", "Société": "Jeu de société" })[k] || k;
const clampN = (v, d) => { v = Math.round(+v); return v >= 1 && v <= 20 ? v : d; };
function normUser(x, owner, rowId, statut) { const t = (v, n) => String(v == null ? "" : v).slice(0, n); const paras = (v) => t(v, 4000).split(/\n+/).map((s) => s.trim()).filter(Boolean).map(esc);
  const s = [["Mise en place", paras(x.setup)], ["Déroulement", paras(x.play)], ["Fin et points", paras(x.end)]].filter((a) => a[1].length);
  const mn = clampN(x.min, 2), mx = Math.max(mn, clampN(x.max, mn));
  return { id: "u-" + t(rowId || x.id, 40).replace(/[^A-Za-z0-9-]/g, ""), name: t(x.name, 60).trim() || "Sans nom", kind: KINDS.includes(x.kind) ? x.kind : "Société", min: mn, max: mx,
    time: esc(t(x.time, 30).trim() || "—"), gear: t(x.gear, 140).trim() || "—", score: x.score === "low" || x.score === "high" ? x.score : null, quick: t(x.quick, 220).trim(),
    s: s.length ? s : [["Règles", ['<span class="soft">Pas encore de règles.</span>']]], tip: t(x.tip, 300).trim(), user: true, author: t(x.author, 40).trim(), owner, statut: statut === "approuve" ? "approuve" : "a_approuver", raw: { ...x, id: rowId || x.id } }; }
// Un jeu partagé par un joueur reste « à approuver » tant que l'équipe ne l'a pas approuvé (correction du 14 décembre 2026) :
// seuls son auteur et l'équipe le voient. La base applique la même règle (migration 20261214_jeux_a_approuver).
const visible = (g) => g.statut === "approuve" || mine(g) || S.estAdmin;
const all = () => G.concat(S.remote.filter(visible));
const aApprouver = (g) => g.user && g.statut !== "approuve";
const jeuParId = (id) => all().find((g) => g.id === id);
const mine = (g) => g.user && S.session && g.owner === S.session.uid;
async function chargerJeux() {
  try {
    const { data, error } = await S.sb.from("jeux").select("id,auteur,statut,data").order("cree", { ascending: true }).limit(500);
    if (error) throw error;
    S.remote = (data || []).map((r) => normUser(r.data || {}, r.auteur, r.id, r.statut));
  } catch (e) { /* le catalogue reste utilisable */ }
}
async function enregistrerJeu(raw, effacer) {
  if (effacer) { const { error } = await S.sb.from("jeux").delete().eq("id", raw.id); if (error) throw error; }
  else { const { error } = await S.sb.from("jeux").upsert({ id: raw.id, data: raw }); if (error) throw error; }
  await chargerJeux();
}

/* ---------- Groupe ---------- */
async function chargerGroupe() {
  if (!S.session) { S.pret = true; return; }
  const sb = S.sb;
  try {
    const invite = sessionStorage.getItem("tapis.invite");
    const [l, m] = await Promise.all([sb.from("liens").select("player_id,group_id").maybeSingle(), sb.rpc("mes_groupes")]);
    S.lien = l.data || null;
    S.cands = (m.data || []).filter((c) => !c.archived);
    let cible = null;
    if (invite && S.cands.some((c) => c.player_id === invite)) cible = invite;
    else if (!S.lien && S.cands.length === 1) cible = S.cands[0].player_id;
    if (invite) sessionStorage.removeItem("tapis.invite");
    if (invite && !cible) S.inviteRatee = true;
    if (cible && (!S.lien || S.lien.player_id !== cible)) {
      const r = await sb.rpc("relier_joueur", { p_joueur: cible });
      if (r.error) throw r.error;
      S.lien = { player_id: cible, group_id: r.data };
      if (invite) S.bienvenue = true;
    }
    if (S.lien) await chargerDonneesGroupe();
  } catch (e) { S.erreurGroupe = erreurTexte(e); }
  S.pret = true;
}
async function chargerDonneesGroupe() {
  const sb = S.sb, g = S.lien.group_id;
  const [gr, js, ts, ss, dg] = await Promise.all([
    sb.from("groupes").select("id,owner,organizers,data,deleted").eq("id", g).maybeSingle(),
    sb.from("joueurs").select("id,acct,data").eq("group_id", g),
    sb.from("telephones").select("player_id,phone").eq("group_id", g),
    sb.from("soirees").select("id,data,created_at").eq("group_id", g).order("created_at", { ascending: false }).limit(200),
    sb.from("donnees_groupe").select("data").eq("group_id", g).maybeSingle(),
  ]);
  if (gr.error) throw gr.error;
  if (!gr.data || gr.data.deleted) { S.lien = null; S.groupe = null; return; }
  S.groupe = gr.data;
  S.joueurs = (js.data || []).sort((a, b) => (a.data.nom || "").localeCompare(b.data.nom || "", "fr"));
  S.tels = {}; (ts.data || []).forEach((t) => { S.tels[t.player_id] = t.phone; });
  S.soirees = ss.data || [];
  S.donnees = (dg && dg.data && dg.data.data) || {};
  ecouter();
}
function ecouter() {
  if (S.canal) { S.sb.removeChannel(S.canal); S.canal = null; }
  if (!S.lien) return;
  const g = S.lien.group_id;
  let t = null;
  const rafraichir = () => { clearTimeout(t); t = setTimeout(async () => { try { await chargerDonneesGroupe(); if (/^(soiree|soirees|groupe)/.test(location.hash.slice(1)) && !document.querySelector("form.edit")) route(true); majOnglets(); } catch (e) { /* rien */ } }, 400); };
  S.canal = S.sb.channel("groupe-" + g)
    .on("postgres_changes", { event: "*", schema: "public", table: "soirees", filter: "group_id=eq." + g }, rafraichir)
    .on("postgres_changes", { event: "*", schema: "public", table: "joueurs", filter: "group_id=eq." + g }, rafraichir)
    .subscribe();
}

/* ---------- Soirées : lecture des réponses ---------- */
// data : { titre, lieu, chez, dates:[ "AAAA-MM-JJTHH:MM" ], jeux:[id], places, note, par, fixee, annulee, rep_<joueur>: { <date>: "oui"|"pe"|"non" } }
const repsDe = (s, date) => { const out = { oui: [], pe: [], non: [] };
  S.joueurs.forEach((j) => { const r = (s.data["rep_" + j.id] || {})[date]; if (out[r]) out[r].push(j.id); }); return out; };
const datesDe = (s) => (s.data.fixee ? [s.data.fixee] : (s.data.dates || [])).slice().sort();
const prochaineDate = (s) => datesDe(s).find((d) => !passee(d)) || null;
const aVenir = (s) => !s.data.annulee && !!prochaineDate(s);
const sansReponse = (s) => { if (!S.lien || !aVenir(s)) return false; const r = s.data["rep_" + S.lien.player_id] || {}; return datesDe(s).filter((d) => !passee(d)).some((d) => !r[d]); };

/* ---------- Coquille : barre du haut et onglets ---------- */
const ICO = {
  pari: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><ellipse cx="9" cy="7" rx="6" ry="2.6"/><path d="M3 7v4c0 1.4 2.7 2.6 6 2.6s6-1.2 6-2.6V7"/><path d="M9 16.2c-3.3 0-6-1.2-6-2.6"/><path d="M3 11v5c0 1.4 2.7 2.6 6 2.6"/><ellipse cx="16" cy="14" rx="5" ry="2.3"/><path d="M11 14v4c0 1.3 2.2 2.3 5 2.3s5-1 5-2.3v-4"/></svg>`,
  reglages: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="3.2"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1"/></svg>`,
  jeux: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="11" height="15" rx="2" transform="rotate(-8 8 12)"/><rect x="10" y="4" width="11" height="15" rx="2" fill="currentColor" fill-opacity=".15"/></svg>`,
  soirees: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/><circle cx="12" cy="15" r="1.6" fill="currentColor"/></svg>`,
  groupe: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.6 3.4-5.5 6.5-5.5s5.7 1.9 6.5 5.5"/><circle cx="17" cy="9" r="2.6"/><path d="M16.5 14.2c2.6.1 4.3 1.8 5 4.8"/></svg>`,
  parties: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><rect x="4" y="3" width="16" height="18" rx="2.5"/><path d="M8 8h8M8 12h8M8 16h5"/></svg>`,
  compte: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21c1-4.2 4.2-6.5 8-6.5s7 2.3 8 6.5"/></svg>`,
  accueil: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 11.5 12 4l9 7.5M6 10v10h12V10"/></svg>`,
  classement: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0V4zM7 6H4a3 3 0 0 0 3 4M17 6h3a3 3 0 0 1-3 4"/></svg>`,
  banque: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 9.5 12 4l9 5.5M5 10v8M9.7 10v8M14.3 10v8M19 10v8M3 20h18"/></svg>`,
};
// « L'app selon l'appareil » (gabarit commun de L'Établi) : les onglets du téléphone et de l'iPad, dans l'ordre. Compte toujours en dernier.
if (window.Aide) Aide.regler({ app: "La Donne", slug: "la-donne", source: "app.ladonne.ai", marque: "#89111E", tu: true, portrait: "img/mireille.webp",
  exemples: { idee: "Au chalet, on ne s’entend jamais sur qui brasse les cartes et qui commence.", question: "Le pointage de ma partie de Rami a disparu quand j’ai fermé l’app." } });
const ENTREES = [["accueil", "#", "Accueil"], ["compte", "#groupe", "Groupe"], ["soirees", "#soirees", "Soirée"], ["parties", "#parties", "Partie"], ["pari", "#pari", "Pari"], ["jeux", "#jeux", "Jeu"], ["classement", "#classement", "Classement"], ["reglages", "#reglages", "Réglage"]];   // Réglages : toujours en dernier (etabli-reglages, 6 décembre 2026)
// Ordinateur : le menu de gauche comme celui du Fanion (Francois, 16 décembre 2026) : une entrée par section, icône et nom, Réglages en bas.
// Accueil, Groupe, Soirée, Parties, Jeux. Plus d’accordéon « Banque » : les joueurs sont sous Groupe, les jeux ont leur entrée.
const ICO_ENTREE = { compte: "groupe" };
const MENU_GAUCHE = () => ENTREES.map(lienEntree).join("");
// La barre commune de L'Établi (3 décembre 2026) : l'ampoule (Une idée?) et le point d'interrogation (Question ou problème),
// icônes seules, ouvrent la petite fenêtre commune (aide.js) sur place : on reste dans l'app.
const AIDES = `<button type="button" class="aide-ico" data-aide="idee" aria-label="Une idée?" title="Une idée?"><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" focusable="false"><path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.6 10.8c.7.6 1.1 1.3 1.1 2.2h5c0-.9.4-1.6 1.1-2.2A6 6 0 0 0 12 3z" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></button><button type="button" class="aide-ico" data-aide="question" aria-label="Question ou problème" title="Question ou problème"><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="9.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M9.3 9.2a2.8 2.8 0 0 1 5.4 1c0 1.9-2.7 2.4-2.7 4.1" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><circle cx="12" cy="17.6" r="1.2" fill="currentColor"/></svg></button>`;
const COURT = { classement: "Cote" };   // au téléphone, 8 onglets : un nom court pour qu'ils ne se chevauchent pas
const lienEntree = ([k, h, t]) => { const ico = ICO[ICO_ENTREE[k] || k]; return `<a href="${h}" data-tab="${k}"${COURT[k] ? ` aria-label="${t}"` : ""}>${k === "soirees" ? `<span class="pt">${ico}<i class="badge" hidden></i></span>` : ico}${COURT[k] ? `<span class="nom-long">${t}</span><span class="nom-court" aria-hidden="true">${COURT[k]}</span>` : `<span>${t}</span>`}</a>`; };
function coquille() {
  document.body.insertAdjacentHTML("afterbegin", `<header class="top"><a class="logo" href="#" aria-label="La Donne, accueil"><span class="ent-symbole" aria-hidden="true"><svg viewBox="0 0 64 64" aria-hidden="true"><g><g transform="rotate(14 44 34)"><rect x="30" y="12" width="26" height="38" rx="4" fill="#FAF3E6" stroke="#89111E" stroke-width="2.6"/><path d="M43 26c-3 4-6 6-6 9a3 3 0 0 0 5 2l-1 4h4l-1-4a3 3 0 0 0 5-2c0-3-3-5-6-9z" fill="#89111E"/></g><g transform="rotate(-10 22 32)"><rect x="8" y="12" width="26" height="38" rx="4" fill="#FAF3E6" stroke="#89111E" stroke-width="2.6"/><text x="12" y="23" font-family="Georgia,serif" font-weight="700" font-size="9" fill="#89111E">A</text><path d="M21 42c-4-3-8-6-8-10a4 4 0 0 1 8-2 4 4 0 0 1 8 2c0 4-4 7-8 10z" fill="#89111E"/></g></g></svg></span><img class="ent-visage" id="entVisage" src="img/mireille.webp" alt="" width="40" height="40"><span class="ent-id"><span class="ent-nom">La Donne</span><span class="ent-promesse" id="entPromesse">Les règles en deux minutes, la soirée en prime.</span></span></a><span class="grp" id="grpNom"></span><span class="aides aides-haut">${AIDES}</span><nav class="nav-entete" aria-label="Sections">${ENTREES.map(lienEntree).join("")}</nav><a class="rond" href="https://compte.letabli.ai/compte?app=la-donne" aria-label="Votre compte" title="Votre compte"><img src="etabli-symbole.svg" alt="" width="30" height="30"></a></header>`);
  // Ordinateur : menu latéral à gauche, espace de travail au centre, détail à droite. iPad paysage : liste des parties à gauche.
  app.insertAdjacentHTML("beforebegin", `<div class="cadre"><nav class="menu-lateral" aria-label="Sections"><a class="ml-marque" href="#"><b>La Donne</b><i>Fait à L’Établi</i></a>${MENU_GAUCHE()}</nav><nav class="liste-parties" id="listeParties" aria-label="Partie en cours"></nav></div>`);
  $(".cadre").append(app);
  $(".cadre").insertAdjacentHTML("beforeend", `<aside class="detail" id="detail" aria-label="Détail"></aside>`);
  document.body.insertAdjacentHTML("beforeend", `<nav class="tabs" aria-label="Sections">${ENTREES.map(lienEntree).join("")}</nav>`);
  // La Banque s'ouvre et se referme d'un clic (une rubrique en accordéon, comme dans Le Fanion)
  // Toucher l'entrée de l'écran déjà ouvert ramène à sa page de départ (ex. : d'un pari à la liste des paris)
  document.addEventListener("click", (e) => { const t = e.target.closest && e.target.closest("a[data-tab]"); if (t && t.getAttribute("href") === (location.hash || "#") && (S.pariSel || S.pariForm)) { S.pariSel = null; S.pariForm = null; route(true); window.scrollTo(0, 0); } });
  document.addEventListener("click", (e) => { const b = e.target.closest && e.target.closest("[data-banque]"); if (b) ouvrirBanque(b.getAttribute("aria-expanded") !== "true");
    const r = e.target.closest && e.target.closest("[data-rubrique]"); if (r) ouvrirRubrique(r.dataset.rubrique, r.getAttribute("aria-expanded") !== "true");
    // Groupes (comme Le Fanion) : passer à un autre groupe, ou en créer un
    const g = e.target.closest && e.target.closest("[data-menu-groupe]"); if (g && S.lien && g.dataset.menuGroupe !== S.lien.player_id) { e.preventDefault(); groupeAction("relier", { dataset: { id: g.dataset.menuGroupe }, disabled: false }); }
    const c = e.target.closest && e.target.closest("[data-menu-nouveau]"); if (c && S.session) { e.preventDefault(); if (location.hash !== "#groupe") location.hash = "groupe"; setTimeout(() => groupeAction("nouveau-groupe", c), 80); } });
}
const ouvrirRubrique = (id, o) => { const s = document.getElementById(id); if (!s) return; s.classList.toggle("ouvert", o); s.querySelector("[data-rubrique]").setAttribute("aria-expanded", o); };
// La liste des groupes du menu de gauche : le groupe ouvert en premier, puis les autres, puis « + Créer un groupe »
function majMenuGroupes() {
  const el = $("#mlGroupesItems"); if (!el) return;
  const liste = (S.cands || []).filter((c) => c.groupe);
  const actuel = S.lien && S.lien.player_id, ecran = location.hash.slice(1) === "groupe";
  el.innerHTML = (liste.length ? liste.map((c) => `<a class="ml-item${c.player_id === actuel && ecran ? " on" : ""}" href="#groupe" data-menu-groupe="${esc(c.player_id)}">${esc((c.groupe || {}).nom || "Groupe")}</a>`).join("") : `<a class="ml-item${ecran ? " on" : ""}" href="#groupe">Mon groupe</a>`)
    + `<a class="ml-item ml-ajout" href="#groupe" data-menu-nouveau>+ Créer un groupe</a>`;
}
const ouvrirBanque = (o) => { const s = $("#mlBanque"); if (!s) return; s.classList.toggle("ouvert", o); s.querySelector("[data-banque]").setAttribute("aria-expanded", o); };
function majOnglets() {
  const h = location.hash.slice(1);
  const tab = !h ? "accueil" : /^(soiree|nouvelle-soiree)/.test(h) ? "soirees" : (h === "groupe" || h === "joueurs") ? "compte" : h === "reglages" ? "reglages" : h === "pari" ? "pari" : h === "classement" ? "classement" : /^partie/.test(h) ? "parties" : "jeux";
  ouvrirBanque(tab === "jeux" || tab === "joueurs");
  majMenuGroupes(); ouvrirRubrique("mlGroupes", tab === "compte");   // la Banque s'ouvre sur ses écrans, se referme ailleurs
  document.querySelectorAll("[data-tab]").forEach((a) => { const on = a.dataset.tab === tab; a.classList.toggle("on", on); on ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current"); });
  const n = S.soirees.filter(sansReponse).length;
  document.querySelectorAll(".badge").forEach((b) => { b.hidden = !n; b.textContent = n; });
  const gn = $("#grpNom"); if (gn) gn.textContent = S.groupe ? (S.groupe.data.nom || "") : "";
}

/* ---------- Écran : connexion requise ---------- */
function ecranConnexion(titre, texte) {
  app.innerHTML = `<div class="felt band"><div class="in"><h1>${esc(titre)}</h1><p class="lede">${esc(texte)}</p></div></div>
  <div class="band"><div class="in"><div class="sec"><h2>Un seul compte pour toutes les apps de L’Établi</h2>
  <p>On se connecte avec son cellulaire. Si un ami vous a ajouté à son groupe, utilisez le même numéro : vous arriverez directement dans son groupe.</p>
  <button class="btn go wide" data-act="connecter" style="margin:6px 0 14px">Continuer</button></div>
  <p class="note">Les règles des jeux restent ouvertes à tous, sans compte.</p></div></div>`;
}
const attendre = () => { app.innerHTML = `<div class="spin">Chargement…</div>`; };

/* ---------- Écrans : catalogue et fiche de jeu ---------- */
let F = { kind: "Tous", n: 0, q: "" }, confirmClear = false, editConfirm = false;
const dice = `<svg viewBox="0 0 52 64" aria-hidden="true"><rect x="4" y="22" width="28" height="28" rx="6" fill="#d7263d" transform="rotate(-10 18 36)"/><rect x="20" y="12" width="28" height="28" rx="6" fill="#fff" stroke="#e3e0d8" stroke-width="2"/>${[[27, 19], [34, 26], [41, 33]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.8" fill="#18201c"/>`).join("")}<circle cx="13" cy="32" r="2.6" fill="#fff"/><circle cx="22" cy="40" r="2.6" fill="#fff"/></svg>`;
const icon = (k) => k === "Société" ? `<svg viewBox="0 0 52 64" aria-hidden="true"><path d="M26 6a9 9 0 0 1 9 9c0 3-1 5-3 7l14 6c3 1 4 5 1 7l-9 3 8 16c1 3-1 5-4 5H34l-8-12-8 12h-8c-3 0-5-2-4-5l8-16-9-3c-3-2-2-6 1-7l14-6c-2-2-3-4-3-7a9 9 0 0 1 9-9z" fill="#d7263d"/></svg>` : k === "Dés" ? dice : k === "Dominos"
  ? `<svg viewBox="0 0 52 64" aria-hidden="true"><rect x="8" y="4" width="36" height="56" rx="7" fill="#89111E"/><rect x="10" y="6" width="32" height="52" rx="6" fill="#fff"/><line x1="12" y1="32" x2="40" y2="32" stroke="#89111E" stroke-width="2"/>${[[19, 14], [33, 24], [26, 19]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3.2" fill="#18201c"/>`).join("")}${[[19, 40], [33, 40], [19, 50], [33, 50]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3.2" fill="#d7263d"/>`).join("")}</svg>`
  : `<svg viewBox="0 0 52 64" aria-hidden="true"><g transform="rotate(-12 26 60)"><rect x="6" y="6" width="34" height="50" rx="5" fill="#89111E"/></g><g transform="rotate(8 26 60)"><rect x="12" y="6" width="34" height="50" rx="5" fill="#fff" stroke="#e3e0d8" stroke-width="2"/><text x="29" y="40" text-anchor="middle" font-size="22" fill="#d7263d">♥</text></g></svg>`;
const heroArt = `<svg viewBox="0 0 320 240" aria-hidden="true"><ellipse cx="160" cy="214" rx="130" ry="16" fill="#000" opacity=".22"/>
${[[-24, "♠", "#18201c"], [-8, "♦", "#d7263d"], [8, "♣", "#18201c"], [24, "♥", "#d7263d"]].map(([r, s, c]) => `<g transform="rotate(${r} 150 210)"><rect x="112" y="40" width="80" height="116" rx="9" fill="#fff" stroke="#e6e3dc" stroke-width="2"/><text x="124" y="66" font-family="Rubik" font-weight="800" font-size="20" fill="${c}">A</text><text x="152" y="118" text-anchor="middle" font-size="40" fill="${c}">${s}</text></g>`).join("")}
<g transform="rotate(14 262 150)"><rect x="232" y="94" width="58" height="108" rx="10" fill="#f1efe9"/><rect x="232" y="94" width="58" height="104" rx="10" fill="#fff"/><line x1="238" y1="146" x2="284" y2="146" stroke="#89111E" stroke-width="3"/>
${[[248, 110], [274, 110], [261, 120], [248, 130], [274, 130]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="5" fill="#18201c"/>`).join("")}${[[248, 162], [274, 162], [248, 184], [274, 184], [261, 173]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="5" fill="#d7263d"/>`).join("")}</g></svg>`;
const nbJoueurs = (g) => g.min === g.max ? g.min : g.min + "–" + g.max;
function liste() { const q = F.q.toLowerCase(); return all().filter((g) => (F.kind === "Tous" || g.kind === F.kind) && (!F.n || (F.n >= g.min && (F.n <= g.max || (F.n >= 7 && g.max >= 7)))) && (!q || (g.name + " " + g.quick).toLowerCase().includes(q))); }
const cartes = () => { const l = liste(); return l.length ? l.map((g) => `<a class="game" href="#${g.id}">${icon(g.kind)}<span><b>${esc(g.name)}${aApprouver(g) ? '<span class="tag attente">À approuver</span>' : g.user ? '<span class="tag">Ajouté</span>' : ""}</b><small>${famille(g.kind)} · ${nbJoueurs(g)} joueurs · ${g.time}</small></span></a>`).join("") + `<a class="add" href="#ajouter">+ Ajouter un jeu</a>` : `<div class="empty">Aucun jeu ne correspond. <a href="#ajouter">Ajoutez-le !</a></div>`; };
/* ---------- Parties : un carnet de points par partie (gardé sur l'appareil) ---------- */
// Depuis le 14 décembre 2026 (cahier des charges : « séparer le jeu de la partie ») : chaque partie a son identifiant, et deux tables
// du même jeu ne partagent plus leur carnet. « donne.parties » = [{ id, jeu, p: [prénoms], r: [[points]], cree, maj, fin, ex, table, soiree, revancheDe }].
// fin : null tant que la partie est ouverte. Les anciens carnets « rj-<jeu> » sont repris une seule fois, sans être modifiés ni effacés.
// Les totaux sont de simples additions : aucun calcul par l'IA.
const MIREILLE = "img/mireille.webp";
const CLE_PARTIES = "donne.parties";
// Une sauvegarde ratée (mémoire pleine, navigation privée) se dit, au lieu de passer sous silence
const sauver = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { toast("Le pointage n’a pas pu être gardé sur cet appareil (mémoire pleine ou navigation privée)."); return false; } };
function lesParties() {
  let l = store.get(CLE_PARTIES, null);
  if (Array.isArray(l)) return l;
  l = [];
  try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (!/^rj-/.test(k)) continue;
    const d = store.get(k, null), jeu = k.slice(3); if (!d || !Array.isArray(d.p) || !d.p.length) continue;
    l.push({ id: "import-" + jeu, jeu, p: d.p.slice(0, 8), r: Array.isArray(d.r) ? d.r : [], ex: !!d.ex, cree: Date.now(), maj: Date.now(), fin: null }); } } catch (e) { /* rien */ }
  sauver(CLE_PARTIES, l);
  return l;
}
const partieParId = (id) => lesParties().find((x) => x.id === id) || null;
function majPartie(pt) { const l = lesParties(), i = l.findIndex((x) => x.id === pt.id); pt.maj = Date.now(); if (i < 0) l.unshift(pt); else l[i] = pt; return sauver(CLE_PARTIES, l); }
function nouvellePartie(g, p, plus) { const pt = { id: nouvelId("pt"), jeu: g.id, p: p || [], r: [], cree: Date.now(), maj: Date.now(), fin: null, ...(plus || {}) }; majPartie(pt); return pt; }
// La partie ouverte la plus récente de ce jeu : le carnet de la fiche du jeu
const partieOuverte = (g) => lesParties().filter((x) => x.jeu === g.id && !x.fin).sort((a, b) => b.maj - a.maj)[0] || null;
const totaux = (d) => d.p.map((_, j) => d.r.reduce((s, r) => s + (+r[j] || 0), 0));
const avecJeu = (d) => { const g = jeuParId(d.jeu); return g && g.score ? { g, d } : null; };
const parties = () => lesParties().filter((x) => x.p.length && !x.fin).map(avecJeu).filter(Boolean).sort((a, b) => b.d.maj - a.d.maj);
const terminees = () => lesParties().filter((x) => x.fin).map(avecJeu).filter(Boolean).sort((a, b) => b.d.fin - a.d.fin).slice(0, 30);
const meneurs = (g, d) => { const t = totaux(d); if (!d.r.length) return []; const b = g.score === "low" ? Math.min(...t) : Math.max(...t); return d.p.filter((_, j) => t[j] === b); };
const premiereVisite = () => !S.session && !lesParties().some((x) => x.p.length);
// L'exemple de la première visite : une vraie partie de Rami, déjà commencée, que la personne peut continuer ou terminer.
const EXEMPLE = { p: ["Alex", "Mélanie", "Gabriel"], r: [[40, 35, 25], [30, 40, 20]], ex: true };
const nomPartie = (g, d) => `Partie de ${esc(g.name)}${d.table ? ` · ${esc(d.table)}` : ""}${d.revancheDe ? " · revanche" : ""}`;
const lignePartie = ({ g, d }, choisi) => { const m = meneurs(g, d), n = d.r.length;
  return `<a class="ld${choisi ? " choisi" : ""}" href="#partie-${esc(d.id)}"${choisi ? ' aria-current="page"' : ""}><b>${nomPartie(g, d)}${d.ex ? ' <span class="tag">Exemple</span>' : ""}</b><small>${d.p.length} joueurs · ${n ? `${n} manche${n > 1 ? "s" : ""}` : "pas encore de manche"}${m.length ? ` · ${esc(m.join(" et "))} ${d.fin ? (m.length > 1 ? "gagnent" : "gagne") : "mène"}` : ""}</small></a>`; };
/* ---------- Partie, comme « Ronde » du Fanion (Francois, 16 décembre 2026) ----------
   L'en-tête « Mes parties » et ses boutons, ma bande avec mes invitations (Oui / Non tout de suite), puis trois colonnes :
   En préparation (soirées pas encore prêtes), En attente de la partie (soirées prêtes et parties en cours), Terminées. */
const MOIS_C = ["janv", "févr", "mars", "avr", "mai", "juin", "juil", "août", "sept", "oct", "nov", "déc"];
const tuileDate = (t, ton) => { const d = new Date(t); return `<span class="mr-date ${ton || ""}" aria-hidden="true"><span class="j">${d.getDate()}</span><span class="m">${MOIS_C[d.getMonth()]}</span></span>`; };
const COULEURS_AV = ["#89111E", "#C4511B", "#38010B", "#6b4c9a", "#2f6f5e", "#b0851c", "#3d5a80", "#8a3b5c"];
const couleurDe = (n) => { let h = 0; for (const c of String(n || "")) h = (h * 31 + c.charCodeAt(0)) >>> 0; return COULEURS_AV[h % COULEURS_AV.length]; };
const mrAvs = (noms) => noms.slice(0, 4).map((n) => `<i style="background:${couleurDe(n)}" title="${esc(n)}">${esc(initiales(n))}</i>`).join("") + (noms.length > 4 ? `<i style="background:#6b665e">+${noms.length - 4}</i>` : "");
const dansJours = (t) => { const a = new Date(); a.setHours(0, 0, 0, 0); const b = new Date(t); b.setHours(0, 0, 0, 0); const j = Math.round((b - a) / 864e5);
  return j <= 0 ? "Aujourd’hui" : j === 1 ? "Demain" : `Dans ${j} jours`; };
const jourHeure = (dt) => { const d = new Date(dt); return `${d.toLocaleDateString("fr-CA", { weekday: "long" })} · ${d.getHours()} h${d.getMinutes() ? " " + String(d.getMinutes()).padStart(2, "0") : ""}`; };
const mrTete = (titre, sous, boutons) => `<div class="mr-tete"><div><h1>${esc(titre)}</h1>${sous ? `<p>${sous}</p>` : ""}</div>${boutons ? `<div class="mr-tete-btns">${boutons}</div>` : ""}</div>`;
const mrCols = (cols) => `<nav class="mr-sauts">${cols.map((c) => `<button type="button" data-mr-saut="${c.k}">${esc(c.titre)} <b>${c.n}</b></button>`).join("")}</nav>
  <div class="mr-cols mr-cols-${cols.length}">${cols.map((c) => `<div class="mr-col" id="mr-${c.k}"><h3><span class="mr-point" style="background:${c.couleur}"></span>${esc(c.titre)} <span class="mr-pastille">${c.n}</span></h3>${c.html || `<p class="mr-note mr-col-vide">${c.vide}</p>`}</div>`).join("")}</div>`;
const soireePrete = (s) => !!(s.data.fixee && s.data.tables && s.data.tables.date === s.data.fixee);
const nomsOui = (s, d) => repsDe(s, d).oui.map(nomJoueur);
// Mes invitations : une ligne par date à venir de chaque soirée
function mesInvitations() {
  if (!S.lien) return [];
  const moi = S.lien.player_id;
  return S.soirees.filter(aVenir).flatMap((s) => { const r = s.data["rep_" + moi] || {};
    return datesDe(s).filter((d) => !passee(d)).map((d) => ({ s, d, rep: r[d] || "" })); })
    .sort((a, b) => (!!a.rep - !!b.rep) || a.d.localeCompare(b.d));
}
function bandeInvitations(inv) {
  const nom = (moiJoueur() || { data: {} }).data.nom || (S.session && S.session.nom) || "Moi", n = (k) => inv.filter((x) => k === "pe" ? x.rep === "pe" : x.rep === k).length;
  const carte = (x) => { const autres = nomsOui(x.s, x.d).filter((m) => m !== nom), quand = fmtDate(x.d, true), titre = esc(x.s.data.titre || "Soirée de jeux");
    if (!x.rep) return `<div class="mr-inv urgent"><a class="mr-inv-txt" href="#soiree-${x.s.id}"><span class="q">${x.s.data.limite ? "Réponds avant le " + esc(limiteCourte(x.s)) + " · " : "À répondre · "}${esc(quand)}</span><b>${titre}</b><small>${autres.length ? `${autres.length} ${autres.length > 1 ? "ont" : "a"} dit oui` : "Personne n’a encore répondu"}${x.s.data.lieu ? " · " + esc(x.s.data.lieu) : ""}</small></a>
      <span class="mr-act"><button class="btn sm mr-oui" type="button" data-act="mr-rep" data-id="${x.s.id}" data-date="${esc(x.d)}" data-r="oui">Oui</button><button class="btn sm ghost" type="button" data-act="mr-rep" data-id="${x.s.id}" data-date="${esc(x.d)}" data-r="non">Non</button></span></div>`;
    return `<a class="mr-inv" href="#soiree-${x.s.id}"><span class="mr-inv-txt"><span class="q">${esc(quand)}</span><b>${titre}</b><small>${x.rep === "oui" ? (autres.length ? "Avec " + esc(autres.slice(0, 3).join(", ")) + (autres.length > 3 ? "…" : "") : "Tu es le premier à venir") : x.rep === "pe" ? "Tu as dit peut-être" : "Tu ne viens pas"}</small></span><span class="mr-etiq ${x.rep === "oui" ? "oui" : "non"}">${x.rep === "oui" ? "J’y vais" : x.rep === "pe" ? "Peut-être" : "Je passe"}</span></a>`; };
  return `<section class="mr-moi"><div class="mr-moi-tete"><span class="mr-av" aria-hidden="true">${esc(initiales(nom))}</span><div><h2>${esc(nom)}</h2><small>Mes invitations aux soirées</small></div>
    <div class="mr-cpts"><span class="mr-cpt${n("") ? " chaud" : ""}"><b>${n("")}</b> à répondre</span><span class="mr-cpt"><b>${n("oui")}</b> j’y vais</span><span class="mr-cpt"><b>${n("non")}</b> je passe</span></div></div>
    ${inv.length ? `<div class="mr-moi-grille">${inv.slice(0, 6).map(carte).join("")}</div>` : `<p class="mr-vide">Aucune invitation à une soirée. Quand un organisateur t’invite, elle apparaît ici.</p>`}</section>`;
}
function carteSoiree(s, ton) {
  const d = prochaineDate(s) || datesDe(s)[0], noms = nomsOui(s, d), places = +s.data.places || 0, choix = !s.data.fixee && (s.data.dates || []).length > 1;
  const sansRep = S.joueurs.filter((j) => !(s.data["rep_" + j.id] || {})[d]).length, jeu = s.data.tables && jeuParId(s.data.tables.jeu);
  const pct = places ? Math.min(100, Math.round(noms.length / places * 100)) : Math.min(100, noms.length * 15);
  const fermee = s.data.limite && passee(s.data.limite + "T23:59");
  const bas = ton === "orange"
    ? `<span class="mr-compte">⏱ ${fermee ? "Réponses fermées" : s.data.limite ? "Réponses jusqu’au " + esc(limiteCourte(s)) : choix ? `${s.data.dates.length} dates proposées` : "Réponses ouvertes"}</span><span class="mr-fin">${sansRep ? `<span class="mr-note">${sansRep} sans réponse</span>` : ""}<span class="mr-poursuivre">Poursuivre ›</span></span>`
    : `<span class="mr-note">✓ Tables formées${jeu ? " · " + esc(jeu.name) : ""}</span><span class="mr-compte">${esc(dansJours(d))}</span>`;
  return `<a class="mr-carte" href="#soiree-${s.id}">${tuileDate(d, ton)}<span class="mr-corps"><b>${esc(s.data.titre || "Soirée de jeux")}</b><span class="mr-h">${esc(jourHeure(d))}${s.data.lieu ? " · " + esc(s.data.lieu) : ""}</span>
    <span class="mr-rang">${noms.length ? `<span class="mr-avs">${mrAvs(noms)}</span>` : ""}<span class="mr-jauge"><span style="width:${pct}%"></span></span><small>${places ? (noms.length >= places ? "Complet" : `${noms.length} / ${places}`) : `${noms.length} oui`}</small></span>
    <span class="mr-bas">${bas}</span></span></a>`;
}
const carteEnCours = ({ g, d }) => { const m = meneurs(g, d);
  return `<a class="mr-carte" href="#partie-${encodeURIComponent(d.id)}">${tuileDate(d.maj || Date.now(), "")}<span class="mr-corps"><b>${esc(g.name)}${d.table ? " · " + esc(d.table) : ""}</b><span class="mr-h">${d.p.length} joueurs · ${d.r.length} manche${d.r.length > 1 ? "s" : ""}</span>
    <span class="mr-rang"><span class="mr-avs">${mrAvs(d.p)}</span>${m.length && d.r.length ? `<small>${esc(m.join(" et "))} mène</small>` : ""}</span>
    <span class="mr-bas"><span class="mr-compte">● En cours</span><span class="mr-fin"><span class="mr-poursuivre">Reprendre ›</span></span></span></span></a>`; };
const carteTerminee = ({ g, d }) => { const m = meneurs(g, d);
  return `<a class="mr-carte" href="#partie-${encodeURIComponent(d.id)}">${tuileDate(d.fin, "gris")}<span class="mr-corps"><b>${esc(g.name)}${d.table ? " · " + esc(d.table) : ""}</b><span class="mr-h">${esc(new Date(d.fin).toLocaleDateString("fr-CA", { weekday: "long" }))} · ${d.p.length} joueurs</span>
    <span class="mr-bas">${m.length ? `<span class="mr-gagnant">🏆 <b>${esc(m.join(" et "))}</b> · ${totaux(d)[d.p.indexOf(m[0])]} points</span>` : '<span class="mr-note">Aucune manche</span>'}</span></span></a>`; };
function ecranParties() {
  const enCours = parties(), finies = terminees().slice(0, 6), orga = S.lien && estOrga();
  const avenir = S.lien ? S.soirees.filter(aVenir).sort((a, b) => prochaineDate(a).localeCompare(prochaineDate(b))) : [];
  const prep = avenir.filter((s) => !soireePrete(s)), pretes = avenir.filter(soireePrete);
  const inv = mesInvitations(), proch = avenir.find((s) => { const r = (s.data["rep_" + (S.lien || {}).player_id] || {}); return orga || datesDe(s).some((d) => r[d] === "oui"); });
  const sous = proch ? `Prochaine : ${esc(fmtDate(prochaineDate(proch)))}${proch.data.lieu ? ", " + esc(proch.data.lieu) : ""}. ${esc(dansJours(prochaineDate(proch)))}.` : "Aucune partie à venir pour l’instant.";
  const boutons = `${orga ? '<a class="btn go mr-creer" href="#nouvelle-soiree">＋ Proposer une soirée</a>' : ""}<a class="btn ${orga ? "ghost" : "go"} mr-creer" href="#jeux">＋ Nouvelle partie</a>`;
  app.innerHTML = `<div class="band"><div class="in large">${mrTete("Mes parties", sous, boutons)}
  ${S.lien ? bandeInvitations(inv) : ""}
  ${mrCols([
    { k: "prep", titre: "En préparation", couleur: "var(--bouton)", n: prep.length, html: prep.map((s) => carteSoiree(s, "orange")).join(""), vide: S.lien ? (orga ? "Aucune soirée en préparation. Touche « Proposer une soirée »." : "Aucune soirée en préparation.") : "Crée ton groupe pour proposer des soirées." },
    { k: "attente", titre: "En attente de la partie", couleur: "var(--felt)", n: pretes.length + enCours.length, html: pretes.map((s) => carteSoiree(s, "")).join("") + enCours.map(carteEnCours).join(""), vide: "Aucune partie prête pour l’instant. Touche « Nouvelle partie » : choisis un jeu, puis ajoute les joueurs." },
    { k: "finies", titre: "Terminées", couleur: "#9aa69e", n: finies.length, html: finies.map(carteTerminee).join(""), vide: "Aucune partie terminée." },
  ])}</div></div>`;
}
async function repondreSoiree(el) {
  const s = S.soirees.find((x) => x.id === el.dataset.id); if (!s) return;
  const k = "rep_" + S.lien.player_id, r = { ...(s.data[k] || {}) }; r[el.dataset.date] = el.dataset.r;
  el.disabled = true;
  try { const { error } = await S.sb.rpc("soiree_maj", { p_id: s.id, p_group: S.lien.group_id, p_patch: { [k]: r } }); if (error) throw error;
    s.data = { ...s.data, [k]: r }; toast(el.dataset.r === "oui" ? "Tu y vas. C’est noté." : "Tu passes ton tour. C’est noté."); route(true); majOnglets(); }
  catch (e) { el.disabled = false; toast(erreurTexte(e)); }
}

/* ---------- Pari, comme « Pari » du Fanion, adapté aux jeux (Francois, 16 décembre 2026) ----------
   Un pari : chaque joueur invité accepte (ou non) ; ceux qui acceptent mettent le montant ; le gagnant prend la cagnotte :
   chacun des autres lui doit le montant. Trois sortes : une partie, une soirée, la saison. Le gagnant est déclaré par
   l'organisateur (pour une partie finie sur son appareil, le carnet le propose). Les paris vivent dans les données du
   groupe (donnees_groupe.data.paris) ; « Réglé » se garde dans data.regles. La Donne ne touche jamais à l'argent :
   le paiement se fait entre amis (Interac, comptant). */
const SORTES_PARI = {
  partie: { nom: "Une partie", etiquette: "Partie", regle: "Chaque joueur met le montant. Le gagnant de la partie prend la cagnotte.", attente: "Se règle à la fin de la partie." },
  soiree: { nom: "Une soirée", etiquette: "Soirée", regle: "Chaque joueur met le montant. Le champion de la soirée (le plus de parties gagnées) prend la cagnotte.", attente: "Se règle à la fin de la soirée." },
  saison: { nom: "La saison", etiquette: "Saison", regle: "Chaque joueur met le montant. Le champion de l’année prend la cagnotte en décembre.", attente: "Se règle à la fin de la saison." },
};
const lesParis = () => (S.donnees && Array.isArray(S.donnees.paris) ? S.donnees.paris : []);
const argentFr = (n) => (+n || 0).toLocaleString("fr-CA", { minimumFractionDigits: (+n || 0) % 1 ? 2 : 0, maximumFractionDigits: 2 }) + " $";
const etatPari = (x, id) => x.acc && x.acc[id] === true ? "oui" : x.acc && x.acc[id] === false ? "non" : "attente";
const joueursPari = (x) => (x.joueurs || []).filter((id) => etatPari(x, id) === "oui");
const cagnotte = (x) => joueursPari(x).length * (+x.montant || 0);
const porteePari = (x) => `${(SORTES_PARI[x.sorte] || SORTES_PARI.partie).etiquette} · ${x.sorte === "saison" ? x.annee : (x.cible || {}).nom || ""}`;
// Écrire dans les données du groupe : on relit d'abord la dernière version, pour ne rien écraser
async function majDonnees(changer) {
  const r = await S.sb.from("donnees_groupe").select("data").eq("group_id", S.lien.group_id).maybeSingle(); if (r.error) throw r.error;
  const data = { ...((r.data && r.data.data) || {}) }; changer(data);
  const { error } = await S.sb.from("donnees_groupe").upsert({ group_id: S.lien.group_id, data, updated_at: new Date().toISOString() }); if (error) throw error;
  S.donnees = data;
}
const majPari = (id, f) => majDonnees((data) => { data.paris = (data.paris || []).map((x) => x.id === id ? f({ ...x }) : x); });
// Les comptes : chacun des autres joueurs d'un pari gagné doit le montant au gagnant ; par paire, ce qui reste à régler
function comptesParis() {
  const regles = (S.donnees && S.donnees.regles) || {}, paires = {};
  lesParis().filter((x) => x.gagnant).forEach((x) => joueursPari(x).filter((id) => id !== x.gagnant.id).forEach((de) => {
    if (regles[x.id + "|" + de]) return;
    const [a, b] = [de, x.gagnant.id].sort(), k = a + "|" + b, p = paires[k] || (paires[k] = { a, b, net: 0, cles: [] });
    p.net += de === a ? +x.montant || 0 : -(+x.montant || 0); p.cles.push(x.id + "|" + de); }));
  return Object.values(paires).filter((p) => p.net).map((p) => p.net > 0 ? { de: p.a, a: p.b, m: p.net, cles: p.cles } : { de: p.b, a: p.a, m: -p.net, cles: p.cles });
}
function formPari(f) {
  const cibles = f.sorte === "partie" ? lesParties().filter((d) => d.p.length && !d.ex).map((d) => { const g = jeuParId(d.jeu); return g ? { id: d.id, nom: `${g.name}${d.table ? " · " + d.table : ""} · ${new Date(d.maj || Date.now()).toLocaleDateString("fr-CA", { day: "numeric", month: "short" })}` } : null; }).filter(Boolean)
    : f.sorte === "soiree" ? S.soirees.filter((s) => !s.data.annulee).slice(0, 20).map((s) => ({ id: s.id, nom: `${s.data.titre || "Soirée de jeux"} · ${fmtDate(prochaineDate(s) || datesDe(s)[0] || "", true)}` })) : [];
  return `<form class="sec form edit" id="fpari"><h2>Créer un pari</h2>
    <div class="seg" role="group" aria-label="Sorte de pari">${Object.entries(SORTES_PARI).map(([k, so]) => `<button type="button" data-act="pari-sorte" data-k="${k}" aria-pressed="${f.sorte === k}">${so.nom}</button>`).join("")}</div>
    <p class="soft">${SORTES_PARI[f.sorte].regle}</p>
    ${f.sorte === "saison" ? "" : `<label for="pcible">${f.sorte === "partie" ? "Quelle partie ?" : "Quelle soirée ?"}</label>${cibles.length ? `<select id="pcible">${cibles.map((c) => `<option value="${esc(c.id)}" data-nom="${esc(c.nom)}">${esc(c.nom)}</option>`).join("")}</select>` : `<p class="soft">${f.sorte === "partie" ? "Aucune partie sur cet appareil. Commence une partie, puis reviens." : "Aucune soirée. Propose une soirée d’abord."}</p>`}`}
    <label for="pnom">Nom du pari</label><input id="pnom" maxlength="50" placeholder="${f.sorte === "saison" ? "Champion " + new Date().getFullYear() : "Ex. : Le gagnant paie la pizza"}">
    <label for="pmontant">Montant par joueur ($)</label><input id="pmontant" type="number" inputmode="decimal" min="1" max="500" step="1" value="5">
    <fieldset class="pari-joueurs"><legend>Les joueurs invités</legend>${S.joueurs.map((j) => `<label><input type="checkbox" name="pj" value="${esc(j.id)}" checked> ${esc(j.data.nom || "Sans nom")}</label>`).join("")}</fieldset>
    <p class="soft">Chacun reçoit l’invitation ici et accepte ou non. La Donne garde les comptes ; l’argent se donne entre vous.</p>
    <p class="soft" id="pmsg"></p>
    <div class="row"><button class="go">Envoyer l’invitation</button><button type="button" class="btn ghost" data-act="pari-annuler">Annuler</button></div></form>`;
}
const boutonsPari = (x) => `<span class="mr-act"><button class="btn sm mr-oui" type="button" data-act="pari-oui" data-id="${esc(x.id)}">J’accepte</button><button class="btn sm ghost" type="button" data-act="pari-non" data-id="${esc(x.id)}">Non merci</button></span>`;
function pagePari(x, orga) {
  const so = SORTES_PARI[x.sorte] || SORTES_PARI.partie, moi = S.lien.player_id;
  const pt = x.sorte === "partie" && x.cible && partieParId(x.cible.id), g = pt && jeuParId(pt.jeu), carnet = pt && pt.fin && g ? meneurs(g, pt) : [];
  const suggere = carnet.length === 1 ? S.joueurs.find((j) => sansAccents(j.data.nom) === sansAccents(carnet[0]) && joueursPari(x).includes(j.id)) : null;
  const etat = (id) => ({ oui: '<span class="pl-st ok">Accepté</span>', non: '<span class="pl-st none">Non merci</span>', attente: '<span class="pl-st wait">En attente</span>' }[etatPari(x, id)]);
  return `<div class="band"><div class="in large"><button class="retour lien-act" type="button" data-act="pari-fermer">← Pari</button>
  ${mrTete(x.nom, `${esc(porteePari(x))} · ${argentFr(x.montant)} chacun`, "")}
  <section class="sec"><p class="li-pot"><b>${argentFr(cagnotte(x))}</b> dans la cagnotte · ${joueursPari(x).length} joueur${joueursPari(x).length > 1 ? "s" : ""}</p>
    <p class="soft">${so.regle}</p>
    ${x.gagnant ? `<div class="msg">🏆 <b>${esc(x.gagnant.nom)}</b> gagne${x.gagnant.quand ? ", " + esc(new Date(x.gagnant.quand).toLocaleDateString("fr-CA", { day: "numeric", month: "long" })) : ""}. Chacun des autres lui doit ${argentFr(x.montant)} (dans « Bilan »).</div>` : `<p>${so.attente}</p>`}
    ${!x.gagnant && etatPari(x, moi) === "attente" && (x.joueurs || []).includes(moi) ? `<div class="row">${boutonsPari(x)}</div>` : ""}</section>
  <section class="sec"><h2>Joueur</h2><div class="pl-liste">${(x.joueurs || []).map((id) => `<div class="pl-carte"><div class="pl-id"><b class="pl-nom">${esc(nomJoueur(id))}${id === moi ? " (toi)" : ""}</b> ${etat(id)}</div></div>`).join("")}</div></section>
  ${orga ? `<section class="sec"><h2>Le gagnant</h2>${x.gagnant ? `<div class="row"><button class="btn ghost" data-act="pari-sans-gagnant" data-id="${esc(x.id)}">${confirmer === "pari-sans-gagnant" + x.id ? "Vraiment annuler ?" : "Annuler le gagnant"}</button></div>`
    : joueursPari(x).length < 2 ? `<p class="soft">Il faut au moins deux joueurs qui acceptent.</p>`
    : `${suggere ? `<p>Selon le carnet de points : <b>${esc(suggere.data.nom)}</b>.</p>` : ""}<div class="row"><select id="pgagnant" aria-label="Le gagnant">${joueursPari(x).map((id) => `<option value="${esc(id)}"${suggere && suggere.id === id ? " selected" : ""}>${esc(nomJoueur(id))}</option>`).join("")}</select><button class="btn go" data-act="pari-gagnant" data-id="${esc(x.id)}">Déclarer le gagnant</button></div>`}
    <p style="margin-top:12px"><button class="btn ghost danger" data-act="pari-effacer" data-id="${esc(x.id)}">${confirmer === "pari-effacer" + x.id ? "Vraiment effacer ?" : "Effacer le pari"}</button></p></section>` : ""}
  </div></div>`;
}
function ecranPari() {
  if (!S.pret) return attendre();
  if (!S.session) return ecranConnexion("Pari", "Un pari entre amis : chacun met le montant, le gagnant prend la cagnotte.");
  if (!S.lien) return ecranSansGroupe();
  const orga = estOrga(), moi = S.lien.player_id, tous = lesParis();
  if (S.pariSel) { const x = tous.find((y) => y.id === S.pariSel); if (x) { app.innerHTML = pagePari(x, orga); return; } S.pariSel = null; }
  const vus = orga ? tous : tous.filter((x) => (x.joueurs || []).includes(moi));
  const enCours = vus.filter((x) => !x.gagnant), finis = vus.filter((x) => x.gagnant).sort((a, b) => (b.gagnant.quand || 0) - (a.gagnant.quand || 0));
  const miens = enCours.filter((x) => (x.joueurs || []).includes(moi)).map((x) => ({ x, rep: etatPari(x, moi) })).sort((a, b) => (a.rep !== "attente") - (b.rep !== "attente"));
  const nom = (moiJoueur() || { data: {} }).data.nom || "Moi", enJeu = enCours.filter((x) => joueursPari(x).includes(moi)).reduce((t, x) => t + cagnotte(x), 0), gagnes = finis.filter((x) => x.gagnant.id === moi).length;
  const invCarte = ({ x, rep }) => { const autres = joueursPari(x).filter((id) => id !== moi);
    const txt = `<button type="button" class="mr-inv-txt" data-act="pari-ouvrir" data-id="${esc(x.id)}"><span class="q">${rep === "attente" ? "À répondre · " : ""}${esc(porteePari(x))} · ${argentFr(x.montant)} chacun</span><b>${esc(x.nom)}</b><small>${autres.length ? `${autres.length} ${autres.length > 1 ? "sont dedans" : "est dedans"}` : "Personne encore"} · cagnotte ${argentFr(cagnotte(x))}</small></button>`;
    return rep === "attente" ? `<div class="mr-inv urgent">${txt}${boutonsPari(x)}</div>` : `<div class="mr-inv">${txt}<span class="mr-etiq ${rep === "oui" ? "oui" : "non"}">${rep === "oui" ? "Je suis dedans" : "Non merci"}</span></div>`; };
  const carte = (x) => { const j = joueursPari(x), so = SORTES_PARI[x.sorte] || SORTES_PARI.partie, monEtat = etatPari(x, moi);
    return `<div class="mr-carte" role="button" tabindex="0" data-act="pari-ouvrir" data-id="${esc(x.id)}"><span class="mr-date ${x.gagnant ? "gris" : "orange"} mr-tuile-montant" aria-hidden="true"><span class="j">${esc(String(cagnotte(x)))}</span><span class="m">$ en jeu</span></span><span class="mr-corps"><span class="mr-h">${esc(porteePari(x))}</span><b>${esc(x.nom)}</b>
      <span class="mr-rang"><span class="mr-avs">${mrAvs(j.map(nomJoueur))}</span><small>${j.length} × ${argentFr(x.montant)}</small></span>
      <span class="mr-bas">${x.gagnant ? `<span class="mr-gagnant">🏆 <b>${esc(x.gagnant.nom)}</b>${x.gagnant.quand ? " · " + esc(new Date(x.gagnant.quand).toLocaleDateString("fr-CA", { day: "numeric", month: "short" })) : ""}</span>` : `<span class="mr-note">${so.attente}</span>`}
      <span class="mr-fin">${!x.gagnant && monEtat === "attente" && (x.joueurs || []).includes(moi) ? boutonsPari(x) : '<span class="mr-poursuivre">Voir le pari ›</span>'}</span></span></span></div>`; };
  const comptes = comptesParis();
  app.innerHTML = `<div class="band"><div class="in large">${mrTete("Pari", "Une partie, une soirée ou la saison : chacun met le montant, le gagnant prend la cagnotte." + (orga ? "" : " Seul l’organisateur crée un pari."),
      S.pariForm || !orga ? "" : '<button class="btn go mr-creer" type="button" data-act="pari-nouveau">＋ Créer un pari</button>')}
  ${S.pariForm ? formPari(S.pariForm) : `<section class="mr-moi"><div class="mr-moi-tete"><span class="mr-av" aria-hidden="true">${esc(initiales(nom))}</span><div><h2>${esc(nom)}</h2><small>Mes paris</small></div>
    <div class="mr-cpts"><span class="mr-cpt${miens.some((y) => y.rep === "attente") ? " chaud" : ""}"><b>${miens.filter((y) => y.rep === "attente").length}</b> à répondre</span><span class="mr-cpt"><b>${argentFr(enJeu)}</b> en jeu</span><span class="mr-cpt"><b>${gagnes}</b> gagné${gagnes > 1 ? "s" : ""}</span></div></div>
    ${miens.length ? `<div class="mr-moi-grille">${miens.slice(0, 6).map(invCarte).join("")}</div>` : `<p class="mr-vide">Aucun pari pour toi. Quand l’organisateur t’invite à un pari, il apparaît ici.</p>`}</section>
  ${mrCols([
    { k: "encours", titre: "En cours", couleur: "var(--bouton)", n: enCours.length, html: enCours.map(carte).join(""), vide: orga ? "Aucun pari en cours. Touche « Créer un pari »." : "Aucun pari en cours pour toi." },
    { k: "termines", titre: "Terminés", couleur: "#9aa69e", n: finis.length, html: finis.map(carte).join(""), vide: "Un pari passe ici quand son gagnant est déclaré." },
  ])}
  <h2 class="pl-sec">Bilan</h2><section class="sec">${comptes.length ? `<p class="soft">Ce qui reste à régler entre vous, tous paris additionnés. L’argent se donne entre amis (Interac, comptant) ; touche « Réglé » ensuite.</p>
    <div class="pl-liste">${comptes.map((c) => `<div class="pl-carte"><div class="pl-id"><b>${esc(nomJoueur(c.de))}</b> doit <b>${argentFr(c.m)}</b> à <b>${esc(nomJoueur(c.a))}</b></div>${orga || c.de === moi || c.a === moi ? `<div class="pl-act"><button class="btn sm go" data-act="pari-regle" data-cles="${esc(c.cles.join(","))}">Réglé</button></div>` : ""}</div>`).join("")}</div>` : `<p class="soft">Personne ne doit rien. Quand un pari a son gagnant, les comptes apparaissent ici.</p>`}</section>`}
  </div></div>`;
}
async function pariAction(act, el) {
  const id = el.dataset.id;
  try {
    if (act === "pari-nouveau") { S.pariForm = { sorte: "partie" }; route(true); return; }
    if (act === "pari-annuler") { S.pariForm = null; route(true); return; }
    if (act === "pari-sorte") { S.pariForm.sorte = el.dataset.k; route(true); return; }
    if (act === "pari-ouvrir") { S.pariSel = id; confirmer = null; route(true); window.scrollTo(0, 0); return; }
    if (act === "pari-fermer") { S.pariSel = null; confirmer = null; route(true); return; }
    if (act === "pari-oui" || act === "pari-non") { el.disabled = true; const oui = act === "pari-oui";
      await majPari(id, (x) => ({ ...x, acc: { ...(x.acc || {}), [S.lien.player_id]: oui } })); toast(oui ? "Tu es dans la cagnotte." : "Pas cette fois. C’est noté."); route(true); return; }
    if (act === "pari-gagnant") { const g = $("#pgagnant").value; el.disabled = true;
      await majPari(id, (x) => ({ ...x, gagnant: { id: g, nom: nomJoueur(g), quand: Date.now() } })); toast(`${nomJoueur(g)} gagne la cagnotte.`); route(true); return; }
    if (act === "pari-sans-gagnant") { if (confirmer !== act + id) { confirmer = act + id; ecranPari(); return; } confirmer = null;
      await majPari(id, (x) => { const y = { ...x }; delete y.gagnant; return y; }); route(true); return; }
    if (act === "pari-effacer") { if (confirmer !== act + id) { confirmer = act + id; ecranPari(); return; } confirmer = null;
      await majDonnees((data) => { data.paris = (data.paris || []).filter((x) => x.id !== id); }); S.pariSel = null; toast("Pari effacé."); route(true); return; }
    if (act === "pari-regle") { const cles = el.dataset.cles.split(","); el.disabled = true;
      await majDonnees((data) => { data.regles = { ...(data.regles || {}) }; cles.forEach((k) => { data.regles[k] = Date.now(); }); }); toast("Réglé."); route(true); return; }
  } catch (e) { el.disabled = false; toast(erreurTexte(e)); }
}
async function creerPari() {
  const f = S.pariForm, msg = $("#pmsg"), montant = Math.round(+$("#pmontant").value || 0), joueurs = [...document.querySelectorAll('[name="pj"]:checked')].map((c) => c.value);
  const sel = $("#pcible"), opt = sel && sel.selectedOptions[0];
  if (f.sorte !== "saison" && !opt) { msg.textContent = f.sorte === "partie" ? "Choisis la partie." : "Choisis la soirée."; return; }
  if (montant < 1 || montant > 500) { msg.textContent = "Le montant va de 1 à 500 $."; return; }
  if (joueurs.length < 2) { msg.textContent = "Invite au moins deux joueurs."; return; }
  const cible = opt ? { id: opt.value, nom: opt.dataset.nom } : null, annee = new Date().getFullYear();
  const nom = $("#pnom").value.trim() || (f.sorte === "saison" ? "Champion " + annee : f.sorte === "partie" ? "Pari sur " + cible.nom.split(" · ")[0] : "Champion de la soirée");
  const moi = S.lien.player_id, x = { id: nouvelId("pari"), sorte: f.sorte, nom, montant, joueurs, acc: joueurs.includes(moi) ? { [moi]: true } : {}, cible, annee, par: moi, cree: Date.now() };
  const b = $("#fpari button.go"); b.disabled = true;
  try { await majDonnees((data) => { data.paris = [...(data.paris || []), x].slice(-100); }); S.pariForm = null; S.pariSel = x.id; toast("Pari créé. Les joueurs l’acceptent dans Pari."); route(true); }
  catch (e) { b.disabled = false; msg.textContent = erreurTexte(e); }
}
function ecranPartie(d) {
  const g = jeuParId(d.jeu), t = totaux(d), m = meneurs(g, d), l = parties();
  app.innerHTML = `<div class="band ecran-partie"><div class="in">
  <a class="retour" href="#parties">← Partie</a>
  <h1>${nomPartie(g, d)}${d.ex ? ' <span class="tag">Exemple</span>' : ""}${d.fin ? ' <span class="tag">Terminée</span>' : ""}</h1>
  ${d.fin ? `<section class="carte-score fin" aria-label="Résultat"><div class="etiq">Partie terminée</div>
    <p class="gagnant">${m.length ? `${esc(m.join(" et "))} ${m.length > 1 ? "gagnent" : "gagne"}` : "Aucune manche jouée"}</p>
    <table class="totaux"><tbody>${d.p.map((p, j) => `<tr${m.includes(p) ? ' class="mene"' : ""}><th scope="row">${esc(p)}</th><td>${t[j]} point${Math.abs(t[j]) > 1 ? "s" : ""}</td></tr>`).join("")}</tbody></table>
    <div class="row" style="margin-top:14px"><button class="go" data-act="revanche">Revanche</button><button data-act="rouvrir">Rouvrir la partie</button></div>
    <p class="soft">La revanche garde les mêmes joueurs et repart à zéro. Cette partie reste dans l’historique.</p></section>`
  : d.p.length ? `<section class="carte-score" aria-label="Pointage"><div class="etiq">Manche ${d.r.length + 1}</div>
    <table class="totaux"><tbody>${d.p.map((p, j) => `<tr${m.includes(p) ? ' class="mene"' : ""}><th scope="row">${esc(p)}</th><td>${t[j]} point${Math.abs(t[j]) > 1 ? "s" : ""}</td></tr>`).join("")}
    ${d.r.length ? `<tr class="prec"><th scope="row">Manche précédente</th><td>${d.r[d.r.length - 1].join(" · ")}</td></tr>` : ""}</tbody></table>
    <p class="soft">${g.score === "low" ? "Le total le plus bas mène." : "Le total le plus haut mène."}${m.length ? ` En tête : ${esc(m.join(" et "))}.` : ""}</p></section>` : ""}
  <div id="padw">${d.fin ? "" : pad(g, d)}</div>
  ${d.p.length && !d.fin ? `<div class="barre-action"><button class="btn-manche" data-act="ajout-manche">Ajouter une manche</button></div>` : ""}
  <section class="sec hist-main">${historique(g, d)}</section>
  </div></div>`;
  $("#detail").innerHTML = historique(g, d);
  $("#listeParties").innerHTML = `<h2>Partie</h2>${l.map((x) => lignePartie(x, x.d.id === d.id)).join("")}<a class="btn ghost" href="#jeux">+ Nouvelle partie</a>`;
}
function historique(g, d) {
  return `<h2>Historique</h2><p>${d.r.length ? `${d.r.length} manche${d.r.length > 1 ? "s" : ""} jouée${d.r.length > 1 ? "s" : ""}` : "Aucune manche jouée pour l’instant."}</p>
  ${d.r.length ? `<ol class="manches">${d.r.map((r, i) => `<li><b>Manche ${i + 1}</b><span>${r.map((v, j) => `${esc(d.p[j] || "")} ${+v || 0}`).join(" · ")}</span></li>`).join("")}</ol>` : ""}
  ${d.revancheDe && partieParId(d.revancheDe) ? `<p><a href="#partie-${esc(d.revancheDe)}">Voir la partie d’avant</a></p>` : ""}
  <p><a href="#${g.id}">Consulter les règles du ${esc(g.name)}</a></p>`;
}
/* ---------- Banque de joueurs (comme Le Fanion, 2 décembre 2026) ----------
   Le groupe : ajouter par prénom et cellulaire (texto d'invitation), importer un fichier Excel, statut de chacun
   (« Confirmé » quand son compte est créé, « En attente » sinon), doublons signalés, retrait en lot.
   Les anciens joueurs (retirés) gardent leur nom et leur cellulaire dans les données du groupe (table donnees_groupe) :
   on peut les remettre ou les oublier. Plus bas, les prénoms des carnets de points gardés sur l'appareil. */
const sansAccents = (t) => String(t || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/\s+/g, " ").trim();
const chiffresTel = (v) => { let d = String(v == null ? "" : v).replace(/\D/g, ""); if (d.length === 11 && d[0] === "1") d = d.slice(1); return d; };
const anciens = () => (S.donnees && Array.isArray(S.donnees.anciens) ? S.donnees.anciens : []);
async function enregistrerAnciens(liste) {
  const data = { ...(S.donnees || {}), anciens: liste.slice(-64) };
  const { error } = await S.sb.from("donnees_groupe").upsert({ group_id: S.lien.group_id, data, updated_at: new Date().toISOString() });
  if (error) throw error;
  S.donnees = data;
}
const doublons = () => { const vus = {}, d = new Set(); S.joueurs.forEach((j) => { const k = sansAccents(j.data.nom); if (!k) return; if (vus[k]) { d.add(j.id); d.add(vus[k]); } else vus[k] = j.id; }); return d; };
/* ---------- Banque de jeux (comme la banque de terrains du Fanion, 2 décembre 2026) ----------
   Chaque jeu est une carte : photo, descriptif, chiffres et étiquettes. Un organisateur demande l'ajout d'un nouveau jeu
   (nom, site de l'éditeur, photos du livret) : la demande va dans la table jeux_proposes. L'équipe (admins) l'approuve
   en écrivant les règles, puis Mireille (fonction fiche-jeu, IA) prépare un descriptif et une photo avec leur source :
   rien ne s'affiche aux joueurs avant que l'équipe accepte la fiche. */
S.demandesJ = []; S.estAdmin = false;
async function chargerDemandes() {
  if (!S.session) { S.demandesJ = []; return; }
  try {
    let q = S.sb.from("jeux_proposes").select("id,groupe,statut,data,cree").order("cree", { ascending: true }).limit(200);
    if (!S.estAdmin) q = S.lien ? q.eq("groupe", S.lien.group_id) : null;
    const r = q ? await q : { data: [] };
    S.demandesJ = (r.data || []).map((x) => ({ ...x, data: x.data || {} }));
  } catch (e) { S.demandesJ = []; }
}
const demandeCourante = () => { const id = new URLSearchParams(location.hash.split("?")[1] || "").get("demande"); return id ? S.demandesJ.find((d) => d.id === id) : null; };
const photosDemande = (d) => (d.data.photos || []).length ? `<div class="dj-photos">${d.data.photos.map((p, i) => `<a href="${esc(p)}" target="_blank" rel="noopener"><img src="${esc(p)}" alt="Photo ${i + 1} du livret"></a>`).join("")}</div>` : "";
async function decider(d, statut, plus) {
  const data = { ...d.data, ...(plus || {}), decideLe: Date.now() };
  const { error } = await S.sb.from("jeux_proposes").update({ statut, data }).eq("id", d.id); if (error) throw error;
  d.statut = statut; d.data = data;
}
// Photos du livret réduites (1200 px, JPEG) pour tenir dans la demande : 3 au plus
async function reduirePhoto(f) {
  const url = URL.createObjectURL(f);
  try {
    const img = await new Promise((ok, ko) => { const i = new Image(); i.onload = () => ok(i); i.onerror = ko; i.src = url; });
    const k = Math.min(1, 1200 / Math.max(img.width, img.height)), c = document.createElement("canvas");
    c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL("image/jpeg", 0.7);
  } finally { URL.revokeObjectURL(url); }
}
async function preparerFiche(g) {
  try {
    const jeton = await HoldingAI.jeton(); if (!jeton) throw new Error("Connexion requise.");
    const r = await fetch(C.supabaseUrl + "/functions/v1/fiche-jeu", { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + jeton }, body: JSON.stringify({ nom: g.name, site: g.raw.site || "" }) });
    const f = await r.json().catch(() => ({})); if (!r.ok) throw new Error(f.erreur || "Erreur " + r.status);
    await enregistrerJeu({ ...g.raw, ficheProposee: { ...f, cree: Date.now() } });
    toast(`Mireille propose ${f.photo && f.descriptif ? "une photo et un descriptif" : f.photo ? "une photo" : "un descriptif"} pour « ${g.name} » : à accepter dans Banque › Jeux.`);
  } catch (e) { toast("Mireille n’a pas pu préparer la fiche : " + e.message); }
  if (location.hash.slice(1) === "jeux") ecranBanqueJeux();
}
function carteJeu(g) {
  const x = g.raw || {}, fp = x.ficheProposee, adm = S.estAdmin && g.user;
  const lien = x.site ? (/^https?:/i.test(x.site) ? x.site : "https://" + x.site) : "";
  const tags = [g.user ? "Partagé par un joueur" : "", g.tranche ? "Mireille tranche" : "", g.score ? "Carnet de points" : "", SCN[g.id] ? "En animation" : ""].filter(Boolean);
  return `<article class="jc">
    ${x.photo ? `<img class="jc-photo" src="${esc(x.photo)}" alt="${esc(g.name)}" loading="lazy" onerror="this.replaceWith(Object.assign(document.createElement('div'),{className:'jc-photo jc-vide'}))">` : `<div class="jc-photo jc-vide" aria-hidden="true">${icon(g.kind)}</div>`}
    <div class="jc-corps"><div class="jc-haut"><h3>${esc(g.name)}</h3><span class="soft">${esc(famille(g.kind))}</span></div>
    <p class="jc-desc">${esc(x.descriptif || g.quick || "")}</p>
    ${x.photo && x.photoSource && x.photoSource.page ? `<a class="jc-credit" href="${esc(x.photoSource.page)}" target="_blank" rel="noopener">Photo : ${esc(x.photoSource.credit || "source")}</a>` : ""}
    ${adm && fp ? `<div class="jc-fiche"><b>Fiche proposée par Mireille</b>${fp.descriptif ? `<p>${esc(fp.descriptif)}</p>` : ""}${fp.photo ? `<img src="${esc(fp.photo.url)}" alt="Photo proposée"><small>Photo : ${esc(fp.photo.credit || fp.photo.page || "")}</small>` : ""}${(fp.sources || []).length ? `<small>Sources : ${fp.sources.map((s) => `<a href="${esc(s)}" target="_blank" rel="noopener">${esc(new URL(s).hostname)}</a>`).join(", ")}</small>` : ""}${fp.notes ? `<small>${esc(fp.notes)}</small>` : ""}
      <div class="row"><button class="btn sm go" data-act="fiche-ok" data-id="${esc(x.id)}">Accepter</button><button class="btn sm ghost" data-act="fiche-non" data-id="${esc(x.id)}">Refuser</button></div></div>` : ""}
    <div class="jc-chiffres"><span><b>${nbJoueurs(g)}</b> joueurs</span><span><b>${g.time}</b></span></div>
    ${g.gear && g.gear !== "—" ? `<p class="jc-mat">${esc(g.gear)}</p>` : ""}
    <div class="jc-tags">${tags.map((t) => `<span class="tag">${t}</span>`).join("")}</div>
    <div class="jc-actions"><a class="btn sm go" href="#${g.id}">Voir le jeu</a>${lien ? `<a class="btn sm ghost" href="${esc(lien)}" target="_blank" rel="noopener">Site de l’éditeur</a>` : ""}${adm && !fp && !x.descriptif ? `<button class="btn sm ghost" data-act="fiche-prep" data-id="${esc(x.id)}">Mireille prépare la fiche</button>` : ""}</div></div>
  </article>`;
}
function ecranBanqueJeux() {
  const l = liste(), orga = S.session && S.lien && estOrga(), ouvert = S.demandeOuverte && orga;
  const etat = (d) => d.statut === "propose" ? '<span class="pl-st wait">En attente</span>' : d.statut === "approuve" ? '<span class="pl-st ok">✓ Ajouté</span>' : '<span class="pl-st none">Refusé</span>';
  const moiUid = S.session && S.session.uid;
  const recues = S.estAdmin ? S.demandesJ.filter((d) => d.statut === "propose") : [];
  const miennes = S.demandesJ.filter((d) => S.lien && d.groupe === S.lien.group_id && (d.statut === "propose" || Date.now() - (d.data.decideLe || 0) < 30 * 864e5));
  app.innerHTML = `<div class="band"><div class="in">
  <section class="sec banque-tete"><div><h1 style="margin:0 0 4px">Jeu</h1><p class="soft" style="margin:0">${all().length} jeux : les ${G.length} de La Donne et ceux que les joueurs ont partagés. Les règles sont ouvertes à tous.</p></div>
    ${orga ? `<button class="btn go" data-act="demande-jeu">Demander l’ajout d’un nouveau jeu</button>` : S.session ? (S.lien ? `<p class="soft">Seul un organisateur du groupe demande un nouveau jeu.</p>` : `<a class="btn go" href="#groupe">Demander un nouveau jeu : crée d’abord ton groupe</a>`) : `<button class="btn ghost" data-act="connecter">Demander un jeu : continuer</button>`}</section>
  ${ouvert ? `<form class="sec form edit" id="fdemande"><h2>Demander l’ajout d’un nouveau jeu</h2><p class="soft" style="margin-top:0">Le nom, le site de l’éditeur et des photos du livret de règles : l’équipe de La Donne écrit les règles et ajoute le jeu à la banque.</p>
    <label for="djn">Nom du jeu *</label><input id="djn" required maxlength="80" placeholder="Ex. : Skyjo">
    <label for="djs">Site de l’éditeur</label><input id="djs" type="text" inputmode="url" autocapitalize="off" maxlength="300" placeholder="Ex. : magilano.com/skyjo">
    <label for="djp">Photos du livret de règles (3 au plus)</label><input id="djp" type="file" accept="image/*" multiple>
    <div class="dj-photos" id="djApercus"></div><p class="soft" id="djmsg"></p>
    <div class="row"><button class="go">Envoyer la demande</button><button type="button" class="btn ghost" data-act="demande-annuler">Annuler</button></div></form>` : ""}
  ${recues.length ? `<section class="sec"><h2>Demande reçue (${recues.length})</h2><p class="soft" style="margin-top:0">Équipe de La Donne : écris les règles à partir des photos du livret, ou refuse la demande.</p>
    ${recues.map((d) => `<div class="dj-ligne"><div><b>${esc(d.data.nom)}</b><small>${d.data.site ? `<a href="${esc(/^https?:/i.test(d.data.site) ? d.data.site : "https://" + d.data.site)}" target="_blank" rel="noopener">${esc(d.data.site)}</a> · ` : ""}proposé par ${esc(d.data.proposePar || "un joueur")}${d.data.groupeNom ? " (" + esc(d.data.groupeNom) + ")" : ""}</small></div>${photosDemande(d)}
      <div class="row"><a class="btn sm go" href="#ajouter?demande=${esc(d.id)}">Écrire la fiche et approuver</a><button class="btn sm ghost" data-act="demande-refuser" data-id="${esc(d.id)}">${confirmer === "demande-refuser" + d.id ? "Vraiment refuser ?" : "Refuser"}</button></div></div>`).join("")}</section>` : ""}
  ${S.estAdmin && S.remote.some(aApprouver) ? `<section class="sec"><h2>Jeu à approuver (${S.remote.filter(aApprouver).length})</h2><p class="soft" style="margin-top:0">Jeux partagés par des joueurs : personne d’autre ne les voit avant ton approbation.</p>
    ${S.remote.filter(aApprouver).map((g) => `<div class="dj-ligne"><div><b>${esc(g.name)}</b><small>Partagé par ${esc(g.author || "un joueur")}</small></div><div class="row"><a class="btn sm ghost" href="#${g.id}">Lire la fiche</a><button class="btn sm go" data-act="jeu-approuver" data-id="${esc(g.raw.id)}">Approuver</button></div></div>`).join("")}</section>` : ""}
  ${miennes.length && !S.estAdmin ? `<section class="sec"><h2>Votre demande</h2>${miennes.map((d) => `<div class="dj-ligne"><div><b>${esc(d.data.nom)}</b><small>${etat(d)}</small></div>${d.statut === "propose" && d.data.proposeUid === moiUid ? `<button class="btn sm ghost" data-act="demande-effacer" data-id="${esc(d.id)}">${confirmer === "demande-effacer" + d.id ? "Effacer ?" : "Effacer"}</button>` : ""}</div>`).join("")}</section>` : ""}
  <div class="tools"><input id="q" type="search" placeholder="Chercher un jeu" value="${esc(F.q)}" aria-label="Chercher un jeu">
  ${["Tous", ...KINDS].map((k) => `<button class="chip${F.kind === k ? " on" : ""}" data-k="${k}">${famille(k)}</button>`).join("")}</div>
  <div class="jc-grille" id="grid">${l.map(carteJeu).join("") || '<p class="soft">Aucun jeu ne correspond.</p>'}</div>
  </div></div>`;
  $("#q").addEventListener("input", (e) => { F.q = e.target.value; $("#grid").innerHTML = liste().map(carteJeu).join("") || '<p class="soft">Aucun jeu ne correspond.</p>'; });
}
async function banqueJeuxAction(act, el) {
  const id = el.dataset.id, d = S.demandesJ.find((x) => x.id === id), g = S.remote.find((x) => x.raw.id === id);
  try {
    if (act === "demande-jeu") { S.demandeOuverte = true; ecranBanqueJeux(); $("#djn")?.focus(); return; }
    if (act === "demande-annuler") { S.demandeOuverte = false; S.photosDJ = []; ecranBanqueJeux(); return; }
    if (act === "demande-refuser" && d) { if (confirmer !== act + id) { confirmer = act + id; ecranBanqueJeux(); return; } confirmer = null; await decider(d, "refuse"); toast("Demande refusée."); ecranBanqueJeux(); return; }
    if (act === "demande-effacer" && d) { if (confirmer !== act + id) { confirmer = act + id; ecranBanqueJeux(); return; } confirmer = null;
      const { error } = await S.sb.from("jeux_proposes").delete().eq("id", id); if (error) throw error; S.demandesJ = S.demandesJ.filter((x) => x.id !== id); ecranBanqueJeux(); return; }
    if (act === "fiche-prep" && g) { el.disabled = true; el.textContent = "Mireille cherche…"; await preparerFiche(g); return; }
    if (act === "jeu-approuver" && g && S.estAdmin) { const { error } = await S.sb.from("jeux").update({ statut: "approuve" }).eq("id", id); if (error) throw error;
      g.statut = "approuve"; toast(`« ${g.name} » est maintenant visible par tous.`); route(true); return; }
    if (act === "fiche-ok" && g && g.raw.ficheProposee) { const fp = g.raw.ficheProposee, { ficheProposee, ...reste } = g.raw;
      await enregistrerJeu({ ...reste, descriptif: fp.descriptif || reste.descriptif || "", ...(fp.photo ? { photo: fp.photo.url, photoSource: { page: fp.photo.page, credit: fp.photo.credit } } : {}) }); toast("Fiche acceptée."); ecranBanqueJeux(); return; }
    if (act === "fiche-non" && g) { const { ficheProposee, ...reste } = g.raw; await enregistrerJeu(reste); ecranBanqueJeux(); return; }
  } catch (e) { toast(erreurTexte(e)); ecranBanqueJeux(); }
}
async function envoyerDemandeJeu() {
  const nom = $("#djn").value.trim(), site = $("#djs").value.trim(), msg = $("#djmsg");
  if (!nom) { msg.textContent = "Donne le nom du jeu."; return; }
  if (!site && !(S.photosDJ || []).length) { msg.textContent = "Ajoute le site de l’éditeur ou une photo du livret, pour que l’équipe trouve les règles."; return; }
  const b = $("#fdemande button.go"); b.disabled = true; b.textContent = "Envoi…";
  try {
    const moi = moiJoueur(), data = { nom, site, photos: S.photosDJ || [], proposePar: (moi && moi.data.nom) || "", groupeNom: S.groupe.data.nom || "", proposeUid: S.session.uid };
    const { error } = await S.sb.from("jeux_proposes").insert({ groupe: S.lien.group_id, data }); if (error) throw error;
    S.demandeOuverte = false; S.photosDJ = []; await chargerDemandes(); toast("Demande envoyée à l’équipe de La Donne."); ecranBanqueJeux();
  } catch (e) { b.disabled = false; b.textContent = "Réessayer"; msg.textContent = erreurTexte(e); }
}
function ecranJoueurs() {
  const locaux = [...new Set(parties().flatMap((x) => x.d.p))].sort((x, y) => x.localeCompare(y, "fr"));
  const carnets = `<section class="sec"><h2>Carnet de points</h2>${locaux.length ? `<div class="names">${locaux.map((p) => `<span style="padding-right:12px">${esc(p)}</span>`).join("")}</div>` : `<p class="soft">Aucun joueur pour l’instant. Commence une partie : les prénoms apparaîtront ici.</p>`}</section>`;
  if (S.session && !S.pret) return attendre();
  // Groupe sans groupe : on le crée ici (plus de « Créer mon groupe » qui ramène au même écran)
  if (location.hash.slice(1) === "groupe") { if (!S.session) return ecranConnexion("Votre groupe de jeu", "Ajoutez vos amis avec leur cellulaire : ils reçoivent un texto et arrivent directement dans le groupe."); if (!S.lien || !S.groupe) return ecranSansGroupe(); }
  if (!S.session || !S.lien || !S.groupe) {
    app.innerHTML = `<div class="band"><div class="in"><h1>Banque de joueurs</h1><p class="soft">Les joueurs de ton groupe et ceux de tes carnets de points.</p>
    <section class="sec"><h2>Ton groupe</h2><p>Ajoute tes amis par prénom et cellulaire : ils reçoivent l’invitation par texto et arrivent dans ton groupe.</p><p><a class="btn go" href="#groupe">${S.session ? "Créer mon groupe" : "Continuer"}</a></p></section>${carnets}</div></div>`;
    return;
  }
  const moi = S.lien.player_id, orga = estOrga(), proprio = estProprio(), d = doublons();
  const role = (j) => j.id === S.groupe.owner ? "Organisateur principal" : (S.groupe.organizers || []).includes(j.id) ? "Organisateur" : "";
  // Même présentation que la banque de joueurs du Fanion : « Ajouter un joueur à la banque », la liste numérotée du groupe
  // (rôle, compte créé ou en attente, cellulaire à droite), puis « Banque de joueurs : hors du groupe » (les anciens joueurs).
  const statut = (j) => j.acct ? '<span class="pl-st ok">✓ Compte créé</span>' : S.tels[j.id] ? '<span class="pl-st wait">En attente de confirmation</span>' : '<span class="pl-st none">Pas de numéro</span>';
  const roleTag = (j) => j.id === S.groupe.owner ? '<span class="pl-st own">Propriétaire</span>' : (S.groupe.organizers || []).includes(j.id) ? '<span class="pl-st org">Organisateur</span>' : "";
  const retirable = (j) => orga && j.id !== moi && j.id !== S.groupe.owner;
  const nouveau = S.nouveauJoueur && S.joueurs.find((j) => j.id === S.nouveauJoueur);
  const sel = S.sel, hors = anciens(), banque = S.joueurs.length + hors.length;
  const tel = (j) => S.tels[j.id] ? (j.id !== moi && !j.acct ? `<a class="btn sm ghost pl-tel" href="${esc(smsLien("+1" + S.tels[j.id], texteInvitationGroupe(j)))}" title="Envoyer le texto d’invitation">☎ ${esc(telAffiche(S.tels[j.id]))}</a>` : `<a class="btn sm ghost pl-tel" href="tel:+1${esc(S.tels[j.id])}">☎ ${esc(telAffiche(S.tels[j.id]))}</a>`) : "";
  const ligne = (j, n) => `<div class="pl-carte${d.has(j.id) ? " doublon" : ""}">${sel ? (retirable(j) ? `<input type="checkbox" class="sel-j" data-selj="${esc(j.id)}" ${sel.has(j.id) ? "checked" : ""} aria-label="Choisir ${esc(j.data.nom)}">` : '<span class="sel-lock" title="Ne peut pas être retiré">—</span>') : ""}
    <div class="pl-id"><span class="pl-n">${n + 1}.</span> <b class="pl-nom${!j.acct && j.id !== S.groupe.owner ? " sans-compte" : ""}">${esc(j.data.nom || "Sans nom")}${j.id === moi ? " (toi)" : ""}</b> ${roleTag(j)}${statut(j)}${d.has(j.id) ? '<span class="pl-st dup">Doublon ?</span>' : ""}</div>
    ${sel ? "" : `<div class="pl-act">${tel(j)}${proprio && j.id !== moi ? `<button class="btn sm ghost" data-act="orga" data-id="${esc(j.id)}" title="Peut ajouter des joueurs et gérer les soirées">${(S.groupe.organizers || []).includes(j.id) ? "Retirer orga" : "Orga"}</button>` : ""}${retirable(j) ? `<button class="btn sm ghost danger" data-act="retirer" data-id="${esc(j.id)}" aria-label="Retirer ${esc(j.data.nom)}">Retirer</button>` : ""}</div>`}</div>`;
  const imp = S.importJ;
  // Comme « Mes joueurs » du Fanion (Francois, 16 décembre 2026) : le titre et « Ajouter un joueur », la bande du groupe et ses
  // compteurs, « À relancer » (ceux qui n'ont pas encore créé leur compte), les joueurs numérotés, puis les anciens joueurs.
  const sansCompte = S.joueurs.filter((j) => !j.acct && j.id !== S.groupe.owner && S.tels[j.id]);
  const ouvert = orga && (S.ajoutJ || imp || S.joueurs.length < 2);
  const autres = S.cands.filter((c) => c.group_id !== S.lien.group_id);
  app.innerHTML = `<div class="band"><div class="in large">
  <div class="mj-tete"><div><h1>Joueur</h1><p class="soft">Seuls les joueurs du groupe reçoivent tes invitations. <span class="sans-compte">En rouge</span> : le joueur n’a pas encore créé son compte.</p></div>${orga ? `<button class="btn go mj-ajout" data-act="ajout-j" aria-expanded="${ouvert ? "true" : "false"}">+ Ajouter un joueur</button>` : ""}</div>
  ${bandeMoi(S.groupe.data.nom || "Mon groupe", "Mon groupe", [[`${S.joueurs.length} / 64`, `joueur${S.joueurs.length > 1 ? "s" : ""}`], [hors.length, `ancien${hors.length > 1 ? "s" : ""}`], [sansCompte.length, "sans compte", sansCompte.length > 0]])}
  ${nouveau ? `<div class="msg"><b>${esc(nouveau.data.nom)}</b> est ajouté. Envoie-lui l’invitation : il se connectera avec son numéro et arrivera dans le groupe.<div class="row" style="margin-top:10px"><a class="btn sm go" href="${esc(smsLien("+1" + S.tels[nouveau.id], texteInvitationGroupe(nouveau)))}">Envoyer le texto</a></div></div>` : ""}
  ${!orga ? `<p class="note">Seuls les organisateurs du groupe ajoutent des joueurs.</p>` : !ouvert ? "" : imp ? importHtml(imp) : `<form class="sec form edit pl-ajout" id="fjoueur"><h2>Ajouter un joueur</h2><p class="soft">Entre le nom et le cellulaire : un texto d’invitation est prêt à envoyer. Une fois son compte créé, le joueur est confirmé et arrive dans le groupe.</p>
    <input id="jn" required maxlength="40" autocomplete="off" autocapitalize="words" placeholder="Prénom et nom" aria-label="Prénom et nom">
    <div class="row pl-tel-ligne"><input id="jt" type="tel" required inputmode="tel" autocomplete="off" placeholder="Cellulaire" aria-label="Cellulaire"><button class="go">Ajouter</button></div>
    <p class="soft" id="jmsg" style="margin:8px 0 4px"></p>
    <div class="import-row"><label class="btn sm ghost" for="xlsFichier">Importer un fichier Excel</label><input id="xlsFichier" type="file" accept=".xlsx,.xls,.csv,.ods" hidden><span class="soft">Deux colonnes : le nom et le cellulaire.</span></div></form>`}
  ${d.size ? `<div class="msg">${d.size} joueurs semblent en double. Vérifie les noms marqués « Doublon ? » et retire celui de trop.</div>` : ""}
  ${orga && sansCompte.length ? `<h2 class="pl-sec">À relancer <small>${sansCompte.length}</small></h2><p class="soft">Invités, sans compte créé. « Relancer » prépare le texto d’invitation ; c’est toi qui l’envoies.</p>
    <div class="pl-liste">${sansCompte.map((j) => `<div class="pl-carte"><div class="pl-id"><b class="pl-nom">${esc(j.data.nom || "Sans nom")}</b> <span class="soft">Invité · ☎ ${esc(telAffiche(S.tels[j.id]))}</span></div><div class="pl-act"><a class="btn sm go" href="${esc(smsLien("+1" + S.tels[j.id], texteInvitationGroupe(j)))}">Relancer</a></div></div>`).join("")}</div>` : ""}
  <div class="row pl-head"><h2 class="pl-sec">Joueur <small>${S.joueurs.length} / 64</small></h2>${orga && S.joueurs.some(retirable) ? `<button class="btn sm ghost" data-act="sel-mode">${sel ? "Terminer" : "Sélectionner"}</button>` : ""}</div>
  ${sel ? `<div class="sel-bar"><button class="btn sm ghost" data-act="sel-tout">${sel.size && sel.size === S.joueurs.filter(retirable).length ? "Tout désélectionner" : "Tout sélectionner"}</button><span class="soft">${sel.size} sélectionné${sel.size > 1 ? "s" : ""}</span>${sel.size ? `<button class="btn sm danger" data-act="sel-retirer">${confirmer === "sel-retirer" ? `Vraiment retirer ${sel.size} ?` : `Retirer (${sel.size})`}</button>` : ""}</div>` : ""}
  <div class="pl-liste">${S.joueurs.map(ligne).join("")}</div>
  ${proprio ? `<h2 class="pl-sec">Ancien joueur <small>${hors.length}</small></h2>
    <p class="soft"><b>Banque : ${banque} / 64 joueurs.</b> ${hors.length ? "Ils ne font plus partie du groupe. Leur nom et leur cellulaire restent ici pour les remettre en un geste." : ""}</p>
    ${hors.length ? `<div class="pl-liste">${hors.map((x, i) => `<div class="pl-carte"><div class="pl-id"><b class="pl-nom">${esc(x.nom)}</b> <span class="pl-st none">Retiré le ${esc(new Date(x.le).toLocaleDateString("fr-CA", { day: "numeric", month: "long" }))}</span></div>
      <div class="pl-act">${x.tel ? `<span class="soft">☎ ${esc(telAffiche(x.tel))}</span>` : ""}<button class="btn sm go" data-act="remettre" data-id="${i}">Remettre</button><button class="btn sm ghost" data-act="oublier" data-id="${i}" aria-label="Enlever ${esc(x.nom)} de la banque">${confirmer === "oublier" + i ? "Enlever ?" : "✕"}</button></div></div>`).join("")}</div>` : `<p class="soft">Aucun ancien joueur.</p>`}` : ""}
  ${carnets}
  <form class="sec form edit" id="fmoi"><h2>Ton nom dans le groupe</h2><div class="row"><input id="mn" maxlength="30" value="${esc((moiJoueur() || { data: {} }).data.nom || "")}" aria-label="Ton prénom"><button>Enregistrer</button></div></form>
  ${autres.length ? `<section class="sec"><h2>Autre groupe</h2><div class="people">${autres.map((c) => `<div class="person"><span class="ini">${esc(initiales((c.groupe || {}).nom))}</span><span class="nm"><b>${esc((c.groupe || {}).nom || "Groupe")}</b></span><span class="act"><button class="btn sm go" data-act="relier" data-id="${esc(c.player_id)}">Ouvrir</button></span></div>`).join("")}</div></section>` : ""}
  <p><button class="btn ghost" data-act="nouveau-groupe">Créer un autre groupe</button> <button class="btn ghost" type="button" data-hai-inviter>Inviter quelqu'un</button></p>
  <p class="note">Connecté avec le ${esc(telAffiche(S.session.phone))}. Pour changer de compte, touche le rond en haut à droite.</p></div></div>`;
  S.nouveauJoueur = null;
}
function importHtml(imp) {
  const n = imp.items.filter((x) => x.on).length, place = 64 - S.joueurs.length;
  return `<section class="sec"><h2>Importer un contact</h2><p class="soft" style="margin-top:0">${imp.items.length} ligne${imp.items.length > 1 ? "s" : ""} lue${imp.items.length > 1 ? "s" : ""} dans « ${esc(imp.fichier)} ». Décoche ceux à ne pas ajouter.</p>
  <div class="imp-list">${imp.items.map((x, i) => `<label class="imp-row${x.dup || x.bad ? " warnrow" : ""}"><input type="checkbox" data-imp="${i}" ${x.on ? "checked" : ""} ${x.dup || x.bad ? "disabled" : ""}><span><b>${esc(x.nom)}</b><small>${x.tel ? esc(telAffiche(x.tel)) : "Pas de numéro"}${x.dup ? " · déjà dans le groupe" : x.bad ? " · numéro à vérifier (10 chiffres)" : ""}</small></span></label>`).join("")}</div>
  ${n > place ? `<div class="msg err">Le groupe peut compter 64 joueurs : il reste ${Math.max(0, place)} place${place > 1 ? "s" : ""}. Décoches-en ${n - Math.max(0, place)}.</div>` : ""}
  <p class="soft">Les invitations par texto s’envoient ensuite depuis la liste, avec le bouton « Texto » de chaque joueur.</p>
  <div class="row"><button class="btn go" data-act="imp-go" ${n && n <= place ? "" : "disabled"}>Importer (${n})</button><button class="btn ghost" data-act="imp-annuler">Annuler</button></div></section>`;
}
// Fichier Excel ou CSV → [{ nom, tel }] : on trouve les colonnes par leur titre (Nom, Prénom, Cellulaire…), sinon les deux premières
function lignesVersJoueurs(lignes) {
  lignes = lignes.filter((r) => r && r.some((c) => String(c ?? "").trim() !== ""));
  if (!lignes.length) return [];
  let t = -1, cNom = -1, cPre = -1, cFam = -1, cTel = -1;
  for (let i = 0; i < Math.min(5, lignes.length) && t < 0; i++) {
    const h = lignes[i].map(sansAccents);
    const ph = h.findIndex((x) => /cell|tel|phone|mobile|portable|numero/.test(x));
    const pr = h.findIndex((x) => /prenom|first/.test(x));
    const fa = h.findIndex((x, j) => j !== pr && /(^| )nom( |$)|famille|last|surname/.test(x));
    const nm = h.findIndex((x, j) => j !== pr && /nom|name|joueur/.test(x));
    if (ph >= 0 || nm >= 0 || pr >= 0) { t = i; cTel = ph; cPre = pr; cFam = pr >= 0 ? fa : -1; cNom = pr >= 0 ? -1 : nm; }
  }
  const data = t >= 0 ? lignes.slice(t + 1) : lignes;
  if (t < 0 || (cNom < 0 && cPre < 0)) { const r0 = data[0] || []; cTel = cTel >= 0 ? cTel : r0.findIndex((c) => chiffresTel(c).length >= 7); cNom = r0.findIndex((c, j) => j !== cTel && String(c ?? "").trim() && chiffresTel(c).length < 7); }
  return data.map((r) => ({ nom: (cPre >= 0 ? [r[cPre], cFam >= 0 ? r[cFam] : ""] : [r[cNom]]).map((x) => String(x ?? "").trim()).filter(Boolean).join(" ").replace(/\s+/g, " ").slice(0, 40), tel: cTel >= 0 ? chiffresTel(r[cTel]) : "" })).filter((x) => x.nom);
}
const chargerXLSX = () => window.XLSX ? Promise.resolve(window.XLSX) : new Promise((ok, ko) => { const s = document.createElement("script"); s.src = "https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js"; s.onload = () => ok(window.XLSX); s.onerror = () => ko(new Error("Lecture Excel indisponible (réseau).")); document.head.appendChild(s); });
async function lireFichierJoueurs(f) {
  let lignes;
  try {
    if (/\.csv$/i.test(f.name)) { const t = await f.text(); const l0 = t.split("\n")[0]; const sep = (l0.match(/;/g) || []).length > (l0.match(/,/g) || []).length ? ";" : ","; lignes = t.split(/\r?\n/).map((l) => l.split(sep).map((c) => c.replace(/^"|"$/g, ""))); }
    else { const X = await chargerXLSX(); const wb = X.read(await f.arrayBuffer(), { type: "array" }); lignes = X.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, raw: false, defval: "" }); }
  } catch (e) { toast("Fichier illisible : " + e.message); return; }
  const liste = lignesVersJoueurs(lignes);
  if (!liste.length) { toast("Aucun nom trouvé dans le fichier."); return; }
  const vus = new Set(S.joueurs.map((j) => sansAccents(j.data.nom))), tels = new Set(Object.values(S.tels));
  S.importJ = { fichier: f.name, items: liste.map((x) => { const dup = vus.has(sansAccents(x.nom)) || (x.tel && tels.has(x.tel)); vus.add(sansAccents(x.nom)); if (x.tel) tels.add(x.tel); const bad = x.tel.length !== 10; return { ...x, dup, bad, on: !dup && !bad }; }) };
  route(true);
}
async function insererJoueur(nom, tel) {
  const id = nouvelId("p"), g = S.lien.group_id;
  let r = await S.sb.from("joueurs").insert({ id, group_id: g, data: { nom, ajoute_par: S.lien.player_id, ajoute_le: Date.now() } }); if (r.error) throw r.error;
  r = await S.sb.from("telephones").insert({ player_id: id, group_id: g, phone: tel, e164: "+1" + tel });
  if (r.error) { await S.sb.from("joueurs").delete().eq("id", id); throw r.error; }
  return id;
}
async function retirerJoueur(id) {
  const j = S.joueurs.find((x) => x.id === id);
  // On garde son nom et son cellulaire dans les anciens joueurs, pour pouvoir le remettre
  if (j) await enregistrerAnciens([...anciens().filter((x) => !(S.tels[id] && x.tel === S.tels[id])), { nom: j.data.nom || "Sans nom", tel: S.tels[id] || "", le: Date.now() }]);
  let r = await S.sb.from("telephones").delete().eq("player_id", id); if (r.error) throw r.error;
  r = await S.sb.from("joueurs").delete().eq("id", id); if (r.error) throw r.error;
}
async function banqueAction(act, el) {
  const i = +el.dataset.id;
  try {
    if (act === "sel-mode") { S.sel = S.sel ? null : new Set(); confirmer = null; route(true); return; }
    if (act === "sel-tout") { const tous = S.joueurs.filter((j) => estOrga() && j.id !== S.lien.player_id && j.id !== S.groupe.owner).map((j) => j.id); S.sel = S.sel.size === tous.length ? new Set() : new Set(tous); route(true); return; }
    if (act === "sel-retirer") { if (confirmer !== "sel-retirer") { confirmer = "sel-retirer"; ecranJoueurs(); return; } confirmer = null;
      el.disabled = true; const ids = [...S.sel]; for (const id of ids) await retirerJoueur(id);
      S.sel = null; await chargerDonneesGroupe(); toast(`${ids.length} joueur${ids.length > 1 ? "s retirés" : " retiré"}.`); route(true); return; }
    if (act === "remettre") { const x = anciens()[i]; if (!x) return;
      if (!x.tel || x.tel.length !== 10) { toast("Il manque le cellulaire : ajoute ce joueur avec le formulaire."); return; }
      if (Object.values(S.tels).includes(x.tel)) { toast("Ce numéro est déjà dans le groupe."); return; }
      el.disabled = true; const id = await insererJoueur(x.nom, x.tel); await enregistrerAnciens(anciens().filter((_, k) => k !== i));
      await chargerDonneesGroupe(); S.nouveauJoueur = id; route(true); return; }
    if (act === "oublier") { if (confirmer !== "oublier" + i) { confirmer = "oublier" + i; ecranJoueurs(); return; } confirmer = null;
      await enregistrerAnciens(anciens().filter((_, k) => k !== i)); route(true); return; }
    if (act === "imp-annuler") { S.importJ = null; route(true); return; }
    if (act === "imp-go") { const items = S.importJ.items.filter((x) => x.on); let ok = 0, err = 0; el.disabled = true;
      for (const x of items) { el.textContent = `Ajout… ${ok + err + 1}/${items.length}`; try { await insererJoueur(x.nom, x.tel); ok++; } catch (e) { err++; } }
      S.importJ = null; await chargerDonneesGroupe(); toast(`${ok} joueur${ok > 1 ? "s ajoutés" : " ajouté"}${err ? ` · ${err} non ajouté${err > 1 ? "s" : ""}` : ""}.`); route(true); return; }
  } catch (e) { toast(erreurTexte(e)); route(true); }
}
/* ---------- Accueil d'un membre de groupe, comme celui du Fanion (Francois, 16 décembre 2026) ----------
   La bande à mon nom et ses compteurs ; à gauche la prochaine chose à faire (un seul bouton principal) et les nouvelles
   des N derniers jours ; à droite les réponses manquantes (organisateur), les soirées qui attendent ma réponse et les
   autres soirées. Au téléphone, une seule colonne. Les jeux sont dans « Jeux ». */
const joursNouvelles = () => Math.max(1, Math.min(90, Math.round(+store.get("donne.joursNouvelles", 7)) || 7));
const ilYA = (t) => { const j = Math.floor((Date.now() - t) / 864e5); return j <= 0 ? "aujourd’hui" : j === 1 ? "hier" : `il y a ${j} jours`; };
const dateSoiree = (s) => s.data.fixee || prochaineDate(s);
const limiteCourte = (s) => s.data.limite ? new Date(s.data.limite + "T12:00").toLocaleDateString("fr-CA", { day: "numeric", month: "long" }) : "";
// La bande à mon nom (même dessin que « mr-moi » du Fanion) : compteurs [nombre, texte, chaud]
const bandeMoi = (nom, sous, cpts) => `<section class="mr-moi"><div class="mr-moi-tete"><span class="mr-av" aria-hidden="true">${esc(initiales(nom))}</span><div><h2>${esc(nom)}</h2><small>${esc(sous)}</small></div>
  <div class="mr-cpts">${cpts.map(([n, t, chaud]) => `<span class="mr-cpt${chaud ? " chaud" : ""}"><b>${n}</b> ${esc(t)}</span>`).join("")}</div></div></section>`;
// Connecté, pas encore de groupe : la même page, vide, avec une seule chose à faire
function accueilSansGroupe() {
  const nom = (S.session && S.session.nom) || "Moi", enCours = parties();
  app.innerHTML = `<div class="band"><div class="in large">
  ${bandeMoi(nom, "Pas encore de groupe", [[0, "à répondre"], [0, "soirées à venir"], [enCours.length, "en cours"]])}
  <div class="acc-grille"><div class="acc-col acc-gauche"><section class="sec mp-action"><div class="mp-action-h"><small>Pour commencer</small></div><h2>Créer ton groupe de jeu</h2>
  <p class="soft">Ajoute tes amis avec leur cellulaire, puis propose une soirée : chacun répond en un geste.</p><div class="mp-action-btns"><a class="btn go" href="#groupe">Créer mon groupe</a><a class="btn ghost" href="#jeux">Choisir un jeu</a></div></section></div>
  <div class="acc-col acc-droite"><section class="sec acc-carte acc-sorties"><h2>Autre sortie</h2>${enCours.length ? `<div class="mp-liste">${enCours.map(({ g, d }) => `<a class="mp-partie" href="#partie-${encodeURIComponent(d.id)}"><span class="mp-quand">Partie en cours</span><b>${esc(g.name)}</b><small>${esc(d.p.join(", "))}</small><span class="mp-aller" aria-hidden="true">›</span></a>`).join("")}</div>` : `<p class="soft">Aucune soirée de prévue.</p>`}</section></div></div>
  </div></div>`;
}
function accueilConnecte() {
  const moi = S.lien.player_id, orga = estOrga(), enCours = parties();
  const avenir = S.soirees.filter(aVenir).sort((a, b) => dateSoiree(a).localeCompare(dateSoiree(b)));
  const aRepondre = avenir.filter(sansReponse);
  const nbDatesARepondre = aRepondre.reduce((t, s) => t + datesDe(s).filter((d) => !passee(d) && !(s.data["rep_" + moi] || {})[d]).length, 0);
  const jeOui = (s) => { const r = s.data["rep_" + moi] || {}; return datesDe(s).some((d) => !passee(d) && r[d] === "oui"); };
  const titre = (s) => s.data.titre || "Soirée de jeux";
  // La prochaine action : une seule chose à faire
  const carte = (petit, t, texte, bouton, href, etat, second) => `<section class="sec mp-action"><div class="mp-action-h"><small>${esc(petit)}</small>${etat ? `<span class="mp-etat">${esc(etat)}</span>` : ""}</div>
    <h2>${esc(t)}</h2>${texte ? `<p class="soft">${esc(texte)}</p>` : ""}${bouton || second ? `<div class="mp-action-btns">${bouton ? `<a class="btn go" href="${href}">${esc(bouton)}</a>` : ""}${second || ""}</div>` : ""}</section>`;
  const action = (() => {
    const p = enCours[0];
    if (p) return carte(`Partie en cours · ${p.g.name}`, "Reprendre la partie", p.d.p.join(", "), "Reprendre", `#partie-${encodeURIComponent(p.d.id)}`, "Partie en cours");
    const r = aRepondre[0];
    if (r) return carte(`Invitation · ${titre(r)}`, "Répondre à l’invitation", `${datesDe(r).filter((d) => !passee(d)).map((d) => fmtDate(d, true)).join(" · ")}${r.data.limite ? ` : réponds avant le ${limiteCourte(r)}` : ""}.`, "Répondre", `#soiree-${r.id}`, "En attente de ta réponse");
    const s = orga ? avenir[0] : null;
    if (s) { const d = dateSoiree(s), oui = repsDe(s, d).oui.length, tables = s.data.tables && (s.data.tables.tables || []).length;
      const [t, b] = !s.data.fixee ? ((s.data.dates || []).length > 1 ? ["Choisir la date", "Voir les réponses"] : ["Les réponses arrivent", "Voir les réponses"]) : tables ? ["Les tables sont formées", "Voir les tables"] : ["Former les tables", "Former les tables"];
      return carte(`${fmtDate(d, true)} · ${titre(s)}`, t, `${oui} oui${s.data.places ? " sur " + s.data.places + " places" : ""}.${s.data.lieu ? " " + s.data.lieu + "." : ""}`, b, `#soiree-${s.id}`, s.data.fixee ? "Date choisie" : "En préparation"); }
    const a = avenir.find(jeOui);
    if (a) return carte(`${fmtDate(dateSoiree(a), true)} · ${titre(a)}`, "Tu viens", a.data.lieu || "Ta table et les jeux sont dans la soirée.", "Voir ma soirée", `#soiree-${a.id}`, "");
    return carte("Aucune soirée à venir", orga ? "Préparer la prochaine soirée" : "Pas de soirée pour l’instant", orga ? "Dans Soirée, touche « Proposer une soirée » : des dates, un lieu, et ta gang répond." : "L’organisateur propose les soirées : tu les verras ici.", orga ? "Proposer une soirée" : "", "#nouvelle-soiree", "");
  })();
  // Nouvelles des N derniers jours
  const nJ = joursNouvelles(), depuis = Date.now() - nJ * 864e5;
  const neuf = [
    ...S.soirees.filter((s) => s.created_at).map((s) => ({ t: new Date(s.created_at).getTime(), quoi: s.data.annulee ? "Soirée annulée" : "Nouvelle soirée", nom: titre(s) + (dateSoiree(s) ? " · " + fmtDate(dateSoiree(s), true) : ""), href: `#soiree-${s.id}`, ic: "soirees" })),
    ...S.joueurs.filter((j) => j.id !== moi && j.data.ajoute_le).map((j) => ({ t: +j.data.ajoute_le, quoi: "Nouveau joueur", nom: j.data.nom || "Sans nom", href: "#groupe", ic: "groupe" })),
    ...terminees().map(({ g, d }) => { const m = meneurs(g, d); return { t: d.fin, quoi: "Partie terminée", nom: `${g.name}${m.length ? " · " + m.join(" et ") + (m.length > 1 ? " gagnent" : " gagne") : ""}`, href: `#partie-${encodeURIComponent(d.id)}`, ic: "parties" }; }),
    // Les nouveautés de l'app elle-même
    ...[["2026-12-14", "Nouveau", "Un carnet de points par partie : corriger une manche, revanche", "#parties", "parties"],
      ["2026-12-16", "Nouveau", "Les tables de la soirée, puis « Jouer » ouvre le carnet de ta table", "#soirees", "soirees"]]
      .map(([d, quoi, nom, href, ic]) => ({ t: new Date(d + "T08:00").getTime(), quoi, nom, href, ic })),
  ].filter((x) => x.t > depuis && x.t <= Date.now() + 864e5 && x.nom).sort((a, b) => b.t - a.t).slice(0, 20);
  const nouvelles = `<section class="sec acc-carte acc-nouvelles"><div class="mp-nouvelles-tete"><h2>Nouvelles des ${nJ} dernier${nJ > 1 ? "s" : ""} jour${nJ > 1 ? "s" : ""}</h2>
    <label class="mp-jours">Nombre de jours <input id="joursNouvelles" type="number" inputmode="numeric" min="1" max="90" value="${nJ}"></label></div>
    ${neuf.length ? `<div class="mp-neufs">${neuf.map((x) => `<a class="mp-neuf" href="${x.href}"><span class="mp-neuf-ic" aria-hidden="true">${ICO[x.ic] || ""}</span><span><small>${esc(x.quoi)}</small><b>${esc(x.nom)}</b><i class="mp-neuf-quand">${esc(ilYA(x.t))}</i></span></a>`).join("")}</div>` : `<p class="soft">Rien de neuf pendant cette période.</p>`}</section>`;
  // Réponses manquantes (organisateur) : ceux qui n'ont pas répondu pour la prochaine soirée, avec « Relancer » (texto préparé)
  const manquantes = (() => { const s = orga ? avenir[0] : null; if (!s) return "";
    const d = dateSoiree(s), sans = S.joueurs.filter((j) => j.id !== moi && !(s.data["rep_" + j.id] || {})[d]);
    return `<section class="sec acc-carte acc-manquantes"><h2>Réponse manquante</h2><p class="soft">${esc(fmtDate(d, true))} · ${esc(titre(s))}</p>
      ${sans.length ? `<ul class="acc-noms">${sans.map((j) => `<li><span class="acc-av" aria-hidden="true">${esc(initiales(j.data.nom))}</span><b>${esc(j.data.nom || "Sans nom")}</b>${S.tels[j.id] ? `<a class="lien-act" href="${esc(smsLien("+1" + S.tels[j.id], texteInvitationSoiree(s)))}">Relancer</a>` : "<small>Pas de cellulaire</small>"}</li>`).join("")}</ul>` : `<p class="soft">Tout le monde a répondu.</p>`}</section>`; })();
  const ligneSoiree = (s, urgent) => `<a class="mp-partie${urgent ? " mp-urgent" : ""}" href="#soiree-${s.id}"><span class="mp-quand">${urgent && s.data.limite ? "Réponds avant le " + esc(limiteCourte(s)) : esc(fmtDate(dateSoiree(s), true))}</span><b>${esc(titre(s))}</b><small>${urgent ? (s.data.fixee ? "Réponds Oui ou Non" : `${datesDe(s).filter((d) => !passee(d)).length} date${datesDe(s).filter((d) => !passee(d)).length > 1 ? "s" : ""} : réponds Oui, Peut-être ou Non`) : `${repsDe(s, dateSoiree(s)).oui.length} oui${s.data.lieu ? " · " + esc(s.data.lieu) : ""}${jeOui(s) ? " · tu viens" : ""}`}</small><span class="mp-aller" aria-hidden="true">›</span></a>`;
  const attente = aRepondre.length ? `<section class="sec acc-carte acc-repondre"><h2>Les soirées qui attendent ta réponse</h2><div class="mp-liste">${aRepondre.map((s) => ligneSoiree(s, true)).join("")}</div></section>` : "";
  const autresS = avenir.filter((s) => !aRepondre.includes(s));
  const sorties = `<section class="sec acc-carte acc-sorties"><h2>Autre sortie</h2>${autresS.length || enCours.length ? `<div class="mp-liste">${autresS.map((s) => ligneSoiree(s)).join("")}${enCours.map(({ g, d }) => `<a class="mp-partie" href="#partie-${encodeURIComponent(d.id)}"><span class="mp-quand">Partie en cours</span><b>${esc(g.name)}${d.table ? " · " + esc(d.table) : ""}</b><small>${esc(d.p.join(", "))} · ${d.r.length} manche${d.r.length > 1 ? "s" : ""}</small><span class="mp-aller" aria-hidden="true">›</span></a>`).join("")}</div>` : `<p class="soft">Aucune soirée de prévue.</p>`}</section>`;
  const nom = (moiJoueur() || { data: {} }).data.nom || (S.session && S.session.nom) || "Moi";
  app.innerHTML = `<div class="band"><div class="in large">
  ${bandeMoi(nom, S.groupe.data.nom || "Mon groupe", [[nbDatesARepondre, "à répondre", nbDatesARepondre > 0], [avenir.length, `soirée${avenir.length > 1 ? "s" : ""} à venir`], [enCours.length, "en cours"]])}
  <div class="acc-grille"><div class="acc-col acc-gauche">${action}${nouvelles}</div><div class="acc-col acc-droite">${manquantes}${attente}${sorties}</div></div>
  </div></div>`;
}
function accueil() {
  const banque = location.hash.slice(1) === "jeux";
  if (!banque && S.session && S.pret) return S.lien && S.groupe ? accueilConnecte() : accueilSansGroupe();   // « Banque › Jeux » : le catalogue seul
  const prochaine = S.soirees.filter(aVenir).sort((a, b) => prochaineDate(a).localeCompare(prochaineDate(b)))[0];
  const enCours = parties();
  // Première visite (sans compte, sans partie) : la promesse, Mireille et le bouton d'essai d'abord, puis les jeux (règles ouvertes à tous).
  const haut = banque ? `<div class="band haut-retour"><div class="in"><h1>Jeu</h1><p class="soft">Les 27 jeux de La Donne et ceux que les joueurs ont partagés. Les règles sont ouvertes à tous.</p></div></div>` : premiereVisite() ? `<section class="essai band"><div class="in essai-haut">
    <img class="essai-portrait" src="${MIREILLE}" alt="Mireille" width="260" height="260">
    <div class="essai-texte"><span class="essai-nom">Mireille</span><h1>Les règles en deux minutes, la soirée en prime.</h1>
      <p>Retrouve les règles de 27 jeux et garde le pointage de la partie au même endroit. Sans compte, sans rien installer.</p>
      <button class="btn-essai" data-act="essai">Essayer le pointage <span aria-hidden="true">→</span></button></div>
    <div class="carte-resultat"><img class="cr-icone" src="icons/icon.svg" alt="" width="40" height="40"><div><div class="etiq">Résultat (exemple)</div><div class="quoi">Partie de Rami prête</div><div class="meta"><span>3 joueurs · Manche 3</span><span>Règles et pointage au même endroit</span></div></div></div>
  </div></section>` : `<div class="band haut-retour"><div class="in"><h1>C’est à qui la donne&nbsp;?</h1>
    ${enCours.length ? `<div class="liste-cartes">${enCours.slice(0, 2).map((x) => lignePartie(x)).join("")}</div>` : ""}</div></div>`;
  app.innerHTML = `${haut}
  <div class="band"><div class="in">
  ${prochaine && !banque ? `<a class="item" href="#soiree-${prochaine.id}" style="margin-bottom:18px"><span class="when">Prochaine soirée</span><h3>${esc(prochaine.data.titre || "Soirée de jeux")}</h3><div class="meta">${esc(fmtDate(prochaineDate(prochaine)))}${prochaine.data.lieu ? " · " + esc(prochaine.data.lieu) : ""}</div></a>` : ""}
  <div class="tools"><input id="q" type="search" placeholder="Chercher un jeu" value="${esc(F.q)}" aria-label="Chercher un jeu">
  ${["Tous", ...KINDS].map((k) => `<button class="chip${F.kind === k ? " on" : ""}" data-k="${k}">${famille(k)}</button>`).join("")}</div>
  <div class="tools"><span class="soft">Joueurs :</span>${[0, 1, 2, 3, 4, 5, 6, 7].map((n) => `<button class="chip${F.n === n ? " on" : ""}" data-n="${n}">${n ? n + (n === 7 ? "+" : "") : "Peu importe"}</button>`).join("")}</div>
  <div class="grid" id="grid">${cartes()}</div></div></div>`;
  $("#q").addEventListener("input", (e) => { F.q = e.target.value; $("#grid").innerHTML = cartes(); });
}
const corps = (x) => (Array.isArray(x) ? x : [x]).map((p) => typeof p === "string" ? `<p>${p}</p>` : p.ol ? `<ol>${p.ol.map((i) => `<li>${i}</li>`).join("")}</ol>` : p.ul ? `<ul>${p.ul.map((i) => `<li>${i}</li>`).join("")}</ul>` : "").join("");
const slug = (t) => t.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
// Le carnet d'une partie (d), ou un carnet vide quand le jeu n'a pas encore de partie ouverte (d null). corrige : la manche en correction.
let corrige = null;
function pad(g, d) { if (!g.score) return ""; d = d || { p: [], r: [] }; const tot = totaux(d);
  const best = tot.length && d.r.length ? (g.score === "low" ? Math.min(...tot) : Math.max(...tot)) : null;
  const lead = best == null ? "" : d.p.filter((_, j) => tot[j] === best);
  const suggestion = !d.p.length && S.joueurs.length ? `<p class="soft" style="margin-top:8px"><button class="btn sm ghost" data-act="pad-groupe">Ajouter le groupe</button></p>` : "";
  const enCorr = corrige != null && d.r[corrige] ? corrige : null;
  const ligne = (r, i) => i === enCorr
    ? `<tr class="entry corr"><td>${i + 1}</td>${d.p.map((_, j) => `<td><input inputmode="numeric" type="number" data-c="${j}" value="${+r[j] || 0}" aria-label="Points de ${esc(d.p[j])}, manche ${i + 1}"></td>`).join("")}</tr>`
    : `<tr><td>${i + 1}${enCorr == null ? ` <button type="button" class="corriger" data-act="corriger" data-i="${i}" aria-label="Corriger la manche ${i + 1}">Corriger</button>` : ""}</td>${r.map((v) => `<td>${+v || 0}</td>`).join("")}</tr>`;
  return `<div class="sec pad" id="points"><h2>Carnet de points</h2><p class="soft">${g.score === "low" ? "Le total le plus bas mène." : "Le total le plus haut mène."}</p>
  ${!d.r.length ? `<div class="names">${d.p.map((p, j) => `<span>${esc(p)}<button data-rmp="${j}" aria-label="Retirer ${esc(p)}">×</button></span>`).join("")}</div>
  <form class="row" id="addp"><input id="pn" placeholder="Prénom du joueur" maxlength="16" autocomplete="off"><button>Ajouter</button></form>${suggestion}` : ""}
  ${d.p.length ? `<div class="scroll" style="margin-top:12px"><table><thead><tr><th>Manche</th>${d.p.map((p) => `<th>${esc(p)}</th>`).join("")}</tr></thead><tbody>
  ${d.r.map(ligne).join("")}
  ${enCorr == null ? `<tr class="entry"><td>${d.r.length + 1}</td>${d.p.map((_, j) => `<td><input inputmode="numeric" type="number" data-e="${j}" aria-label="Points de ${esc(d.p[j])}"></td>`).join("")}</tr>` : ""}</tbody>
  <tfoot><tr><td>Total</td>${tot.map((t) => `<td class="${t === best ? "lead" : ""}">${t}</td>`).join("")}</tr></tfoot></table></div>
  ${lead ? `<p class="leader">En tête : ${lead.map(esc).join(" et ")}</p>` : ""}
  ${enCorr != null ? `<div class="row" style="margin:12px 0 14px"><button class="go" data-act="corr-ok">Enregistrer la correction</button><button data-act="corr-del">${confirmClear ? "Vraiment supprimer ?" : "Supprimer cette manche"}</button><button data-act="corr-non">Annuler</button></div>`
  : `<div class="row" style="margin:12px 0 14px"><button class="go" id="addr">Ajouter la manche</button>${d.r.length ? `<button id="undo">Annuler la dernière</button><button data-act="terminer">${confirmClear ? "Vraiment terminer ?" : "Terminer la partie"}</button>` : ""}</div>`}` : '<p class="soft" style="margin-top:10px">Ajoutez au moins deux joueurs.</p>'}</div>`; }
// « Mireille, tranche ça » : les questions qui causent des disputes, avec la réponse préparée dans jeux.js (TRANCHE).
function tranche(g) { if (!g.tranche || g.user) return "";
  return `<section class="sec tranche" id="tranche" hidden><h2>Mireille tranche</h2><p class="soft">Touchez la question qui fait débat à la table.</p>
  ${g.tranche.map((t) => `<details class="qr"><summary>${esc(t.q)}</summary><div class="bulle"><span class="ini mireille" aria-hidden="true">M<img src="img/mireille.webp" alt="" loading="lazy" onerror="this.remove()"></span><div><b class="qui">Mireille</b><p>${esc(t.r)}</p>${t.variante ? `<p class="var">${esc(t.variante)}</p>` : ""}<p class="src">Source : ${esc(t.source)}</p></div></div></details>`).join("")}</section>`; }
function fiche(g) { const secs = g.s.map(([t]) => t);
  app.innerHTML = `<div class="felt band"><div class="in"><a class="back" href="#jeux">← Banque de jeux</a><h1 style="margin-top:6px">${esc(g.name)}</h1>
  <div class="facts"><div><span>Joueurs</span>${g.min === g.max ? g.min : g.min + " à " + g.max}</div><div><span>Durée</span>${g.time}</div><div><span>Matériel</span>${esc(g.gear)}</div></div>
  <p class="quick">${esc(g.quick)}</p>${g.tranche && !g.user ? `<button class="tranche-btn" data-act="tranche" aria-expanded="false" aria-controls="tranche">Mireille, tranche ça</button>` : ""}${g.user ? `<p class="by">Ajouté par ${esc(g.author || "un joueur")}</p>` : ""}<div id="coteJeu">${coteJeu(g)}</div></div></div>
  <nav class="nav scroll" aria-label="Sections">${SCN[g.id] ? `<a href="#${g.id}" data-go="animation">Animation</a>` : ""}${secs.map((t) => `<a href="#${g.id}" data-go="${slug(t)}">${esc(t)}</a>`).join("")}${g.score ? `<a href="#${g.id}" data-go="points">Points</a>` : ""}</nav>
  <div class="band"><div class="in">${aApprouver(g) ? `<div class="msg attente"><b>À approuver.</b> ${S.estAdmin ? "Vérifie ces règles avant de les montrer à tous les joueurs." : "Seul toi le vois pour l’instant : l’équipe de La Donne vérifie les règles avant de les montrer à tous les joueurs."}${S.estAdmin ? `<div class="row" style="margin-top:10px"><button class="btn sm go" data-act="jeu-approuver" data-id="${esc(g.raw.id)}">Approuver et montrer à tous</button></div>` : ""}</div>` : ""}${mine(g) ? `<div class="row" style="margin-bottom:14px"><a class="btnl" href="#modifier-${g.id}">Modifier</a><button id="delg">${editConfirm ? "Vraiment supprimer ?" : "Supprimer"}</button></div>` : ""}
  ${S.lien ? `<div class="row" style="margin-bottom:14px"><a class="btn go" href="#nouvelle-soiree?jeu=${encodeURIComponent(g.id)}">Organiser une soirée de ${esc(g.name)}</a></div>` : ""}
  ${tranche(g)}
  ${SCN[g.id] ? `<section class="sec anim" id="animation"><h2>En animation</h2><div class="stage" id="stg" role="img" aria-label="Démonstration animée"></div><p class="cap" id="cap" aria-live="polite"></p><div class="ctrl"><button id="prv">Précédent</button><button id="ply" class="go">Lecture</button><button id="nxt">Suivant</button><span id="cnt"></span></div></section>` : ""}
  ${g.s.map(([t, b]) => `<section class="sec" id="${slug(t)}"><h2>${esc(t)}</h2>${corps(b)}</section>`).join("")}
  ${g.tip ? `<div class="tip"><h2>Astuce</h2><p>${esc(g.tip)}</p></div>` : ""}
  <div id="padw">${pad(g, partieOuverte(g))}</div>
  <p class="note">Les règles varient d'une table à l'autre : entendez‑vous sur les variantes avant de brasser.</p></div></div>`; }
function formJeu(g) { const dm = !g && demandeCourante(); const r = g ? g.raw : dm ? { name: dm.data.nom, site: dm.data.site } : {}; editConfirm = false;
  if (!S.pret) return attendre();
  if (!S.session) { ecranConnexion("Ajouter un jeu", "Connectez-vous pour partager les règles d'un jeu avec tous les joueurs de La Donne."); return; }
  const f = (id, lab, v, ph, req, n) => `<label for="${id}">${lab}${req ? " *" : ""}</label><input id="${id}" value="${esc(v || "")}" placeholder="${ph}" maxlength="${n}"${req ? " required" : ""}>`;
  const a = (id, lab, v, ph) => `<label for="${id}">${lab}</label><textarea id="${id}" rows="5" placeholder="${ph}" maxlength="4000">${esc(v || "")}</textarea>`;
  app.innerHTML = `<div class="felt band"><div class="in"><a class="back" href="${g ? "#" + g.id : "#"}">← ${g ? "Retour au jeu" : "Banque de jeux"}</a><h1 style="margin-top:6px">${g ? "Modifier le jeu" : "Ajouter un jeu"}</h1><p class="quick">Partagez les règles d'un jeu que vous connaissez. Chaque retour à la ligne devient un paragraphe.</p></div></div>
  <div class="band"><div class="in">
  ${dm ? `<section class="sec"><h2>La demande</h2><p class="soft">Proposé par ${esc(dm.data.proposePar || "un joueur")}${dm.data.groupeNom ? " (" + esc(dm.data.groupeNom) + ")" : ""}. Écris les règles dans tes mots à partir du livret : ne recopie pas le texte de l’éditeur.</p>${photosDemande(dm)}</section>` : ""}
  <form class="sec form edit" id="gform">
  ${f("fn", "Nom du jeu", r.name, "Ex. : Skyjo", 1, 60)}
  ${f("fsite", "Site de l’éditeur (facultatif)", r.site, "Ex. : editeur.com/le-jeu", 0, 300)}
  <label for="fk">Type</label><select id="fk">${KINDS.map((k) => `<option value="${k}"${(r.kind || "Cartes") === k ? " selected" : ""}>${famille(k)}</option>`).join("")}</select>
  <div class="two"><div>${f("fmin", "Joueurs minimum", r.min || 2, "2", 0, 2)}</div><div>${f("fmax", "Joueurs maximum", r.max || 6, "6", 0, 2)}</div></div>
  ${f("ft", "Durée", r.time, "Ex. : 30 min", 0, 30)}${f("fg", "Matériel", r.gear, "Ex. : 1 jeu de 52 cartes", 0, 140)}
  ${f("fq", "Le jeu en une phrase", r.quick, "Le but du jeu, en une phrase", 1, 220)}
  ${a("fs", "Mise en place", r.setup, "Combien de cartes, comment on installe…")}${a("fp", "Déroulement *", r.play, "Ce qu'on fait à son tour…")}${a("fe", "Fin et points", r.end, "Quand ça s'arrête, qui gagne…")}
  ${f("fa", "Astuce", r.tip, "Un conseil pour bien jouer", 0, 300)}
  <label for="fsc">Carnet de points</label><select id="fsc"><option value=""${!r.score ? " selected" : ""}>Pas de carnet</option><option value="high"${r.score === "high" ? " selected" : ""}>Le plus haut total gagne</option><option value="low"${r.score === "low" ? " selected" : ""}>Le plus bas total gagne</option></select>
  ${f("fau", "Votre prénom (facultatif)", r.author != null ? r.author : (S.session.nom || ""), "Affiché sur la fiche", 0, 40)}
  <p class="soft" id="fmsg" style="margin-top:14px">${S.estAdmin ? "Le jeu sera visible par tous les joueurs de La Donne." : "L’équipe de La Donne vérifie les règles avant de les montrer à tous les joueurs. Vous seul pourrez le modifier; chaque modification est vérifiée de nouveau."}</p>
  <button class="go big2">${g ? "Enregistrer" : "Ajouter le jeu"}</button></form></div></div>`;
  $("#fn").focus(); }
async function soumettreJeu() { const v = (id) => document.getElementById(id).value; const old = courant();
  // On garde ce qui n'est pas dans le formulaire (descriptif, photo et fiche de Mireille de la banque de jeux)
  const dm = demandeCourante();
  const raw = { ...(old && old.user ? old.raw : {}), id: old && old.user ? old.raw.id : nouvelId("j"), site: v("fsite").trim(), ...(dm ? { demande: dm.id } : {}), name: v("fn").trim(), kind: v("fk"), min: clampN(v("fmin"), 2), max: clampN(v("fmax"), 6), time: v("ft").trim(), gear: v("fg").trim(), quick: v("fq").trim(), setup: v("fs"), play: v("fp"), end: v("fe"), tip: v("fa").trim(), score: v("fsc") || null, author: v("fau").trim() };
  if (!raw.name || !raw.quick || !raw.play.trim()) { $("#fmsg").textContent = "Il faut au moins un nom, une phrase de résumé et le déroulement."; return; }
  const btn = $("#gform button.go"); btn.disabled = true; btn.textContent = "Enregistrement…";
  try { await enregistrerJeu(raw);
    // Une demande de la banque de jeux devient un jeu : la demande est approuvée, puis Mireille prépare la fiche (équipe)
    if (dm) { await decider(dm, "approuve", { jeuId: raw.id }); const g = S.remote.find((x) => x.raw.id === raw.id); if (g && S.estAdmin) preparerFiche(g); }
    location.hash = "u-" + raw.id.replace(/[^A-Za-z0-9-]/g, ""); }
  catch (e) { btn.disabled = false; btn.textContent = "Réessayer"; $("#fmsg").textContent = erreurTexte(e); } }
const courant = () => { const h = location.hash.slice(1).split("?")[0];
  if (h.startsWith("partie-")) { const pt = partieParId(h.slice(7)); return jeuParId(pt ? pt.jeu : h.slice(7)); }
  return jeuParId(h.replace(/^modifier-/, "")); };
// La partie dont on parle : celle de l'écran « partie-<id> », sinon la partie ouverte du jeu de la fiche (null s'il n'y en a pas)
const ptCourante = () => { const h = location.hash.slice(1).split("?")[0]; if (h.startsWith("partie-")) return partieParId(h.slice(7));
  const g = courant(); return g ? partieOuverte(g) : null; };

/* ---------- Écrans : soirées ---------- */
function ecranSansGroupe() {
  const nom = (S.session && S.session.nom) || "";
  app.innerHTML = `<div class="felt band"><div class="in"><h1>Votre groupe de jeu</h1><p class="lede">Créez le groupe, ajoutez vos amis avec leur cellulaire, puis proposez des soirées. Chacun répond en un geste.</p></div></div>
  <div class="band"><div class="in">
  ${S.erreurGroupe ? `<div class="msg err">${esc(S.erreurGroupe)}</div>` : ""}
  ${S.inviteRatee ? `<div class="msg">Cette invitation ne correspond pas à votre cellulaire (${esc(telAffiche(S.session.phone))}). Demandez à votre ami de vérifier le numéro qu'il a inscrit.</div>` : ""}
  ${S.cands.length ? `<div class="sec"><h2>Groupe</h2><div class="people">${S.cands.map((c) => `<div class="person"><span class="ini">${esc(initiales((c.groupe || {}).nom))}</span><span class="nm"><b>${esc((c.groupe || {}).nom || "Groupe")}</b><small>Vous : ${esc((c.joueur || {}).nom || "")}</small></span><span class="act"><button class="btn sm go" data-act="relier" data-id="${esc(c.player_id)}">Ouvrir</button></span></div>`).join("")}</div></div>` : ""}
  <form class="sec form edit" id="fgroupe"><h2>Créer un groupe</h2>
  <label for="gnom">Nom du groupe *</label><input id="gnom" required maxlength="40" placeholder="Ex. : Les jeudis de cartes">
  <label for="gmoi">Votre prénom *</label><input id="gmoi" required maxlength="30" value="${esc(nom)}" placeholder="Comme vos amis vous appellent">
  <p class="soft" style="margin-top:14px">Un ami vous a déjà ajouté ? Il n'y a rien à créer : demandez-lui l'invitation par texto, ou vérifiez qu'il a inscrit ce numéro : <b>${esc(telAffiche(S.session.phone))}</b>.</p>
  <button class="go big2">Créer le groupe</button></form></div></div>`;
}
function ecranSoirees() {
  if (!S.pret) return attendre();
  if (!S.session) return ecranConnexion("Soirée de jeux", "Proposez une date, les amis répondent oui, non ou peut-être, et tout le monde sait qui vient et à quoi on joue.");
  if (!S.pret) return attendre();
  if (!S.lien) return ecranSansGroupe();
  const avenir = S.soirees.filter(aVenir).sort((a, b) => prochaineDate(a).localeCompare(prochaineDate(b)));
  const autres = S.soirees.filter((s) => !aVenir(s)).slice(0, 20);
  const carte = (s) => { const d = prochaineDate(s) || datesDe(s)[datesDe(s).length - 1] || ""; const choix = !s.data.fixee && (s.data.dates || []).length > 1;
    const r = d ? repsDe(s, d) : { oui: [], pe: [] };
    return `<a class="item" href="#soiree-${s.id}"><span class="when${aVenir(s) ? "" : " past"}">${s.data.annulee ? "Annulée" : choix ? (s.data.dates.length + " dates proposées") : esc(fmtDate(d, true))}</span><h3>${esc(s.data.titre || "Soirée de jeux")}</h3>
    <div class="meta">${s.data.lieu ? esc(s.data.lieu) + " · " : ""}${r.oui.length} oui${r.pe.length ? ", " + r.pe.length + " peut-être" : ""}${s.data.places ? " sur " + s.data.places + " places" : ""}${sansReponse(s) ? ' · <b style="color:var(--redT)">À vous de répondre</b>' : ""}</div></a>`; };
  app.innerHTML = `<div class="felt band"><div class="in"><h1>Soirée</h1><p class="lede">${esc(S.groupe.data.nom || "")} · ${S.joueurs.length} joueur${S.joueurs.length > 1 ? "s" : ""}</p></div></div>
  <div class="band"><div class="in">
  ${S.bienvenue ? `<div class="msg">Bienvenue dans le groupe ${esc(S.groupe.data.nom || "")} ! Répondez aux soirées proposées ci-dessous.</div>` : ""}
  <a class="btn go wide" href="#nouvelle-soiree" style="margin-bottom:18px">Proposer une soirée</a>
  ${avenir.length ? `<div class="list">${avenir.map(carte).join("")}</div>` : `<div class="sec center"><p>Aucune soirée prévue.</p><p class="soft">Proposez une ou plusieurs dates : le groupe répond, et vous choisissez la meilleure.</p></div>`}
  ${autres.length ? `<h2 style="margin:28px 0 12px">Passée ou annulée</h2><div class="list">${autres.map(carte).join("")}</div>` : ""}
  </div></div>`;
  S.bienvenue = false;
}
function formSoiree(s) {
  if (!S.pret) return attendre();
  if (!S.session) return ecranConnexion("Proposer une soirée", "Connectez-vous pour inviter vos amis.");
  if (!S.pret) return attendre();
  if (!S.lien) return ecranSansGroupe();
  const d = s ? s.data : {};
  const pre = new URLSearchParams(location.hash.split("?")[1] || "").get("jeu");
  const choisis = new Set(d.jeux || (pre ? [pre] : []));
  const dates = (d.dates && d.dates.length ? d.dates : [""]);
  const jeux = all().slice().sort((a, b) => a.name.localeCompare(b.name, "fr"));
  app.innerHTML = `<div class="felt band"><div class="in"><a class="back" href="${s ? "#soiree-" + s.id : "#soirees"}">← ${s ? "Retour à la soirée" : "Soirées"}</a><h1 style="margin-top:6px">${s ? "Modifier la soirée" : "Proposer une soirée"}</h1><p class="lede">Proposez une seule date, ou plusieurs pour trouver celle qui convient au plus grand nombre.</p></div></div>
  <div class="band"><div class="in"><form class="sec form edit" id="fsoiree">
  <label for="st">Titre</label><input id="st" maxlength="60" value="${esc(d.titre || "")}" placeholder="Soirée de jeux">
  <label>Date et heure *</label><div id="dates">${dates.map((x, i) => `<div class="row" style="margin-bottom:8px"><input type="datetime-local" class="sd" value="${esc(x)}" aria-label="Date ${i + 1}"${i === 0 ? " required" : ""}>${i ? `<button type="button" data-act="retirer-date" aria-label="Retirer cette date">×</button>` : ""}</div>`).join("")}</div>
  ${dates.length < 5 ? `<button type="button" class="btn sm ghost" data-act="ajout-date">+ Proposer une autre date</button>` : ""}
  <label for="sl">Où</label><input id="sl" maxlength="80" value="${esc(d.lieu || "")}" placeholder="Ex. : chez Julie, 123 rue des Érables">
  <label for="slim">Répondre avant le (facultatif)</label><input id="slim" type="date" value="${esc(d.limite || "")}">
  <label for="sp">Nombre de places (facultatif)</label><input id="sp" type="number" inputmode="numeric" min="2" max="40" value="${esc(d.places || "")}" placeholder="Ex. : 6">
  <label>À quoi on joue (facultatif)</label><div class="check">${jeux.map((g) => `<label><input type="checkbox" name="sj" value="${esc(g.id)}"${choisis.has(g.id) ? " checked" : ""}>${esc(g.name)}</label>`).join("")}</div>
  <label for="sn">Note pour le groupe</label><textarea id="sn" rows="3" maxlength="500" placeholder="Apportez vos grignotines !">${esc(d.note || "")}</textarea>
  <p class="soft" id="smsg" style="margin-top:14px"></p>
  <button class="go big2">${s ? "Enregistrer" : "Proposer au groupe"}</button></form></div></div>`;
}
async function soumettreSoiree(s) {
  const dates = [...new Set([...document.querySelectorAll(".sd")].map((i) => i.value).filter(Boolean))].sort();
  if (!dates.length) { $("#smsg").textContent = "Choisissez au moins une date."; return; }
  const patch = { titre: $("#st").value.trim(), lieu: $("#sl").value.trim(), places: clampN($("#sp").value, 0) || null,
    jeux: [...document.querySelectorAll('[name="sj"]:checked')].map((c) => c.value).slice(0, 12), note: $("#sn").value.trim(), dates, limite: $("#slim").value || null };
  if (!s) Object.assign(patch, { par: S.lien.player_id, cree: new Date().toISOString(), fixee: dates.length === 1 ? dates[0] : null, annulee: false, ["rep_" + S.lien.player_id]: Object.fromEntries(dates.map((x) => [x, "oui"])) });
  else if (s.data.fixee && !dates.includes(s.data.fixee)) patch.fixee = dates.length === 1 ? dates[0] : null;
  else if (dates.length === 1) patch.fixee = dates[0];
  const id = s ? s.id : nouvelId("s");
  const btn = $("#fsoiree button.go"); btn.disabled = true; btn.textContent = "Enregistrement…";
  try {
    const { error } = await S.sb.rpc("soiree_maj", { p_id: id, p_group: S.lien.group_id, p_patch: patch }); if (error) throw error;
    await chargerDonneesGroupe();
    location.hash = "soiree-" + id + (s ? "" : "?nouvelle=1");
  } catch (e) { btn.disabled = false; btn.textContent = "Réessayer"; $("#smsg").textContent = erreurTexte(e); }
}
function texteInvitationSoiree(s) {
  const d = datesDe(s); const quand = d.length === 1 ? fmtDate(d[0]) : d.length + " dates possibles";
  return `${s.data.titre || "Soirée de jeux"} : ${quand}${s.data.lieu ? ", " + s.data.lieu : ""}. Tu viens ? Réponds ici : ${ADRESSE}#soiree-${s.id}`;
}
function ecranSoiree(id) {
  if (!S.pret) return attendre();
  if (!S.session) return ecranConnexion("Une soirée de jeux", "Connectez-vous avec votre cellulaire pour répondre à l'invitation.");
  if (!S.pret) return attendre();
  if (!S.lien) return ecranSansGroupe();
  const s = S.soirees.find((x) => x.id === id);
  if (!s) { app.innerHTML = `<div class="band"><div class="in"><div class="sec center"><p>Cette soirée n'existe plus ou appartient à un autre groupe.</p><a class="btn go" href="#soirees">Voir la liste</a></div></div></div>`; return; }
  const d = s.data, moi = S.lien.player_id, mesRep = d["rep_" + moi] || {};
  const peutGerer = estOrga() || d.par === moi;
  const dates = datesDe(s);
  const nouvelle = /nouvelle=1/.test(location.hash);
  // Comme Le Fanion : après la date limite, les réponses sont fermées (l'organisateur peut la changer dans « Modifier »)
  const fermee = !!d.limite && passee(d.limite + "T23:59");
  const limiteTexte = d.limite ? new Date(d.limite + "T12:00").toLocaleDateString("fr-CA", { weekday: "long", day: "numeric", month: "long" }) : "";
  const blocDate = (x) => { const r = repsDe(s, x), ok = d.fixee === x, finie = passee(x) || fermee;
    const plein = d.places && r.oui.length >= d.places;
    return `<div class="dateopt${ok && dates.length > 1 ? " fixed" : ""}"><h3>${esc(fmtDate(x))}${ok && (d.dates || []).length > 1 ? " ✓" : ""}</h3>
    <div class="meta soft"><span class="places${plein ? " full" : ""}">${r.oui.length} oui</span>${r.pe.length ? ` · ${r.pe.length} peut-être` : ""}${r.non.length ? ` · ${r.non.length} non` : ""}${d.places ? ` · ${plein ? "complet" : (d.places - r.oui.length) + " place" + (d.places - r.oui.length > 1 ? "s" : "") + " libre" + (d.places - r.oui.length > 1 ? "s" : "")}` : ""}</div>
    ${!finie && !d.annulee ? `<div class="answer" role="group" aria-label="Votre réponse pour ${esc(fmtDate(x))}">${[["oui", "Oui"], ["pe", "Peut-être"], ["non", "Non"]].map(([k, t]) => `<button type="button" data-act="repondre" data-date="${esc(x)}" data-r="${k}" class="${mesRep[x] === k ? "on" : ""}" aria-pressed="${mesRep[x] === k}">${t}</button>`).join("")}</div>` : ""}
    <div class="pills">${r.oui.map((p) => `<span class="pill oui">${esc(nomJoueur(p))}</span>`).join("")}${r.pe.map((p) => `<span class="pill pe">${esc(nomJoueur(p))} ?</span>`).join("")}${r.non.map((p) => `<span class="pill non">${esc(nomJoueur(p))}</span>`).join("")}</div>
    ${peutGerer && !ok && (d.dates || []).length > 1 && !finie && !d.annulee ? `<button class="btn sm ghost" data-act="fixer" data-date="${esc(x)}" style="margin-top:10px">Choisir cette date</button>` : ""}</div>`; };
  const jeux = (d.jeux || []).map(jeuParId).filter(Boolean);
  const dRef = prochaineDate(s) || dates[0];
  const nbOui = dRef ? repsDe(s, dRef).oui.length : 0;
  const possibles = nbOui >= 2 ? all().filter((g) => nbOui >= g.min && nbOui <= g.max && !(d.jeux || []).includes(g.id)).slice(0, 8) : [];
  const repondus = new Set(S.joueurs.filter((j) => Object.keys(d["rep_" + j.id] || {}).length).map((j) => j.id));
  const aRelancer = S.joueurs.filter((j) => j.id !== moi && !repondus.has(j.id));
  app.innerHTML = `<div class="felt band"><div class="in"><a class="back" href="#soirees">← Soirée</a><h1 style="margin-top:6px">${esc(d.titre || "Soirée de jeux")}</h1>
  <div class="facts">${dates.length === 1 ? `<div><span>Quand</span>${esc(fmtDate(dates[0]))}</div>` : `<div><span>Quand</span>${dates.length} dates proposées</div>`}${d.lieu ? `<div><span>Où</span>${esc(d.lieu)}</div>` : ""}<div><span>Proposée par</span>${esc(nomJoueur(d.par))}</div>${d.limite ? `<div><span>Réponse</span>${fermee ? "fermées" : "avant le " + esc(limiteTexte)}</div>` : ""}</div>
  ${d.note ? `<p class="quick">${esc(d.note)}</p>` : ""}</div></div>
  <div class="band"><div class="in">
  ${d.annulee ? `<div class="msg err">Cette soirée est annulée.</div>` : ""}
  ${nouvelle ? `<div class="msg">La soirée est proposée. Le groupe la voit dans l'app; envoyez aussi un texto pour qu'ils la voient tout de suite.<div class="row" style="margin-top:10px"><button class="btn sm go" data-act="partager">Envoyer au groupe</button></div></div>` : ""}
  <section class="sec">${dates.length > 1 && !d.fixee ? `<h2>Quelle date vous convient ?</h2><p class="soft">Répondez pour chaque date.</p>` : `<h2>Vous venez ?</h2>`}${dates.map(blocDate).join("")}</section>
  ${tablesHtml(s, dRef, peutGerer)}
  ${jeux.length ? `<section class="sec"><h2>Au programme</h2><div class="games-mini">${jeux.map((g) => `<a href="#${g.id}">${esc(g.name)} · ${nbJoueurs(g)} j.</a>`).join("")}</div><p class="soft" style="margin-top:10px">Touchez un jeu pour revoir les règles avant la soirée.</p></section>` : ""}
  ${possibles.length ? `<section class="sec"><h2>Aussi possible à ${nbOui}</h2><div class="games-mini">${possibles.map((g) => `<a href="#${g.id}">${esc(g.name)}</a>`).join("")}</div></section>` : ""}
  ${!d.annulee && aVenir(s) ? `<section class="sec"><h2>Inviter</h2>
    ${aRelancer.length ? `<p class="soft">${aRelancer.length} joueur${aRelancer.length > 1 ? "s n'ont" : " n'a"} pas encore répondu.</p><div class="people">${aRelancer.map((j) => `<div class="person"><span class="ini">${esc(initiales(j.data.nom))}</span><span class="nm"><b>${esc(j.data.nom || "")}</b></span><span class="act">${S.tels[j.id] ? `<a class="btn sm ghost" href="${esc(smsLien("+1" + S.tels[j.id], texteInvitationSoiree(s)))}">Texto</a>` : ""}</span></div>`).join("")}</div>` : `<p class="soft">Tout le monde a répondu.</p>`}
    <div class="row" style="margin:12px 0 10px">${aRelancer.length && peutGerer ? `<button class="btn sm go" data-act="rappel">Rappel aux ${aRelancer.length} sans réponse</button>` : ""}<button class="btn sm ${aRelancer.length && peutGerer ? "ghost" : "go"}" data-act="partager">Partager l'invitation</button><a class="btn sm ghost" href="#groupe">Ajouter un joueur</a></div></section>` : ""}
  ${d.fixee && !d.annulee && !passee(d.fixee) ? `<p><button class="btn ghost" data-act="ics">Ajouter à mon calendrier</button></p>` : ""}
  ${peutGerer ? `<div class="row" style="margin-top:18px"><a class="btn ghost" href="#modifier-soiree-${s.id}">Modifier</a>${d.annulee ? `<button class="btn ghost" data-act="reprendre">Remettre au programme</button>` : `<button class="btn danger" data-act="annuler">Annuler la soirée</button>`}<button class="btn danger" data-act="effacer-soiree">Supprimer</button></div>` : ""}
  </div></div>`;
}
/* Les tables d'une soirée (comme « Former les groupes » des Parties du Fanion) : les « oui » de la date retenue sont répartis
   en tables pour le jeu choisi, au hasard et le plus égal possible, selon le nombre de joueurs du jeu ; ceux de trop attendent.
   On peut ensuite déplacer chacun à la main. data.tables = { date, jeu, tables: [[id joueur]], attente: [id joueur] } */
function repartir(ids, g) {
  const n = ids.length, max = g.max || 99, min = g.min || 2;
  if (n < min) return { tables: [], attente: ids.slice() };
  let k = Math.ceil(n / max);
  while (k > 1 && Math.floor(n / k) < min) k--;
  const melange = ids.slice().sort(() => Math.random() - 0.5), place = Math.min(n, k * max), tables = Array.from({ length: k }, () => []);
  melange.slice(0, place).forEach((id, i) => tables[i % k].push(id));
  return { tables, attente: melange.slice(place) };
}
function tablesHtml(s, dRef, peutGerer) {
  const d = s.data; if (!dRef || d.annulee) return "";
  const oui = repsDe(s, dRef).oui, t = d.tables && d.tables.date === dRef ? d.tables : null;
  if (oui.length < 2 && !t) return "";
  const choix = [...new Set([...(d.jeux || []), ...all().filter((g) => oui.length >= g.min).map((g) => g.id)])].map(jeuParId).filter(Boolean);
  const jeuT = t ? jeuParId(t.jeu) : null, moi = S.lien.player_id;
  const nb = (x) => x.length + " joueur" + (x.length > 1 ? "s" : "");
  const deplacer = (id, ou) => peutGerer ? `<select class="t-place" data-place="${esc(id)}" aria-label="Déplacer ${esc(nomJoueur(id))}">${t.tables.map((_, i) => `<option value="${i}"${ou === i ? " selected" : ""}>Table ${i + 1}</option>`).join("")}<option value="-1"${ou === -1 ? " selected" : ""}>En attente</option></select>` : "";
  const table = (tb, i) => `<div class="t-table"><div class="t-tete"><b>Table ${i + 1}${jeuT ? " · " + esc(jeuT.name) : ""}</b><small>${nb(tb)}${jeuT && (tb.length < jeuT.min || tb.length > jeuT.max) ? " · pas le bon nombre pour ce jeu" : ""}</small>${tb.length && (peutGerer || tb.includes(moi)) ? `<button class="btn sm go" data-act="jouer" data-t="${i}">Jouer</button>` : ""}</div>
    <div class="t-joueurs">${tb.map((id) => `<span class="t-j">${esc(nomJoueur(id))}${deplacer(id, i)}</span>`).join("") || '<span class="soft">Personne</span>'}</div></div>`;
  const attente = t && t.attente.length ? `<div class="t-table attente"><div class="t-tete"><b>En attente</b><small>${nb(t.attente)}</small></div><div class="t-joueurs">${t.attente.map((id) => `<span class="t-j">${esc(nomJoueur(id))}${deplacer(id, -1)}</span>`).join("")}</div></div>` : "";
  return `<section class="sec tables"><h2>Plan de table</h2>
  <p class="soft" style="margin-top:0">${esc(fmtDate(dRef))} · ${oui.length} oui. ${t ? "Chaque table joue de son côté : touche « Jouer » pour ouvrir le carnet de points avec ses joueurs." : "Choisis le jeu : les « oui » sont répartis en tables, au hasard et le plus égal possible."}</p>
  ${peutGerer && choix.length ? `<div class="row t-choix"><select id="tJeu" aria-label="Jeu du plan de table">${choix.map((g) => `<option value="${esc(g.id)}"${(t ? t.jeu : (d.jeux || [])[0]) === g.id ? " selected" : ""}>${esc(g.name)} · ${nbJoueurs(g)} j.</option>`).join("")}</select><button class="btn sm go" data-act="tables">${t ? "Refaire le plan de table" : "Faire le plan de table"}</button></div>` : ""}
  ${t ? t.tables.map(table).join("") + attente : ""}</section>`;
}
async function deplacerJoueur(id, ou) {
  const sid = location.hash.slice(1).split("?")[0].replace(/^soiree-/, ""), s = S.soirees.find((x) => x.id === sid); if (!s || !s.data.tables) return;
  const t = JSON.parse(JSON.stringify(s.data.tables));
  t.tables = t.tables.map((tb) => tb.filter((x) => x !== id)); t.attente = t.attente.filter((x) => x !== id);
  (ou >= 0 && t.tables[ou] ? t.tables[ou] : t.attente).push(id);
  try { const { error } = await S.sb.rpc("soiree_maj", { p_id: sid, p_group: S.lien.group_id, p_patch: { tables: t } }); if (error) throw error; s.data = { ...s.data, tables: t }; route(true); }
  catch (e) { toast(erreurTexte(e)); }
}
let confirmer = null;
async function soireeAction(act, el) {
  const id = location.hash.slice(1).split("?")[0].replace(/^soiree-/, "");
  const s = S.soirees.find((x) => x.id === id); if (!s) return;
  const maj = async (patch) => { const { error } = await S.sb.rpc("soiree_maj", { p_id: id, p_group: S.lien.group_id, p_patch: patch }); if (error) throw error;
    s.data = { ...s.data, ...patch }; route(true); majOnglets(); };
  try {
    if (act === "repondre") { const k = "rep_" + S.lien.player_id; const r = { ...(s.data[k] || {}) }; r[el.dataset.date] = el.dataset.r;
      Object.keys(r).forEach((x) => { if (!(s.data.dates || []).includes(x) && x !== s.data.fixee) delete r[x]; });
      await maj({ [k]: r }); }
    else if (act === "fixer") { await maj({ fixee: el.dataset.date }); toast("Date choisie. Le groupe la voit maintenant."); }
    else if (act === "annuler") { if (confirmer !== act) { confirmer = act; el.textContent = "Vraiment annuler ?"; return; } await maj({ annulee: true }); }
    else if (act === "reprendre") await maj({ annulee: false });
    else if (act === "effacer-soiree") { if (confirmer !== act) { confirmer = act; el.textContent = "Vraiment supprimer ?"; return; }
      const { error } = await S.sb.from("soirees").delete().eq("id", id); if (error) throw error;
      S.soirees = S.soirees.filter((x) => x.id !== id); location.hash = "soirees"; }
    else if (act === "partager") { const t = texteInvitationSoiree(s);
      if (navigator.share) { try { await navigator.share({ text: t }); } catch (e) { /* annulé */ } }
      else { try { await navigator.clipboard.writeText(t); toast("Invitation copiée. Collez-la dans votre groupe de textos."); } catch (e) { location.href = smsLien("", t); } } }
    else if (act === "ics") telechargerIcs(s);
    else if (act === "tables") { const g = jeuParId($("#tJeu").value), dRef = prochaineDate(s) || datesDe(s)[0]; if (!g || !dRef) return;
      const { tables, attente } = repartir(repsDe(s, dRef).oui, g);
      if (!tables.length) { toast(`Il faut au moins ${g.min} joueurs pour le ${g.name}.`); return; }
      await maj({ tables: { date: dRef, jeu: g.id, tables, attente } }); toast(tables.length + (tables.length > 1 ? " tables formées." : " table formée.")); }
    else if (act === "jouer") { const t = s.data.tables, g = t && jeuParId(t.jeu), tb = t && t.tables[+el.dataset.t]; if (!g || !tb) return;
      if (!g.score) { location.hash = g.id; return; }   // jeu sans carnet de points : on ouvre ses règles
      const noms = tb.map((id) => nomJoueur(id).slice(0, 16)).filter(Boolean).slice(0, 8), table = "Table " + (+el.dataset.t + 1);
      // La partie de cette table (si elle est déjà commencée, on la reprend) ; les autres tables gardent la leur
      const deja = lesParties().find((x) => !x.fin && x.soiree === s.id && x.table === table && x.jeu === g.id);
      const pt = deja || nouvellePartie(g, noms, { soiree: s.id, table });
      location.hash = "partie-" + pt.id; }
    else if (act === "rappel") { const d = s.data, moi = S.lien.player_id;
      const sans = S.joueurs.filter((j) => j.id !== moi && !Object.keys(d["rep_" + j.id] || {}).length);
      const t = `Petit rappel : ${d.titre || "la soirée de jeux"}${d.limite ? ", réponds avant le " + new Date(d.limite + "T12:00").toLocaleDateString("fr-CA", { day: "numeric", month: "long" }) : ""}. Oui, peut-être ou non : ${ADRESSE}#soiree-${s.id}`;
      const nums = sans.map((j) => S.tels[j.id]).filter(Boolean);
      if (nums.length === 1) { location.href = smsLien("+1" + nums[0], t); return; }
      if (navigator.share) { try { await navigator.share({ text: t }); } catch (e) { /* annulé */ } }
      else { try { await navigator.clipboard.writeText(t); toast("Rappel copié. Colle-le dans ton groupe de textos (" + sans.map((j) => j.data.nom).join(", ") + ")."); } catch (e) { location.href = smsLien("", t); } } }
  } catch (e) { toast(erreurTexte(e)); }
  confirmer = null;
}
function telechargerIcs(s) {
  const d = new Date(s.data.fixee), f = new Date(d.getTime() + 3 * 3600e3);
  const z = (x) => x.toISOString().replace(/[-:]/g, "").replace(/\.\d+/, "");
  const e = (t) => String(t || "").replace(/[\\;,]/g, (c) => "\\" + c).replace(/\n/g, "\\n");
  const ics = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//La Donne//FR", "BEGIN:VEVENT", "UID:" + s.id + "@ladonne.ai", "DTSTAMP:" + z(new Date()), "DTSTART:" + z(d), "DTEND:" + z(f),
    "SUMMARY:" + e(s.data.titre || "Soirée de jeux"), "LOCATION:" + e(s.data.lieu), "DESCRIPTION:" + e(ADRESSE + "#soiree-" + s.id), "BEGIN:VALARM", "TRIGGER:-PT3H", "ACTION:DISPLAY", "DESCRIPTION:Soirée de jeux", "END:VALARM", "END:VEVENT", "END:VCALENDAR"].join("\r\n");
  const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([ics], { type: "text/calendar" })); a.download = "soiree-de-jeux.ics"; a.click();
}

/* ---------- Écran : groupe ---------- */
function texteInvitationGroupe(j) {
  const moi = moiJoueur();
  return `${moi ? moi.data.nom + " t'invite" : "Tu es invité"} dans le groupe « ${S.groupe.data.nom || "de jeu"} » sur La Donne, pour organiser nos soirées de jeux. Connecte-toi avec ce numéro de cellulaire : ${ADRESSE}?joueur=${j.id}`;
}
// Réglages (compétence etabli-reglages, 6 décembre 2026) : le bloc commun de L’Établi (reglages.js), le même dans chaque app.
// La Donne n'a pas de réglage propre pour l'instant : le groupe se règle dans Groupes.
function ecranReglages() {
  if (!S.session) return ecranConnexion("Réglage", "Connecte-toi pour voir ton forfait, tes factures et tes données.");
  app.innerHTML = `<div class="felt band"><div class="in"><h1>Réglage</h1></div></div><div class="band"><div class="in"><div id="rg-communs"></div></div></div>`;
  if (window.Reglages) Reglages.monter($("#rg-communs"), { effacement: true, app: "la-donne", nom: "La Donne", feminin: true, tu: true,
    base: { url: APP_CONFIG.supabaseUrl, cle: APP_CONFIG.supabaseKey }, surDeconnexion: () => { location.hash = ""; location.reload(); } });
}
async function ajouterJoueur() {
  const nom = $("#jn").value.trim(), tel = $("#jt").value.replace(/\D/g, "").replace(/^1(?=\d{10}$)/, "");
  const msg = $("#jmsg");
  if (!nom) { msg.textContent = "Inscrivez le prénom."; return; }
  if (tel.length !== 10) { msg.textContent = "Le cellulaire doit avoir 10 chiffres, comme 514 555-1234."; return; }
  if (Object.values(S.tels).includes(tel)) { msg.textContent = "Ce numéro est déjà dans le groupe."; return; }
  const btn = $("#fjoueur button.go"); btn.disabled = true;
  try {
    const id = await insererJoueur(nom, tel);
    await chargerDonneesGroupe(); S.nouveauJoueur = id; route(true);
  } catch (e) { btn.disabled = false; msg.textContent = erreurTexte(e); }
}
async function groupeAction(act, el) {
  const id = el.dataset.id;
  try {
    if (act === "retirer") { if (confirmer !== act + id) { confirmer = act + id; el.textContent = "Retirer ?"; return; }
      await retirerJoueur(id);
      await chargerDonneesGroupe(); route(true); }
    else if (act === "orga") { const o = new Set(S.groupe.organizers || []); o.has(id) ? o.delete(id) : o.add(id);
      const { error } = await S.sb.rpc("groupe_maj", { p_id: S.groupe.id, p_patch: {}, p_owner: null, p_organizers: [...o] }); if (error) throw error;
      S.groupe.organizers = [...o]; route(true); }
    else if (act === "relier") { el.disabled = true; const r = await S.sb.rpc("relier_joueur", { p_joueur: id }); if (r.error) throw r.error;
      S.lien = { player_id: id, group_id: r.data }; await chargerDonneesGroupe(); majOnglets(); location.hash = "soirees"; route(true); }
    else if (act === "nouveau-groupe") { S.lienAvant = S.lien; S.lien = null; ecranSansGroupe(); }
  } catch (e) { toast(erreurTexte(e)); }
  confirmer = null;
}
async function creerGroupe() {
  const nom = $("#gnom").value.trim(), prenom = $("#gmoi").value.trim();
  if (!nom || !prenom) return;
  const btn = $("#fgroupe button.go"); btn.disabled = true; btn.textContent = "Création…";
  const g = nouvelId("g"), p = nouvelId("p");
  try {
    const { error } = await S.sb.rpc("creer_groupe", { p_groupe: g, p_joueur: p, p_donnees_groupe: { nom }, p_donnees_joueur: { nom: prenom } }); if (error) throw error;
    S.lien = { player_id: p, group_id: g };
    const m = await S.sb.rpc("mes_groupes"); S.cands = (m.data || []).filter((c) => !c.archived);
    await chargerDonneesGroupe(); majOnglets(); location.hash = "groupe"; route(true);
  } catch (e) { btn.disabled = false; btn.textContent = "Créer le groupe"; toast(erreurTexte(e)); if (S.lienAvant) S.lien = S.lienAvant; }
}

/* ---------- Classement (Francois, 16 décembre 2026) : on cote les jeux de 1 à 5 ----------
   Trois classements : mes jeux (mes cotes), ma gang (les membres de mon groupe), tout le monde (la moyenne de tous, sans nom).
   Base : table cotes, fonctions coter, classement_groupe, classement_tous (supabase/migrations/20261216_cotes.sql). */
async function chargerCotes() {
  S.cotes = {}; if (!S.session) return;
  try { const { data, error } = await S.sb.from("cotes").select("jeu,note"); if (error) throw error; (data || []).forEach((c) => { S.cotes[c.jeu] = c.note; }); } catch (e) { /* le classement attendra */ }
}
const etoiles = (n, max = 5) => `<span class="etoiles" aria-hidden="true">${"★".repeat(Math.round(n))}<span>${"★".repeat(max - Math.round(n))}</span></span>`;
function coteJeu(g) {
  if (aApprouver(g)) return "";
  const n = (S.cotes || {})[g.id] || 0;
  if (!S.session) return `<p class="cote"><span class="cote-titre">Ta cote</span> <button class="btn sm ghost" data-act="connecter">Continuer pour coter ce jeu</button></p>`;
  return `<div class="cote" role="group" aria-label="Ta cote du ${esc(g.name)}"><span class="cote-titre">Ta cote</span>${[1, 2, 3, 4, 5].map((i) => `<button type="button" class="cote-et${i <= n ? " on" : ""}" data-act="coter" data-jeu="${esc(g.id)}" data-n="${i}" aria-label="${i} sur 5" aria-pressed="${i === n}">★</button>`).join("")}${n ? `<button type="button" class="cote-ote" data-act="coter" data-jeu="${esc(g.id)}" data-n="0">Retirer</button>` : ""}</div>`;
}
async function coter(jeu, n) {
  if (!S.session) return HoldingAI.connecter();
  const avant = S.cotes[jeu];
  if (n) S.cotes[jeu] = n; else delete S.cotes[jeu];
  const maj = () => { const w = $("#coteJeu"), g = jeuParId(jeu); if (w && g) w.innerHTML = coteJeu(g); if (location.hash === "#classement") ecranClassement(); };
  maj();
  try { const { error } = await S.sb.rpc("coter", { p_jeu: jeu, p_note: n || null }); if (error) throw error; toast(n ? `Ta cote : ${n} sur 5.` : "Cote retirée."); }
  catch (e) { if (avant) S.cotes[jeu] = avant; else delete S.cotes[jeu]; maj(); toast(erreurTexte(e)); }
}
const nomJeu = (id) => { const g = jeuParId(id); return g ? g.name : id; };
async function ecranClassement() {
  const v = S.vueClassement || "moi";
  const onglets = `<div class="tools cl-vues" role="tablist">${[["moi", "Mes jeux"], ["gang", "Ma gang"], ["tous", "Tout le monde"]].map(([k, t]) => `<button class="chip${v === k ? " on" : ""}" role="tab" aria-selected="${v === k}" data-act="cl-vue" data-v="${k}">${t}</button>`).join("")}</div>`;
  const cadre = (corps) => { app.innerHTML = `<div class="band"><div class="in"><h1>Classement</h1><p class="soft">Donne une cote de 1 à 5 aux jeux, sur la fiche de chaque jeu.</p>${onglets}<div id="clCorps">${corps}</div></div></div>`; };
  if (!S.session) return cadre(`<div class="sec"><p>Connecte-toi pour coter les jeux et voir les classements de ta gang et de tout le monde.</p><button class="btn go" data-act="connecter">Continuer</button></div>`);
  const ligne = (i, id, droite, sous) => `<a class="item cl-ligne" href="#${esc(id)}"><span class="cl-rang">${i + 1}</span><span class="cl-nom"><b>${esc(nomJeu(id))}</b>${sous ? `<small>${sous}</small>` : ""}</span><span class="cl-note">${droite}</span></a>`;
  const vide = (t) => `<div class="sec"><p>${t}</p><p><a class="btn ghost" href="#jeux">Choisir un jeu</a></p></div>`;
  if (v === "moi") {
    const l = Object.entries(S.cotes || {}).filter(([id]) => jeuParId(id)).sort((a, b) => b[1] - a[1] || nomJeu(a[0]).localeCompare(nomJeu(b[0]), "fr"));
    return cadre(l.length ? `<div class="liste-cartes">${l.map(([id, n], i) => ligne(i, id, etoiles(n))).join("")}</div>` : vide("Tu n’as encore coté aucun jeu. Ouvre un jeu et touche les étoiles de « Ta cote »."));
  }
  cadre(`<p class="soft">Un instant…</p>`);
  try {
    if (v === "gang") {
      if (!S.lien) return cadre(vide("Crée ou rejoins un groupe pour voir le classement de ta gang."));
      const { data, error } = await S.sb.rpc("classement_groupe", { p_group: S.lien.group_id }); if (error) throw error;
      const l = (data || []).filter((x) => jeuParId(x.jeu));
      cadre(l.length ? `<p class="soft">${esc((S.groupe && S.groupe.data.nom) || "Ton groupe")}</p><div class="liste-cartes">${l.map((x, i) => ligne(i, x.jeu, `${etoiles(+x.moyenne)}<small>${String(x.moyenne).replace(".", ",")}</small>`, `${x.n} cote${x.n > 1 ? "s" : ""} : ${(x.noms || []).map(esc).join(", ")}`)).join("")}</div>` : vide("Personne de ta gang n’a encore coté de jeu."));
    } else {
      const { data, error } = await S.sb.rpc("classement_tous"); if (error) throw error;
      const l = (data || []).filter((x) => jeuParId(x.jeu));
      cadre(l.length ? `<div class="liste-cartes">${l.map((x, i) => ligne(i, x.jeu, `${etoiles(+x.moyenne)}<small>${String(x.moyenne).replace(".", ",")}</small>`, `${x.n} cote${x.n > 1 ? "s" : ""}`)).join("")}</div>` : vide("Aucun jeu n’a encore été coté."));
    }
  } catch (e) { cadre(vide(esc(erreurTexte(e)))); }
}

/* ---------- Navigation ---------- */
function route(garder) {
  confirmClear = false; editConfirm = false; confirmer = null; corrige = null; stopAnim();
  const h = location.hash.slice(1), base = h.split("?")[0];
  if (base !== "pari") { S.pariSel = null; S.pariForm = null; }
  if (S.lienAvant && base !== "groupe") { S.lien = S.lien || S.lienAvant; S.lienAvant = null; }
  majOnglets();
  let pg = base.startsWith("partie-") ? partieParId(base.slice(7)) : null;
  if (!pg && base.startsWith("partie-")) { const vg = jeuParId(base.slice(7)), o = vg && partieOuverte(vg);
    if (o) { history.replaceState(null, "", "#partie-" + o.id); pg = o; } else if (vg) { location.replace("#" + vg.id); return; } }
  if (pg && !avecJeu(pg)) pg = null;
  document.body.classList.toggle("avec-detail", !!pg);
  document.body.classList.toggle("avec-liste", !!pg);
  document.body.dataset.vue = pg ? "partie" : base === "parties" ? "parties" : (!base && premiereVisite()) ? "essai" : "autre";
  if (!pg) { $("#detail").innerHTML = ""; $("#listeParties").innerHTML = ""; }
  if (pg) ecranPartie(pg);
  else if (base === "parties" || base.startsWith("partie-")) ecranParties();
  else if (base === "pari") ecranPari();
  else if (base === "jeux") ecranBanqueJeux();
  else if (base === "joueurs") ecranJoueurs();
  else if (base === "soirees") ecranSoirees();
  else if (base === "nouvelle-soiree") formSoiree(null);
  else if (base.startsWith("modifier-soiree-")) { const s = S.soirees.find((x) => x.id === base.slice(16)); s ? formSoiree(s) : ecranSoirees(); }
  else if (base.startsWith("soiree-")) ecranSoiree(base.slice(7));
  else if (base === "groupe") ecranJoueurs();
  else if (base === "reglages") ecranReglages();
  else if (base === "classement") ecranClassement();
  else if (base === "ajouter") formJeu(null);
  else if (base.startsWith("modifier-")) { const g = jeuParId(base.slice(9)); g && mine(g) ? formJeu(g) : accueil(); }
  else { const g = jeuParId(base); P = { g: g || null, k: 0, timer: null }; g ? (fiche(g), SCN[g.id] && draw()) : accueil(); }
  if (!garder) window.scrollTo(0, 0);
  majMireille();
  majBarre();
}
// La barre du haut, comme celle du Fanion : toujours le symbole, le visage de Mireille, le nom et une phrase.
// Sur l'accueil (au retour), la phrase devient un salut ; ailleurs, la promesse.
function majBarre() {
  const v = $("#entVisage"), p = $("#entPromesse"); if (!v || !p) return;
  const vue = document.body.dataset.vue, accueilRetour = !location.hash.slice(1) && vue !== "essai";
  const prenom = S.session && S.session.nom ? String(S.session.nom).trim().split(/\s+/)[0] : "";
  document.body.classList.toggle("barre-salut", accueilRetour);
  // Sur téléphone, la fin de la promesse (« la soirée en prime ») est cachée pour que la phrase tienne
  p.innerHTML = accueilRetour ? `Salut${prenom ? " " + esc(prenom) : ""} ! C’est à qui la donne ?` : "Les règles en deux minutes<span class=\"pr-suite\">, la soirée en prime</span>.";
}

/* ---------- Mireille toujours présente (comme Samuel dans Le Fanion et Catherine dans Le Commis) ----------
   Son visage dans le coin en bas à droite ; elle dit bonjour une fois par visite sur l'accueil, et on le touche pour avoir de l'aide.
   Pas d'IA : elle montre où aller (« Mireille, tranche ça » sur la fiche d'un jeu, le pointage dans Parties). */
let mx = null;
function presenceMireille() {
  if (mx) return mx;
  const box = document.createElement("div"); box.className = "mx-coin";
  box.innerHTML = `<div class="mx-dit" role="status" hidden></div><button type="button" class="mx-mini" aria-label="Parler à Mireille, ta guide"><img src="${MIREILLE}" alt="" width="64" height="64" decoding="async"></button>`;
  document.body.appendChild(box);
  const dit = box.querySelector(".mx-dit");
  let minuterie = null;
  const taire = () => { clearTimeout(minuterie); dit.hidden = true; dit.innerHTML = ""; };
  const dire = (m) => {
    clearTimeout(minuterie);
    dit.innerHTML = `<button type="button" class="mx-ferme" aria-label="Fermer">✕</button><b>${esc(m.titre)}</b>${esc(m.texte)}${m.bouton ? (m.action ? `<br><button type="button" class="mx-go">${esc(m.bouton)}</button>` : `<br><a class="mx-go" href="${m.lien}">${esc(m.bouton)}</a>`) : ""}`;
    dit.hidden = false;
    dit.querySelector(".mx-ferme").onclick = taire;
    const go = dit.querySelector(".mx-go"); if (go) go.onclick = () => { taire(); if (m.action) m.action(); };
    if (m.duree) minuterie = setTimeout(taire, m.duree);
  };
  box.querySelector(".mx-mini").onclick = () => (dit.hidden ? dire(aideMireille()) : taire());
  mx = { box, dire, taire };
  return mx;
}
function aideMireille() {
  const h = location.hash.slice(1), g = jeuParId(h);
  if (g && g.tranche) return { titre: "Une dispute à la table ?", texte: `Touche « Mireille, tranche ça » : je te donne la règle officielle du ${g.name}, avec sa source.`, bouton: "Voir la réponse", action: () => { const b = $(".tranche-btn"); if (b && b.getAttribute("aria-expanded") !== "true") b.click(); else $("#tranche")?.scrollIntoView(); } };
  if (g) return { titre: "Besoin d’un rappel ?", texte: `Regarde l’animation : le ${g.name} y est expliqué étape par étape.`, bouton: "Voir l’animation", action: () => $("#animation")?.scrollIntoView() };
  if (/^partie/.test(h)) return { titre: "Je fais les additions.", texte: "Inscris les points de chacun, puis touche « Ajouter une manche ». Tu joues, je compte." };
  return { titre: "Salut, c’est Mireille !", texte: "Choisis un jeu : je t’explique les règles en deux minutes. Et s’il y a une dispute, je tranche.", bouton: "Choisir un jeu", lien: "#jeux" };
}
function salutMireille() {
  const heure = new Date().getHours(), salut = heure < 12 ? "Bonjour" : heure < 18 ? "Bon après-midi" : "Bonsoir";
  const enCours = parties()[0], aRepondre = S.soirees.filter(sansReponse)[0];
  if (aRepondre) return { titre: `${salut} !`, texte: "Une soirée attend ta réponse.", bouton: "Répondre", lien: `#soiree-${aRepondre.id}`, duree: 9000 };
  if (enCours) return { titre: `${salut} !`, texte: `Ta partie de ${enCours.g.name} t’attend.`, bouton: "Reprendre la partie", lien: `#partie-${enCours.d.id}`, duree: 9000 };
  return { titre: `${salut} !`, texte: "Quel jeu ce soir ?", bouton: "Choisir un jeu", lien: "#jeux", duree: 9000 };
}
function majMireille() {
  const p = presenceMireille();
  // À la première visite, Mireille est déjà en grand au centre : pas de deuxième visage dans le coin
  const cacher = document.body.dataset.vue === "essai";
  p.box.hidden = cacher; if (cacher) { p.taire(); return; }
  if (!location.hash.slice(1) && S.pret) {
    let deja = false; try { deja = !!sessionStorage.getItem("donne.mireille.salut"); sessionStorage.setItem("donne.mireille.salut", "1"); } catch (e) { deja = true; }
    if (!deja) setTimeout(() => { if (!location.hash.slice(1) && !document.getElementById("inst") && !document.querySelector(".eb-accueil")) p.dire(salutMireille()); }, 1200);
  }
}

// Sur l'écran d'une partie, on redessine tout (pointage, historique); sur la fiche du jeu, seulement le carnet.
const repad = (g) => { const pt = ptCourante(); if (document.body.dataset.vue === "partie" && pt) ecranPartie(pt); else $("#padw").innerHTML = pad(g, pt); };
// Les points d'une ligne de saisie : null (et un mot) si un champ est vide, pour qu'un oubli ne compte pas pour 0
function lirePoints(sel, d) {
  const ch = [...document.querySelectorAll(sel)], vide = ch.find((i) => i.value.trim() === "");
  if (vide) { vide.focus(); toast(`Il manque les points de ${d.p[+(vide.dataset.e ?? vide.dataset.c)] || "un joueur"}. Inscris 0 si c’est voulu.`); return null; }
  return ch.map((i) => Math.round(+i.value || 0)); }
app.addEventListener("click", (e) => {
  const actEl = e.target.closest("[data-act]");
  if (actEl) {
    const act = actEl.dataset.act;
    if (act === "connecter") { e.preventDefault();
      HoldingAI.connecter(); return; }
    if (["repondre", "fixer", "annuler", "reprendre", "effacer-soiree", "partager", "ics", "tables", "jouer", "rappel"].includes(act)) { e.preventDefault(); soireeAction(act, actEl); return; }
    if (["retirer", "orga", "relier", "nouveau-groupe"].includes(act)) { e.preventDefault(); groupeAction(act, actEl); return; }
    if (["sel-mode", "sel-tout", "sel-retirer", "remettre", "oublier", "imp-go", "imp-annuler"].includes(act)) { e.preventDefault(); banqueAction(act, actEl); return; }
    if (["demande-jeu", "demande-annuler", "demande-refuser", "demande-effacer", "fiche-prep", "fiche-ok", "fiche-non", "jeu-approuver"].includes(act)) { e.preventDefault(); banqueJeuxAction(act, actEl); return; }
    if (act === "ajout-date") { const w = $("#dates"); if (w.children.length < 5) w.insertAdjacentHTML("beforeend", `<div class="row" style="margin-bottom:8px"><input type="datetime-local" class="sd" aria-label="Autre date"><button type="button" data-act="retirer-date" aria-label="Retirer cette date">×</button></div>`); w.lastElementChild.querySelector("input").focus(); return; }
    if (act === "retirer-date") { actEl.parentElement.remove(); return; }
    if (act === "mr-rep") { e.preventDefault(); repondreSoiree(actEl); return; }
    if (act.startsWith("pari-")) { e.preventDefault(); pariAction(act, actEl); return; }
    if (act === "ajout-j") { S.ajoutJ = !S.ajoutJ; route(true); if (S.ajoutJ) { const f = $("#fjoueur"); if (f) { f.scrollIntoView({ block: "center" }); $("#jn")?.focus(); } } return; }
    if (act === "coter") { e.preventDefault(); coter(actEl.dataset.jeu, +actEl.dataset.n); return; }
    if (act === "cl-vue") { S.vueClassement = actEl.dataset.v; ecranClassement(); return; }
    if (act === "tranche") { const p = $("#tranche"); if (!p) return; const ouvrir = p.hidden; p.hidden = !ouvrir; actEl.setAttribute("aria-expanded", ouvrir); if (ouvrir) p.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" }); return; }
    if (act === "essai") { const r = jeuParId("rami"); if (!r) return;
      const ex = lesParties().find((x) => x.ex && !x.fin) || nouvellePartie(r, EXEMPLE.p.slice(), { r: EXEMPLE.r.map((x) => x.slice()), ex: true });
      location.hash = "partie-" + ex.id; return; }
    if (act === "ajout-manche") { const champs = [...document.querySelectorAll("[data-e]")];
      if (champs.some((i) => i.value !== "")) { $("#addr")?.click(); return; }
      champs[0]?.focus(); toast("Inscris les points de chacun, puis touche « Ajouter une manche »."); return; }
    if (act === "pad-groupe") { const g = courant(); if (!g) return; const d = ptCourante() || nouvellePartie(g, []);
      d.p = [...new Set(S.joueurs.map((j) => (j.data.nom || "").slice(0, 16)).filter(Boolean))].slice(0, 8); majPartie(d); repad(g); return; }
    if (["terminer", "revanche", "rouvrir", "corriger", "corr-ok", "corr-del", "corr-non"].includes(act)) { const g = courant(), d = ptCourante(); if (!g || !d) return;
      if (act === "terminer") { if (!confirmClear) { confirmClear = true; repad(g); return; } confirmClear = false; d.fin = Date.now();
        if (majPartie(d)) { if (location.hash === "#partie-" + d.id) repad(g); else location.hash = "partie-" + d.id; } return; }
      if (act === "revanche") { const n = nouvellePartie(g, d.p.slice(), { revancheDe: d.id, ...(d.table ? { table: d.table } : {}), ...(d.soiree ? { soiree: d.soiree } : {}) });
        location.hash = "partie-" + n.id; return; }
      if (act === "rouvrir") { d.fin = null; majPartie(d); repad(g); return; }
      if (act === "corriger") { corrige = +actEl.dataset.i; confirmClear = false; repad(g); document.querySelector("[data-c]")?.focus(); return; }
      if (act === "corr-non") { corrige = null; confirmClear = false; repad(g); return; }
      if (act === "corr-del") { if (!confirmClear) { confirmClear = true; repad(g); return; } confirmClear = false; d.r.splice(corrige, 1); corrige = null; majPartie(d); repad(g); return; }
      if (act === "corr-ok") { const v = lirePoints("[data-c]", d); if (!v) return; d.r[corrige] = v; corrige = null; majPartie(d); repad(g); toast("Manche corrigée."); return; } }
  }
  const saut = e.target.closest("[data-mr-saut]"); if (saut) { document.getElementById("mr-" + saut.dataset.mrSaut)?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); return; }
  const k = e.target.closest("[data-k]"), n = e.target.closest("[data-n]"), go = e.target.closest("[data-go]");
  if (k) { F.kind = k.dataset.k; route(true); return; }
  if (n) { F.n = +n.dataset.n; route(true); return; }
  if (go) { e.preventDefault(); document.getElementById(go.dataset.go)?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); return; }
  const g = courant(); if (!g) return;
  if (e.target.id === "delg") { if (!editConfirm) { editConfirm = true; e.target.textContent = "Vraiment supprimer ?"; return; } enregistrerJeu(g.raw, true).then(() => { location.hash = ""; }).catch((x) => toast(erreurTexte(x))); return; }
  if (e.target.id === "prv") { stopAnim(); if (P.k > 0) P.k--; draw(); return; }
  if (e.target.id === "nxt") { stopAnim(); if (P.k < SCN[g.id].length - 1) P.k++; draw(); return; }
  if (e.target.id === "ply") { playAnim(); return; }
  const d = ptCourante();
  const rm = e.target.closest("[data-rmp]");
  if (rm && d) { d.p.splice(+rm.dataset.rmp, 1); majPartie(d); repad(g); return; }
  if (e.target.id === "addr" && d) { const v = lirePoints("[data-e]", d); if (!v) return; d.r.push(v); majPartie(d); confirmClear = false; repad(g); document.querySelector("[data-e]")?.focus(); return; }
  if (e.target.id === "undo" && d) { d.r.pop(); majPartie(d); confirmClear = false; repad(g); return; }
});
app.addEventListener("submit", (e) => {
  const id = e.target.id;
  if (["gform", "fsoiree", "fjoueur", "fgroupe", "fmoi", "addp", "fdemande", "fpari"].includes(id)) e.preventDefault();
  if (id === "fpari") return creerPari();
  if (id === "fdemande") return envoyerDemandeJeu();
  if (id === "gform") return soumettreJeu();
  if (id === "fsoiree") { const b = location.hash.slice(1).split("?")[0]; return soumettreSoiree(b.startsWith("modifier-soiree-") ? S.soirees.find((x) => x.id === b.slice(16)) : null); }
  if (id === "fjoueur") return ajouterJoueur();
  if (id === "fgroupe") return creerGroupe();
  if (id === "fmoi") { const v = $("#mn").value.trim(); if (!v) return;
    S.sb.rpc("joueur_maj", { p_id: S.lien.player_id, p_patch: { nom: v } }).then(({ error }) => { if (error) throw error; const j = moiJoueur(); if (j) j.data.nom = v; toast("Nom enregistré."); route(true); }).catch((x) => toast(erreurTexte(x))); return; }
  if (id === "addp") { const g = courant(); if (!g) return; const v = $("#pn").value.trim().replace(/\s+/g, " "); if (!v) return;
    const d = ptCourante() || { p: [] }, norme = (x) => x.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
    if (d.p.some((x) => norme(x) === norme(v))) { toast(`« ${v} » est déjà dans la partie. Ajoute une initiale, par exemple « ${v} B. ».`); $("#pn")?.select(); return; }
    if (d.p.length >= 8) { toast("Le carnet compte 8 joueurs au plus."); return; }
    const pt = d.id ? d : nouvellePartie(g, []); pt.p.push(v); majPartie(pt); repad(g); $("#pn")?.focus(); }
});
app.addEventListener("keydown", (e) => { if (e.key !== "Enter" || !e.target.dataset) return;
  if (e.target.dataset.e != null) { e.preventDefault(); $("#addr").click(); }
  else if (e.target.dataset.c != null) { e.preventDefault(); document.querySelector('[data-act="corr-ok"]')?.click(); } });
app.addEventListener("change", (e) => {
  const t = e.target;
  if (t.id === "joursNouvelles") { store.set("donne.joursNouvelles", Math.max(1, Math.min(90, Math.round(+t.value) || 7))); route(true); return; }
  if (t.id === "djp" && t.files) { const fs = [...t.files].slice(0, 3); Promise.all(fs.map(reduirePhoto)).then((ph) => { S.photosDJ = ph; const ap = $("#djApercus"); if (ap) ap.innerHTML = ph.map((p, i) => `<img src="${p}" alt="Photo ${i + 1}">`).join(""); }).catch(() => toast("Photo illisible.")); return; }
  if (t.dataset && t.dataset.place) { deplacerJoueur(t.dataset.place, +t.value); return; }
  if (t.id === "xlsFichier" && t.files && t.files[0]) { lireFichierJoueurs(t.files[0]); t.value = ""; return; }
  if (t.dataset && t.dataset.selj && S.sel) { t.checked ? S.sel.add(t.dataset.selj) : S.sel.delete(t.dataset.selj); confirmer = null; ecranJoueurs(); return; }
  if (t.dataset && t.dataset.imp != null && S.importJ) { S.importJ.items[+t.dataset.imp].on = t.checked; ecranJoueurs(); }
});
addEventListener("hashchange", () => { S.sel = null; S.importJ = null; route(); });

/* ---------- Démarrage ---------- */
(async function demarrer() {
  coquille();
  const q = new URLSearchParams(location.search);
  if (q.get("joueur")) { try { sessionStorage.setItem("tapis.invite", q.get("joueur")); } catch (e) { /* rien */ }
    history.replaceState(null, "", location.pathname + (location.hash || "#soirees")); if (!location.hash) location.hash = "soirees"; }
  let invite = null; try { invite = sessionStorage.getItem("tapis.invite"); } catch (e) { /* rien */ }
  const retour = !!(HoldingAI.estRetour && HoldingAI.estRetour());
  S.sb =window.supabase.createClient(C.supabaseUrl, C.supabaseKey, { accessToken: async () => (await HoldingAI.jeton()) || null });
  route();
  const jeuxP = chargerJeux().then(() => { const h = location.hash.slice(1); if (!h || h.startsWith("u-")) route(true); });
  let r = { session: null };
  // « Résultat d'abord » (règle commune de L'Établi) : les règles et « Mireille, tranche ça » s'ouvrent sans compte ni installation.
  // Le compte se demande quand on veut garder quelque chose (groupe, soirées, règles partagées). L'ami invité par texto
  // (?joueur=) va droit à la connexion, comme avant. Si la personne s'est déjà connectée ici, le compte suit tout seul.
  try { r = await HoldingAI.demarrer({ obligatoire: !!invite }); } catch (e) { r = { session: null, erreur: e }; }
  if (r.redirection) return;
  S.session = r.session;
  // « Se connecter » sur le site (app.ladonne.ai/?connexion=1) : sans compte, droit à la connexion, sans l'essai
  const qc = new URLSearchParams(location.search);
  if (qc.has("connexion")) {
    qc.delete("connexion");
    history.replaceState(null, "", location.pathname + (qc.toString() ? "?" + qc : "") + location.hash);
    if (!S.session) {
      try { await HoldingAI.connecter(); return; } catch (e) { toast(erreurTexte(e)); }
    }
  }
  window.HOLDINGAI_PORTE = Object.assign(window.HOLDINGAI_PORTE || {}, {
    app: "la-donne", nomApp: "La Donne", personnage: "Mireille",
    connecte: !!r.session, prenom: r.session ? r.session.nom : "",
    surDeconnexion: () => { HoldingAI.deconnexion(); location.reload(); },
  });
  if (r.erreur) toast(erreurTexte(r.erreur));
  await chargerGroupe();
  await chargerCotes();
  // Banque de jeux : l'équipe (admins) voit les demandes de tous les groupes ; les autres, celles de leur groupe
  if (S.session) { try { const a = await S.sb.rpc("est_admin"); S.estAdmin = a.data === true; } catch (e) { S.estAdmin = false; } await chargerDemandes(); }
  await jeuxP;
  if (S.inviteRatee || S.bienvenue) { if (!/^#soiree/.test(location.hash)) location.hash = "soirees"; }
  // Bêta seulement (beta.ladonne.ai) : l'app prête ses outils à l'enveloppe, qui vérifie les missions. Ailleurs, rien.
  if (window.EnveloppeBeta && window.EnveloppeBeta.prise) window.EnveloppeBeta.prise({ S, lesParties }, q);
  route(true);
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
})();
})();
