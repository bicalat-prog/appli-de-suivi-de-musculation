import { PROGRAMME, TYPES } from "./programme.js";
import * as L from "./logique.js";

const CLE = "muscu.donnees", CLE_MINUTEUR = "muscu.minuteur", CLE_SECOURS = "muscu.secours";
const REPRISE_MS = 3 * 3600000; // une séance touchée il y a moins de 3 h est rouverte (après minuit aussi)
const JOURS = ["Dimanche", "Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi"];
const $ = (s, racine = document) => racine.querySelector(s);
const html = (t) => String(t).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const nb = (n) => String(n).replace(".", ",");
const lire = (t) => { const v = t.trim().replace(",", "."); return v !== "" && Number.isFinite(+v) && +v >= 0 ? +v : null; };
const dateLongue = (t) => new Date(t + "T12:00:00").toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" });
const dateCourte = (t) => new Date(t + "T12:00:00").toLocaleDateString("fr-FR", { day: "numeric", month: "short" });

// ---------- Stockage ----------
function alerter(texte) { const a = $("#alerte"); a.textContent = texte; a.hidden = !texte; }

function charger() {
  let brut;
  try { brut = localStorage.getItem(CLE); } catch { alerter("Le stockage est bloqué : rien ne sera enregistré."); }
  if (!brut) return L.donneesVides();
  try { return L.lireDonnees(brut); } catch (e) {
    try { localStorage.setItem(CLE_SECOURS, brut); } catch { /* rien de mieux à faire */ }
    alerter(`Données illisibles, copie gardée dans « ${CLE_SECOURS} ». Importe ta dernière sauvegarde. (${e.message})`);
    return L.donneesVides();
  }
}
function ecrire(cle, valeur) {
  try { localStorage.setItem(cle, JSON.stringify(valeur)); return true; } catch {
    alerter("Enregistrement impossible : stockage plein ou bloqué. Exporte tes données maintenant.");
    return false;
  }
}
const enregistrer = () => ecrire(CLE, donnees);

let donnees = charger();
let vue = { ecran: "seance", jour: 0, date: "", exo: null, serie: null, erreur: "", graphe: null, mesure: "charge" };

// ---------- Séance affichée ----------
const aujourdhui = () => L.dateTexte(new Date());
const recente = () => donnees.seances.filter((s) => Date.now() - s.maj < REPRISE_MS).sort((a, b) => b.maj - a.maj)[0];

function choisirJour(jour) {
  const r = recente();
  Object.assign(vue, { jour, date: r?.jour === jour ? r.date : aujourdhui(), exo: null, serie: null, erreur: "" });
  vue.exo = (exos().find((e, i) => !termine(entreeDe(e, i))) ?? exos()[0])?.id ?? null;
}
const ouvrirDuJour = () => choisirJour(recente()?.jour ?? new Date().getDay());

const exos = () => PROGRAMME[vue.jour] ?? [];
const idSeance = () => `${vue.date}_${vue.jour}`;
const seance = () => donnees.seances.find((s) => s.id === idSeance());
const semaine = (date = vue.date) => L.semaineCycle(donnees.debutCycle ?? date, date);
const reference = (exo) => L.derniereFois(donnees.seances, exo.id, seance() ?? { id: idSeance(), date: vue.date });
const termine = (e) => L.validees(e).length >= e.series.length;

// Entrée enregistrée, ou calculée si rien n'a encore été saisi.
function entreeDe(exo, index) {
  const prevu = L.prevuPour(exo, index, semaine());
  const e = seance()?.exercices[exo.id];
  // Une séance commencée garde son prévu, même si le programme ou le cycle change.
  if (e && (L.validees(e).length || e.prevu.semaine === prevu.semaine)) return e;
  return { nom: exo.nom, hausse: false, prevu, series: L.seriesInitiales(exo, prevu, reference(exo)?.entree) };
}
// Modifie l'entrée d'un exercice et enregistre tout de suite.
function modifier(exoId, action) {
  const index = exos().findIndex((e) => e.id === exoId);
  const entree = entreeDe(exos()[index], index);
  let s = seance();
  if (!s) {
    s = { id: idSeance(), date: vue.date, jour: vue.jour, debut: Date.now(), maj: 0, exercices: {} };
    donnees.seances.push(s);
  }
  s.exercices[exoId] = entree;
  s.maj = Date.now();
  action(entree, exos()[index]);
  enregistrer();
}

// ---------- Écran séance ----------
const charge = (exo, c) => c === null ? "–" : exo.lest ? (c ? `+${nb(c)} kg` : "poids du corps") : `${nb(c)} kg`;
const uneSerie = (exo, s) => `${charge(exo, s.charge)} × ${nb(s.reps)} · RIR ${nb(s.rir)}`;
const repos = (s) => s % 60 ? `${Math.floor(s / 60) ? Math.floor(s / 60) + " min " : ""}${s % 60} s` : `${s / 60} min`;
const resumeHausse = (exo, h) => new Set(h.charges).size === 1 ? charge(exo, h.charges[0]) : `+${nb(h.palier)} kg par série`;

function saisie(exo, s, i, deja) {
  const ligne = (champ, titre, aide, valeur) => `
    <div class="reglage">
      <label for="${champ}">${titre}<small>${aide}</small></label>
      <button data-action="pas" data-champ="${champ}" data-sens="-1" aria-label="Diminuer : ${titre}">−</button>
      <input id="${champ}" data-champ="${champ}" type="text" autocomplete="off" inputmode="${champ === "charge" ? "decimal" : "numeric"}" value="${valeur === null ? "" : nb(valeur)}">
      <button data-action="pas" data-champ="${champ}" data-sens="1" aria-label="Augmenter : ${titre}">+</button>
    </div>`;
  return `<div class="saisie">
    <strong>Série ${i + 1}</strong>
    ${ligne("charge", exo.lest ? "Lest" : "Charge", "kg", s.charge)}
    ${ligne("reps", "Reps", "faites", s.reps)}
    ${ligne("rir", "RIR", "ressenti", s.rir)}
    ${vue.erreur ? `<p class="erreur" role="alert">${vue.erreur}</p>` : ""}
    ${deja
      ? `<button class="valider" data-action="fermer">Terminé</button><button class="large" data-action="devalider">Annuler cette série</button>`
      : `<button class="valider" data-action="valider">Valider la série</button>`}
  </div>`;
}

function carteExo(exo, index) {
  const e = entreeDe(exo, index), faites = L.validees(e).length, fini = termine(e), ouvert = vue.exo === exo.id;
  const titre = `<button class="titre" data-action="ouvrir" data-exo="${exo.id}" aria-expanded="${ouvert}">
    <h2>${html(exo.nom)}</h2><span class="compte">${fini ? "✓ " : ""}${faites}/${e.series.length}</span></button>`;
  if (!ouvert) return `<section class="carte ${fini ? "fini" : ""}">${titre}</section>`;

  const p = e.prevu, ref = reference(exo);
  const hausse = p.decharge ? null : L.suggestion(exo, ref?.entree, donnees.palierIsolation);
  const prochaine = L.suggestion(exo, e, donnees.palierIsolation);
  const active = vue.serie ?? e.series.findIndex((s) => !s.validee);
  const suivant = exos().find((x, i) => x.id !== exo.id && !termine(entreeDe(x, i)));
  const allegeeApres = L.semaineCycle(donnees.debutCycle, L.dateTexte(new Date(new Date(vue.date + "T12:00:00").getTime() + 7 * 86400000)));

  return `<section class="carte ${fini ? "fini" : ""}">${titre}
    <p class="prevu">${p.series} × ${p.reps[0]}-${p.reps[1]} · RIR ${p.rir} · repos ${repos(p.repos)}</p>
    ${exo.note ? `<p class="doux">${html(exo.note)}</p>` : ""}
    <p class="doux">${ref
      ? `Dernière fois (${dateCourte(ref.date)}) :<br>${L.validees(ref.entree).map((s) => uneSerie(exo, s)).join("<br>")}`
      : "Première fois : choisis une charge qui respecte le RIR prévu."}</p>
    ${p.decharge && ref ? `<div class="info">Semaine allégée : charges réduites de 10 %.</div>` : ""}
    ${hausse && !(fini && !e.hausse) ? `<div class="info" data-test="hausse">${e.hausse
      ? `✓ Hausse appliquée : <b>${resumeHausse(exo, hausse)}</b>`
      : `Haut de la fourchette atteint partout. Passe à <b>${resumeHausse(exo, hausse)}</b> (+${nb(hausse.palier)} kg).`}
      ${fini ? "" : `<button data-action="hausse">${e.hausse ? "Revenir à l'ancienne charge" : "Appliquer la hausse"}</button>`}</div>` : ""}
    ${e.series.map((s, i) => i === active ? saisie(exo, s, i, s.validee) : `
      <button class="serie ${s.validee ? "faite" : ""}" data-action="serie" data-serie="${i}">
        <b>${s.validee ? "✓ " : ""}Série ${i + 1}</b><span>${uneSerie(exo, s)}</span></button>`).join("")}
    ${prochaine ? `<div class="info" data-test="prochaine">${allegeeApres === 8 ? "Après la semaine allégée" : "Prochaine fois"} : <b>${resumeHausse(exo, prochaine)}</b> (+${nb(prochaine.palier)} kg).</div>` : ""}
    ${fini && suivant ? `<button class="principal large" data-action="ouvrir" data-exo="${suivant.id}">Suivant : ${html(suivant.nom)}</button>` : ""}
    ${fini && !suivant ? `<p><b>Séance terminée, bravo !</b> Tout est enregistré.</p>` : ""}
  </section>`;
}

const ecranDebut = () => `
  <h1>Bienvenue</h1>
  <div class="carte">
    <label for="debut">Date de début du cycle</label>
    <input id="debut" type="date" value="${aujourdhui()}">
    <p class="doux">La semaine 1 commence le lundi de la semaine choisie.</p>
    <button class="principal" data-action="commencer">Commencer</button>
    <p class="doux">Tu as déjà une sauvegarde ? Importe-la dans Réglages.</p>
  </div>`;

function ecranSeance() {
  if (!donnees.debutCycle) return ecranDebut();
  const liste = exos();
  return `
    <h1>${JOURS[vue.jour]}</h1>
    <div class="doux">${dateLongue(vue.date)} · semaine ${semaine()}/8${semaine() === 8 ? " (allégée)" : ""}</div>
    <div class="jours" role="group" aria-label="Choisir une séance">${[1, 2, 3, 4, 5, 6, 0].map((j) =>
      `<button data-action="jour" data-jour="${j}" aria-pressed="${j === vue.jour}" aria-label="${JOURS[j]}">${JOURS[j][0]}</button>`).join("")}</div>
    ${liste.length ? liste.map(carteExo).join("") : `<div class="carte"><h2>Repos</h2><p>Pas de séance prévue. Pour en rattraper une, choisis un jour ci-dessus.</p></div>`}`;
}

// ---------- Écran progrès ----------
function exosConnus() {
  const noms = new Map(Object.values(PROGRAMME).flat().map((e) => [e.id, e]));
  for (const s of donnees.seances) for (const [id, e] of Object.entries(s.exercices)) {
    if (!noms.has(id)) noms.set(id, { id, nom: `${e.nom} (ancien)` });
  }
  return noms;
}

function graphique(points, unite) {
  const l = 351, h = 220, g = 40, d = 34, haut = 26, b = 28;
  const vals = points.map((p) => p.v);
  let min = Math.min(...vals), max = Math.max(...vals);
  // Graduations entières et rondes, avec un peu d'air quand tout est égal.
  const brut = Math.max(max - min, 2) / 3, dix = 10 ** Math.floor(Math.log10(brut));
  const pas = Math.max(1, [1, 2, 5, 10].find((m) => m * dix >= brut) * dix);
  min = Math.floor(min / pas) * pas; max = Math.max(Math.ceil(max / pas) * pas, min + 2 * pas);
  const j0 = L.numeroJour(points[0].date), etendue = L.numeroJour(points.at(-1).date) - j0;
  const x = (p) => etendue ? g + (L.numeroJour(p.date) - j0) / etendue * (l - g - d) : (g + l - d) / 2;
  const y = (v) => h - b - (v - min) / (max - min) * (h - b - haut);
  const grads = []; for (let v = min; v <= max; v += pas) grads.push(v);
  const f = points.at(-1);
  return `<svg id="graphe" viewBox="0 0 ${l} ${h}" role="img" aria-label="${points.length} séances, de ${nb(vals[0])} à ${nb(f.v)} ${unite}. Détail sous le graphique.">
    ${grads.map((v) => `<line x1="${g}" x2="${l - d}" y1="${y(v)}" y2="${y(v)}" stroke="#343945"/><text x="${g - 8}" y="${y(v) + 4}" text-anchor="end">${nb(v)}</text>`).join("")}
    <line id="repere" y1="${haut - 8}" y2="${h - b}" stroke="#a9b0bd" visibility="hidden"/>
    <polyline points="${points.map((p) => `${x(p)},${y(p.v)}`).join(" ")}" fill="none" stroke="#4da3ff" stroke-width="2" stroke-linejoin="round"/>
    ${points.map((p) => `<circle cx="${x(p)}" cy="${y(p.v)}" r="4.5" stroke-width="2" ${p.decharge ? `fill="#1a1d24" stroke="#4da3ff"` : `fill="#4da3ff" stroke="#1a1d24"`}/>`).join("")}
    <text class="valeur" x="${x(f)}" y="${y(f.v) - 11}" text-anchor="middle">${nb(f.v)}</text>
    ${etendue ? `<text x="${g}" y="${h - 6}">${dateCourte(points[0].date)}</text>` : ""}
    <text x="${etendue ? l - d : x(f)}" y="${h - 6}" text-anchor="${etendue ? "end" : "middle"}">${dateCourte(f.date)}</text>
  </svg>`;
}

function ecranProgres() {
  const connus = exosConnus();
  if (!connus.has(vue.graphe)) vue.graphe = vue.exo ?? [...connus.keys()][0];
  const exo = connus.get(vue.graphe), hist = L.historique(donnees.seances, exo.id);
  const kg = vue.mesure === "charge", unite = kg ? "kg" : "reps";
  const points = hist.map((h) => ({
    date: h.date, decharge: h.entree.prevu.decharge,
    v: Math.max(...L.validees(h.entree).map((s) => kg ? s.charge : s.reps)),
  }));
  vue.points = points;
  const bouton = (m, t) => `<button data-action="mesure" data-mesure="${m}" aria-pressed="${vue.mesure === m}">${t}</button>`;
  return `<h1>Progrès</h1>
    <label for="choix-exo">Exercice</label>
    <select id="choix-exo">${[...connus.values()].map((e) => `<option value="${e.id}" ${e.id === exo.id ? "selected" : ""}>${html(e.nom)}</option>`).join("")}</select>
    <div class="choix">${bouton("charge", exo.lest ? "Lest" : "Charge")}${bouton("reps", "Reps")}</div>
    <section class="carte">${points.length ? `
      <h2>${kg ? (exo.lest ? "Lest maximal" : "Charge maximale") + " (kg)" : "Meilleure série (reps)"}</h2>
      <p class="lecture doux" aria-live="polite">Touche le graphique pour lire une séance.</p>
      ${graphique(points, unite)}
      ${points.some((p) => p.decharge) ? `<p class="doux">○ semaine allégée</p>` : ""}`
      : `<p>Aucune série validée pour cet exercice. Le graphique apparaîtra après ta première séance.</p>`}</section>
    ${hist.length ? `<section class="carte"><h2>Séances</h2>${[...hist].reverse().map((h) => `
      <div class="passee"><b>${dateLongue(h.date)}</b>${h.entree.prevu.decharge ? ` <span class="doux">allégée</span>` : ""}
      ${L.validees(h.entree).map((s) => `<div>${uneSerie(exo, s)}</div>`).join("")}</div>`).join("")}</section>` : ""}`;
}

function lireGraphe(ev) {
  const svg = $("#graphe"), pts = vue.points, r = svg.getBoundingClientRect();
  const cercles = [...svg.querySelectorAll("circle")], px = (ev.clientX - r.left) / r.width * 351;
  const ecart = (c) => Math.abs(c.getAttribute("cx") - px);
  const i = cercles.reduce((m, c, k) => ecart(c) < ecart(cercles[m]) ? k : m, 0);
  const cx = cercles[i].getAttribute("cx"), rep = $("#repere");
  rep.setAttribute("x1", cx); rep.setAttribute("x2", cx); rep.setAttribute("visibility", "visible");
  $(".lecture").textContent = `${dateCourte(pts[i].date)} : ${nb(pts[i].v)} ${vue.mesure === "charge" ? "kg" : "reps"}${pts[i].decharge ? " (allégée)" : ""}`;
}

// ---------- Écran réglages ----------
const nbSeances = (d) => d.seances.filter((s) => Object.values(s.exercices).some((e) => L.validees(e).length)).length;
const enSeances = (n) => `${n} séance${n > 1 ? "s" : ""}`;
const ecranReglages = () => `<h1>Réglages</h1>
  <section class="carte"><h2>Entraînement</h2>
    <label for="debut-cycle">Date de début du cycle</label>
    <input id="debut-cycle" type="date" value="${donnees.debutCycle ?? ""}">
    <p class="doux">${donnees.debutCycle ? `Semaine ${semaine(aujourdhui())}/8 cette semaine.` : "À choisir dans l'écran Séance."}</p>
    <label for="palier">Plus petit palier en isolation (kg)</label>
    <input id="palier" type="text" inputmode="decimal" placeholder="${nb(TYPES.isolation.palier)}" value="${donnees.palierIsolation ? nb(donnees.palierIsolation) : ""}">
    <p class="doux">Hausse proposée, et pas des boutons − / +, pour les exercices d'isolation.</p>
  </section>
  <section class="carte"><h2>Sauvegarde</h2>
    <p>${enSeances(nbSeances(donnees))} sur ce téléphone.</p>
    <button class="principal" data-action="exporter">Exporter mes données</button>
    <button class="large" data-action="importer">Importer une sauvegarde</button>
    <input id="fichier" type="file" accept=".json,application/json" hidden>
    <p id="message" role="status"></p>
  </section>`;

async function exporter() {
  const nom = `muscu-${aujourdhui()}.json`;
  const fichier = new File([JSON.stringify(donnees, null, 2)], nom, { type: "application/json" });
  // Sur iPhone, la feuille de partage permet « Enregistrer dans Fichiers ».
  if (matchMedia("(pointer: coarse)").matches && navigator.canShare?.({ files: [fichier] })) {
    try { await navigator.share({ files: [fichier] }); return; } catch (e) { if (e.name === "AbortError") return; }
  }
  const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(fichier), download: nom });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}

async function importer(fichier) {
  let message;
  try {
    const neuf = L.lireDonnees(await fichier.text());
    if (!confirm(`Remplacer les données du téléphone (${enSeances(nbSeances(donnees))}) par ce fichier (${enSeances(nbSeances(neuf))}) ?`)) return;
    if (!ecrire(CLE, neuf)) return;
    donnees = neuf;
    arreterMinuteur();
    ouvrirDuJour();
    message = `Import réussi : ${enSeances(nbSeances(neuf))}.`;
  } catch (e) { message = `Import refusé. ${e.message} Tes données n'ont pas changé.`; }
  afficher();
  $("#message").textContent = message;
}

// ---------- Minuteur : on garde l'heure de fin, donc il reste juste en arrière-plan ----------
let minuteur = null, son = null, verrou = null;
try { minuteur = JSON.parse(localStorage.getItem(CLE_MINUTEUR)); } catch { /* minuteur illisible : ignoré */ }
if (!(minuteur && Number.isFinite(minuteur.fin) && Date.now() - minuteur.fin < 600000)) minuteur = null;

function lancerMinuteur(duree, nom) {
  minuteur = { fin: Date.now() + duree * 1000, nom, sonne: false };
  ecrire(CLE_MINUTEUR, minuteur);
  garderEcran();
  dessinerMinuteur();
}
function arreterMinuteur() {
  minuteur = null;
  try { localStorage.removeItem(CLE_MINUTEUR); } catch { /* sans effet */ }
  verrou?.release(); verrou = null;
  dessinerMinuteur();
}
function preparerSon() { // iOS n'autorise le son qu'après un appui
  try {
    if (navigator.audioSession) navigator.audioSession.type = "transient"; // sans couper la musique
    son ??= new (window.AudioContext ?? window.webkitAudioContext)();
    if (son.state !== "running") son.resume().catch(() => {});
  } catch { /* pas de son : l'alerte visuelle reste */ }
}
function sonner() {
  navigator.vibrate?.([300, 150, 300]);
  if (son?.state !== "running") return;
  [0, 0.3, 0.6].forEach((t) => {
    const o = son.createOscillator(), v = son.createGain(), d = son.currentTime + t;
    o.frequency.value = 880; o.connect(v).connect(son.destination);
    v.gain.setValueAtTime(0.5, d); v.gain.exponentialRampToValueAtTime(0.001, d + 0.22);
    o.start(d); o.stop(d + 0.25);
  });
}
async function garderEcran() {
  if (verrou && !verrou.released) return;
  try {
    verrou = await navigator.wakeLock?.request("screen");
    if (!minuteur) { verrou?.release(); verrou = null; }
  } catch { verrou = null; }
}
const mmss = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

function dessinerMinuteur() {
  const el = $("#minuteur");
  document.body.classList.toggle("repos", !!minuteur);
  el.hidden = !minuteur;
  if (!minuteur) { el.innerHTML = ""; return; }
  const reste = Math.ceil((minuteur.fin - Date.now()) / 1000), fini = reste <= 0;
  if (fini && !minuteur.sonne) { minuteur.sonne = true; ecrire(CLE_MINUTEUR, minuteur); sonner(); }
  if (!el.firstChild || el.classList.contains("fini") !== fini) {
    el.classList.toggle("fini", fini);
    el.innerHTML = `<strong role="timer" aria-label="Repos"></strong>${fini
      ? `<span>Repos terminé, à toi !</span><button data-action="stop">OK</button>`
      : `<button data-action="temps" data-s="-15">−15 s</button><button data-action="temps" data-s="15">+15 s</button><button data-action="stop">Passer</button>`}`;
  }
  $("strong", el).textContent = fini ? `+${mmss(-reste)}` : mmss(reste);
}
setInterval(() => minuteur && dessinerMinuteur(), 250);

// ---------- Actions ----------
const serieActive = (e) => vue.serie ?? e.series.findIndex((s) => !s.validee);
const exoOuvert = () => exos().find((e) => e.id === vue.exo);

function changer(champ, valeur) {
  modifier(vue.exo, (e) => {
    const s = e.series[serieActive(e)];
    if (valeur === null && (s.validee || champ !== "charge")) return; // une valeur vide ne remplace jamais une vraie
    s[champ] = valeur;
    s.modifiee = true;
  });
}

const actions = {
  ecran: (d) => { vue.ecran = d.ecran; if (d.ecran === "progres") vue.graphe = vue.exo; scrollTo(0, 0); },
  commencer: () => {
    if (!$("#debut").value) return;
    donnees.debutCycle = $("#debut").value;
    enregistrer(); ouvrirDuJour();
    navigator.storage?.persist?.().catch(() => {});
  },
  jour: (d) => choisirJour(+d.jour),
  ouvrir: (d) => {
    Object.assign(vue, { exo: vue.exo === d.exo ? null : d.exo, serie: null, erreur: "" });
    afficher();
    if (vue.exo) $(`[data-exo="${vue.exo}"]`).closest(".carte").scrollIntoView({ block: "start" });
    return false;
  },
  serie: (d) => { vue.serie = +d.serie; vue.erreur = ""; },
  fermer: () => { vue.serie = null; },
  pas: (d) => {
    const input = $(`#${d.champ}`), exo = exoOuvert();
    const pas = d.champ === "charge" ? L.pasDe(exo, donnees.palierIsolation) : 1;
    const v = Math.max(0, Math.round(((lire(input.value) ?? 0) + pas * d.sens) * 100) / 100);
    input.value = nb(v);
    changer(d.champ, v);
    return false; // pas de réaffichage : les appuis rapides restent fluides
  },
  valider: () => {
    const v = {};
    for (const c of ["charge", "reps", "rir"]) v[c] = lire($(`#${c}`).value);
    vue.erreur = v.charge === null ? "Indique la charge en kg." : !v.reps ? "Indique au moins 1 répétition." : v.rir === null ? "Indique le RIR." : "";
    if (vue.erreur) return;
    modifier(vue.exo, (e, exo) => {
      const i = serieActive(e), s = e.series[i];
      const avant = s.modifiee;
      Object.assign(s, v, { validee: true });
      delete s.modifiee;
      // Charge changée à la main : on la reporte sur les séries suivantes non touchées.
      e.series.slice(i + 1).forEach((x) => { if (!x.validee && !x.modifiee && (avant || x.charge === null)) x.charge = s.charge; });
      lancerMinuteur(e.prevu.repos, exo.nom);
    });
    vue.serie = null;
    afficher();
    ($(".saisie") ?? $(".principal"))?.scrollIntoView({ block: "nearest" }); // au-dessus du minuteur
    return false;
  },
  devalider: () => { modifier(vue.exo, (e) => { e.series[vue.serie].validee = false; }); vue.serie = null; arreterMinuteur(); },
  hausse: () => modifier(vue.exo, (e, exo) => {
    const ref = reference(exo).entree;
    e.hausse = !e.hausse;
    const neuves = L.seriesInitiales(exo, e.prevu, ref, e.hausse ? L.suggestion(exo, ref, donnees.palierIsolation) : null);
    e.series = e.series.map((s, i) => s.validee ? s : neuves[i]);
  }),
  mesure: (d) => { vue.mesure = d.mesure; },
  temps: (d) => { minuteur.fin += d.s * 1000; ecrire(CLE_MINUTEUR, minuteur); dessinerMinuteur(); return false; },
  stop: () => { arreterMinuteur(); return false; },
  exporter: () => { exporter(); return false; },
  importer: () => { $("#fichier").click(); return false; },
};

function afficher() {
  $("#ecran").innerHTML = { seance: ecranSeance, progres: ecranProgres, reglages: ecranReglages }[vue.ecran]();
  document.querySelectorAll("#bas nav button").forEach((b) =>
    b.dataset.ecran === vue.ecran ? b.setAttribute("aria-current", "page") : b.removeAttribute("aria-current"));
}

document.addEventListener("click", (ev) => {
  const b = ev.target.closest("[data-action]");
  if (b && actions[b.dataset.action](b.dataset) !== false) afficher();
});
document.addEventListener("pointerup", preparerSon);
document.addEventListener("focusin", (ev) => { if (ev.target.dataset.champ && ev.target.select) ev.target.select(); });
document.addEventListener("input", (ev) => { if (ev.target.matches("input[data-champ]")) changer(ev.target.dataset.champ, lire(ev.target.value)); });
document.addEventListener("change", (ev) => {
  const t = ev.target;
  if (t.id === "choix-exo") { vue.graphe = t.value; afficher(); }
  if (t.id === "fichier" && t.files[0]) { importer(t.files[0]); t.value = ""; }
  if (t.id === "debut-cycle" && t.value) { donnees.debutCycle = t.value; enregistrer(); ouvrirDuJour(); afficher(); }
  if (t.id === "palier") { donnees.palierIsolation = lire(t.value) || null; enregistrer(); afficher(); }
});
for (const type of ["pointerdown", "pointermove"]) {
  document.addEventListener(type, (ev) => { if (ev.target.closest("#graphe")) lireGraphe(ev); });
}

// Retour dans l'appli : écran allumé pendant le repos, et séance du bon jour.
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState !== "visible") return;
  if (minuteur) { dessinerMinuteur(); garderEcran(); }
  if (vue.date !== aujourdhui() && !recente()) { ouvrirDuJour(); afficher(); }
});
// Modification dans un autre onglet : on reprend la version enregistrée.
addEventListener("storage", (ev) => { if (ev.key === CLE) { donnees = charger(); afficher(); } });

ouvrirDuJour();
afficher();
dessinerMinuteur();
if (minuteur) garderEcran();
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
