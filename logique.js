// Règles de calcul, sans affichage ni stockage.
import { TYPES, CYCLE } from "./programme.js";

export const VERSION = 1;
const JOUR_MS = 86400000;

// ---------- Dates (texte "AAAA-MM-JJ", heure locale) ----------
export const dateTexte = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
// Numéro de jour absolu, insensible au changement d'heure.
export const numeroJour = (t) => Date.parse(t + "T00:00:00Z") / JOUR_MS;
export const jourSemaine = (t) => new Date(t + "T00:00:00Z").getUTCDay();
const lundiDe = (t) => numeroJour(t) - ((jourSemaine(t) + 6) % 7);

export function semaineCycle(debut, date) {
  const ecoulees = Math.floor((numeroJour(date) - lundiDe(debut)) / 7);
  return ecoulees < 0 ? 1 : (ecoulees % CYCLE.length) + 1;
}

// ---------- Prévu ----------
export function prevuPour(exo, index, semaine) {
  const s = CYCLE[semaine - 1];
  let series = exo.series + (s.enPlus[index] ?? 0);
  if (s.decharge) series = Math.ceil(series * s.decharge.series);
  return {
    semaine, series, reps: [...exo.reps], repos: exo.repos,
    rir: s.rir[exo.rir] ?? exo.rir, decharge: !!s.decharge,
  };
}

export const palierDe = (exo, palierIsolation) =>
  exo.palier ?? (exo.type === "isolation" && palierIsolation ? palierIsolation : TYPES[exo.type].palier);
export const pasDe = (exo, palierIsolation) =>
  exo.type === "isolation" ? palierDe(exo, palierIsolation) : TYPES[exo.type].pas;

const arrondi = (n) => Math.round(n * 100) / 100;

// ---------- Historique ----------
export const validees = (entree) => (entree?.series ?? []).filter((s) => s.validee);

// Séances où l'exercice a été fait, de la plus ancienne à la plus récente.
export function historique(seances, exoId) {
  return seances
    .filter((s) => validees(s.exercices[exoId]).length)
    .sort((a, b) => a.date.localeCompare(b.date) || a.debut - b.debut)
    .map((s) => ({ id: s.id, date: s.date, debut: s.debut, entree: s.exercices[exoId] }));
}

// Dernière séance normale (hors décharge) avant la séance affichée.
export function derniereFois(seances, exoId, courante) {
  return historique(seances, exoId).filter((h) =>
    h.id !== courante.id && !h.entree.prevu.decharge &&
    (h.date < courante.date || (h.date === courante.date && h.debut < (courante.debut ?? Infinity)))
  ).at(-1) ?? null;
}

// ---------- Suggestion de hausse ----------
// null, ou { palier, charges } : une nouvelle charge par série réalisée.
export function suggestion(exo, entree, palierIsolation) {
  if (!entree || entree.prevu.decharge) return null;
  const faites = validees(entree);
  const { series, reps, rir } = entree.prevu;
  if (faites.length < series) return null;
  if (!faites.every((s) => s.reps >= reps[1] && s.rir >= rir)) return null;
  const palier = palierDe(exo, palierIsolation);
  return { palier, charges: faites.map((s) => arrondi(s.charge + palier)) };
}

export function chargeDecharge(exo, charge, semaine) {
  const { pas } = TYPES[exo.type];
  const cible = charge * CYCLE[semaine - 1].decharge.charges;
  return Math.min(charge, arrondi(Math.round(cible / pas) * pas));
}

// Valeurs préremplies. `hausse` : résultat de suggestion() si elle est acceptée.
export function seriesInitiales(exo, prevu, reference, hausse = null) {
  const avant = validees(reference);
  return Array.from({ length: prevu.series }, (_, i) => {
    const s = avant[Math.min(i, avant.length - 1)];
    let charge = s ? s.charge : exo.lest ? 0 : null;
    let reps = s ? s.reps : prevu.reps[0];
    if (hausse) {
      charge = hausse.charges[Math.min(i, hausse.charges.length - 1)];
      reps = prevu.reps[0];
    } else if (s && prevu.decharge) {
      charge = chargeDecharge(exo, s.charge, prevu.semaine);
    }
    return { charge, reps, rir: prevu.rir, validee: false };
  });
}

// ---------- Données ----------
export const donneesVides = () => ({ app: "muscu", version: VERSION, debutCycle: null, palierIsolation: null, seances: [] });

// Vérifie un fichier importé et n'en garde que les champs connus. Lève une erreur sinon.
export function lireDonnees(texte) {
  let d;
  try { d = JSON.parse(texte); } catch { throw new Error("Ce fichier n'est pas du JSON valide."); }
  if (d?.app !== "muscu" || !Array.isArray(d.seances)) throw new Error("Ce fichier ne vient pas de cette appli.");
  if (d.version !== VERSION) throw new Error("Version de fichier non reconnue.");

  const exige = (ok, quoi) => { if (!ok) throw new Error(`Fichier abîmé : ${quoi}.`); };
  const nombre = (n) => typeof n === "number" && Number.isFinite(n) && n >= 0;
  const date = (t) => typeof t === "string" && /^\d{4}-\d{2}-\d{2}$/.test(t) &&
    Number.isFinite(numeroJour(t)) && new Date(t + "T00:00:00Z").toISOString().startsWith(t);

  exige(d.debutCycle == null || date(d.debutCycle), "début du cycle");
  exige(d.palierIsolation == null || (nombre(d.palierIsolation) && d.palierIsolation > 0), "palier");
  const vus = new Set();
  const seances = d.seances.map((s) => {
    exige(s && date(s.date) && Number.isInteger(s.jour) && s.jour >= 0 && s.jour <= 6, "date de séance");
    exige(nombre(s.debut) && nombre(s.maj) && s.exercices && typeof s.exercices === "object", `séance du ${s.date}`);
    const id = `${s.date}_${s.jour}`;
    exige(!vus.has(id), `séance du ${s.date} en double`);
    vus.add(id);
    const exercices = {};
    for (const [cle, e] of Object.entries(s.exercices)) {
      const p = e?.prevu;
      exige(/^[a-z0-9-]+$/i.test(cle) && typeof e?.nom === "string" && Array.isArray(e.series), `exercice du ${s.date}`);
      exige(p && nombre(p.series) && nombre(p.rir) && nombre(p.repos) && Array.isArray(p.reps) &&
        p.reps.length === 2 && p.reps.every(nombre) && Number.isInteger(p.semaine), `prévu de « ${e.nom} »`);
      exercices[cle] = {
        nom: e.nom, hausse: !!e.hausse,
        prevu: { semaine: p.semaine, series: p.series, reps: [...p.reps], repos: p.repos, rir: p.rir, decharge: !!p.decharge },
        series: e.series.map((x) => {
          exige(x && (nombre(x.charge) || (x.charge === null && !x.validee)) && nombre(x.reps) && nombre(x.rir), `série de « ${e.nom} »`);
          return { charge: x.charge, reps: x.reps, rir: x.rir, validee: !!x.validee, ...(x.modifiee && { modifiee: true }) };
        }),
      };
    }
    return { id, date: s.date, jour: s.jour, debut: s.debut, maj: s.maj, exercices };
  });
  return { ...donneesVides(), debutCycle: d.debutCycle ?? null, palierIsolation: d.palierIsolation ?? null, seances };
}
