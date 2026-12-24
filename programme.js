// ============================================================
//  TON PROGRAMME : le seul fichier à modifier pour le changer.
// ============================================================
//
// Un exercice :
//   id      nom interne UNIQUE (lettres, chiffres, tirets). Ne le change pas :
//           c'est lui qui relie l'exercice à ton historique.
//   nom     texte affiché (modifiable sans risque)
//   series  nombre de séries en semaine 1
//   reps    [bas, haut] de la fourchette
//   repos   en secondes
//   rir     RIR prévu en semaine 1 (2 ou 3, voir CYCLE plus bas)
//   type    "haut", "bas" ou "isolation" : fixe la hausse de charge proposée
// Facultatif :
//   palier  hausse propre à cet exercice, en kg (ex. palier: 5)
//   lest    true = poids du corps, on note seulement le lest ajouté
//   note    précision affichée (ex. "par jambe")

// palier : hausse proposée. pas : boutons − / + et arrondi en décharge
// (en isolation, les boutons − / + suivent le palier).
export const TYPES = {
  haut:      { palier: 2.5, pas: 2.5 },
  bas:       { palier: 5,   pas: 2.5 },
  isolation: { palier: 7,   pas: 1 }, // palier réglable aussi dans l'appli ; pas = arrondi en décharge
};

// 1 = lundi ... 6 = samedi, 0 = dimanche. Un jour absent = repos.
export const PROGRAMME = {
  1: [
    { id: "developpe-couche", nom: "Développé couché", series: 3, reps: [5, 8], repos: 180, rir: 3, type: "haut" },
    { id: "developpe-incline-halteres", nom: "Développé incliné haltères", series: 3, reps: [6, 8], repos: 150, rir: 3, type: "haut", note: "charge par haltère" },
    { id: "developpe-epaules-halteres", nom: "Développé épaules haltères", series: 2, reps: [6, 8], repos: 120, rir: 3, type: "haut", note: "charge par haltère" },
    { id: "elevations-laterales-halteres", nom: "Élévations latérales haltères", series: 3, reps: [10, 12], repos: 90, rir: 2, type: "isolation", note: "charge par haltère" },
    { id: "extension-triceps-barre", nom: "Extension triceps barre", series: 2, reps: [8, 10], repos: 90, rir: 2, type: "isolation" },
  ],
  2: [
    { id: "tractions", nom: "Tractions", series: 3, reps: [6, 8], repos: 180, rir: 3, type: "haut", lest: true },
    { id: "rowing-poitrine-appuyee", nom: "Rowing poitrine appuyée", series: 3, reps: [6, 8], repos: 150, rir: 3, type: "haut" },
    { id: "oiseau-machine", nom: "Oiseau machine", series: 2, reps: [10, 12], repos: 90, rir: 2, type: "isolation" },
    { id: "curl-ez", nom: "Curl EZ", series: 2, reps: [8, 10], repos: 90, rir: 2, type: "isolation" },
    { id: "curl-marteau", nom: "Curl marteau", series: 2, reps: [8, 10], repos: 90, rir: 2, type: "isolation", note: "charge par haltère" },
  ],
  3: [
    { id: "squat", nom: "Squat", series: 3, reps: [5, 8], repos: 180, rir: 3, type: "bas" },
    { id: "souleve-de-terre-roumain", nom: "Soulevé de terre roumain", series: 3, reps: [6, 8], repos: 180, rir: 3, type: "bas" },
    { id: "leg-extension", nom: "Leg extension", series: 2, reps: [8, 10], repos: 90, rir: 2, type: "isolation" },
    { id: "leg-curl-assis", nom: "Leg curl assis", series: 3, reps: [8, 10], repos: 90, rir: 2, type: "isolation" },
    { id: "mollets-debout", nom: "Mollets debout", series: 3, reps: [8, 10], repos: 90, rir: 2, type: "isolation" },
    { id: "crunch-poulie", nom: "Crunch poulie", series: 3, reps: [10, 12], repos: 60, rir: 2, type: "isolation" },
  ],
  4: [
    { id: "developpe-machine", nom: "Développé machine", series: 3, reps: [10, 12], repos: 120, rir: 3, type: "haut" },
    { id: "ecarte-poulie", nom: "Écarté poulie", series: 2, reps: [12, 15], repos: 90, rir: 2, type: "isolation" },
    { id: "elevations-laterales-poulie", nom: "Élévations latérales poulie", series: 3, reps: [12, 15], repos: 75, rir: 2, type: "isolation" },
    { id: "extension-triceps-dessus-tete", nom: "Extension triceps au-dessus de la tête", series: 2, reps: [10, 12], repos: 90, rir: 2, type: "isolation" },
    { id: "extension-triceps-corde", nom: "Extension triceps corde", series: 2, reps: [12, 15], repos: 60, rir: 2, type: "isolation" },
  ],
  5: [
    { id: "tirage-prise-neutre", nom: "Tirage prise neutre", series: 2, reps: [10, 12], repos: 120, rir: 3, type: "haut" },
    { id: "rowing-poulie-basse", nom: "Rowing poulie basse", series: 2, reps: [10, 12], repos: 120, rir: 3, type: "haut" },
    { id: "pull-over-poulie", nom: "Pull-over poulie", series: 2, reps: [12, 15], repos: 90, rir: 2, type: "isolation" },
    { id: "face-pull", nom: "Face pull", series: 3, reps: [12, 15], repos: 75, rir: 2, type: "isolation" },
    { id: "curl-incline", nom: "Curl incliné", series: 2, reps: [10, 12], repos: 90, rir: 2, type: "isolation", note: "charge par haltère" },
  ],
  6: [
    { id: "presse", nom: "Presse", series: 3, reps: [10, 12], repos: 150, rir: 3, type: "bas" },
    { id: "squat-bulgare", nom: "Squat bulgare", series: 2, reps: [10, 12], repos: 120, rir: 3, type: "bas", note: "reps par jambe, charge par haltère" },
    { id: "leg-curl-allonge", nom: "Leg curl allongé", series: 3, reps: [10, 12], repos: 90, rir: 2, type: "isolation" },
    { id: "mollets-assis", nom: "Mollets assis", series: 3, reps: [12, 15], repos: 60, rir: 2, type: "isolation" },
    { id: "releves-de-jambes", nom: "Relevés de jambes", series: 3, reps: [10, 15], repos: 60, rir: 2, type: "isolation", lest: true },
  ],
};

// Une ligne par semaine.
//   enPlus  séries ajoutées à l'exercice 1, à l'exercice 2, etc.
//   rir     { RIR du programme: RIR de la semaine }
//   decharge  semaine allégée : part des séries et part des charges
export const CYCLE = [
  { enPlus: [],     rir: { 3: 3, 2: 2 } },
  { enPlus: [],     rir: { 3: 3, 2: 2 } },
  { enPlus: [1],    rir: { 3: 2, 2: 2 } },
  { enPlus: [1],    rir: { 3: 2, 2: 2 } },
  { enPlus: [1, 1], rir: { 3: 2, 2: 1 } },
  { enPlus: [1, 1], rir: { 3: 2, 2: 1 } },
  { enPlus: [1, 1], rir: { 3: 1, 2: 1 } },
  { enPlus: [],     rir: { 3: 4, 2: 4 }, decharge: { series: 0.5, charges: 0.9 } },
];
