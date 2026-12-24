import test from "node:test";
import assert from "node:assert/strict";
import { PROGRAMME, CYCLE, TYPES } from "../programme.js";
import * as L from "../logique.js";

const exo = (id) => Object.values(PROGRAMME).flat().find((e) => e.id === id);
const entree = (e, semaine, series, index = 0) => ({
  nom: e.nom, hausse: false, prevu: L.prevuPour(e, index, semaine),
  series: series.map(([charge, reps, rir]) => ({ charge, reps, rir, validee: true })),
});
const seance = (date, exercices, jour = 1) => ({ id: `${date}_${jour}`, date, jour, debut: 1, maj: 1, exercices });

test("programme : identifiants uniques et champs valides", () => {
  const tous = Object.values(PROGRAMME).flat();
  assert.equal(tous.length, 31);
  assert.equal(new Set(tous.map((e) => e.id)).size, tous.length);
  for (const e of tous) {
    assert.match(e.id, /^[a-z0-9-]+$/);
    assert.ok(TYPES[e.type] && e.reps[0] <= e.reps[1] && e.repos > 0, e.id);
    for (const s of CYCLE) assert.ok(s.rir[e.rir] !== undefined, e.id);
  }
});

test("cycle : semaines, bouclage, changement d'heure", () => {
  const s = (d) => L.semaineCycle("2026-12-24", d); // jeudi : la S1 part du lundi 21
  assert.equal(s("2026-12-21"), 1);
  assert.equal(s("2026-12-27"), 1);
  assert.equal(s("2026-12-28"), 2);
  assert.equal(s("2027-02-08"), 8);
  assert.equal(s("2027-02-15"), 1);
  assert.equal(s("2026-01-01"), 1); // avant le début
  assert.equal(L.semaineCycle("2027-03-22", "2027-03-29"), 2);
});

test("cycle : séries et RIR de chaque semaine", () => {
  const [a, b, , d] = PROGRAMME[1];
  const v = (e, i, s) => { const p = L.prevuPour(e, i, s); return [p.series, p.rir]; };
  assert.deepEqual([1, 2, 3, 4, 5, 6, 7, 8].map((s) => v(a, 0, s)), [[3,3],[3,3],[4,2],[4,2],[4,2],[4,2],[4,1],[2,4]]);
  assert.deepEqual([1, 3, 5, 7, 8].map((s) => v(b, 1, s)), [[3,3],[3,2],[4,2],[4,1],[2,4]]);
  assert.deepEqual([1, 3, 5, 7, 8].map((s) => v(d, 3, s)), [[3,2],[3,2],[3,1],[3,1],[2,4]]);
});

test("suggestion : haut +2,5, bas +5, isolation plus petit palier", () => {
  const ok = (id, c, r, rir) => L.suggestion(exo(id), entree(exo(id), 1, [[c, r, rir], [c, r, rir], [c, r, rir]], 0));
  assert.deepEqual(ok("developpe-couche", 60, 8, 3), { palier: 2.5, charges: [62.5, 62.5, 62.5] });
  assert.deepEqual(ok("squat", 100, 8, 3).charges, [105, 105, 105]);
  assert.deepEqual(ok("curl-ez", 20, 10, 2).charges, [27, 27, 27]);
  assert.equal(L.suggestion(exo("curl-ez"), entree(exo("curl-ez"), 1, [[20, 10, 2], [20, 10, 2]], 3), 2).palier, 2);
  assert.equal(L.suggestion({ ...exo("curl-ez"), palier: 5 }, entree(exo("curl-ez"), 1, [[20, 10, 2], [20, 10, 2]], 3), 2).palier, 5);
});

test("suggestion : refusée si une condition manque", () => {
  const e = exo("developpe-couche");
  const non = (semaine, ...s) => assert.equal(L.suggestion(e, entree(e, semaine, s)), null);
  non(1, [60, 8, 3], [60, 8, 3], [60, 7, 3]);              // reps
  non(1, [60, 8, 3], [60, 8, 3], [60, 8, 2]);              // RIR trop bas
  non(1, [60, 8, 3], [60, 8, 3]);                          // série manquante
  non(3, [60, 8, 2], [60, 8, 2], [60, 8, 2]);              // S3 : 4 séries prévues
  non(8, [60, 8, 4], [60, 8, 4]);                          // décharge
  const x = entree(e, 1, [[60, 8, 3], [60, 8, 3], [60, 8, 3]]);
  x.series[2].validee = false;
  assert.equal(L.suggestion(e, x), null);                  // non validée
  assert.ok(L.suggestion(e, entree(e, 1, [[60, 9, 4], [60, 8, 3], [60, 8, 3]])));
});

test("dernière fois : ignore la décharge, la séance en cours et le futur", () => {
  const e = exo("developpe-couche");
  const s = [
    seance("2027-02-08", { [e.id]: entree(e, 8, [[55, 8, 4], [55, 8, 4]]) }),
    seance("2027-02-01", { [e.id]: entree(e, 7, [[60, 8, 1]]) }),
    seance("2027-02-15", { [e.id]: entree(e, 1, [[62.5, 8, 3]]) }),
  ];
  assert.equal(L.derniereFois(s, e.id, { id: "2027-02-15_1", date: "2027-02-15", debut: 1 }).date, "2027-02-01");
  assert.equal(L.derniereFois(s, e.id, { id: "x", date: "2027-01-01" }), null);
});

test("préremplissage : normal, hausse, décharge, première fois", () => {
  const e = exo("developpe-couche");
  const ref = entree(e, 1, [[60, 8, 3], [60, 8, 3], [57.5, 8, 3]]);
  const charges = (p, h) => L.seriesInitiales(e, p, ref, h).map((s) => s.charge);
  assert.deepEqual(charges(L.prevuPour(e, 0, 3)), [60, 60, 57.5, 57.5]);
  assert.deepEqual(charges(L.prevuPour(e, 0, 1), L.suggestion(e, ref)), [62.5, 62.5, 60]);
  assert.deepEqual(charges(L.prevuPour(e, 0, 8)), [55, 55]); // 54 kg, arrondi à 2,5
  assert.equal(L.seriesInitiales(e, L.prevuPour(e, 0, 1), null)[0].charge, null);
  assert.equal(L.seriesInitiales(exo("tractions"), L.prevuPour(e, 0, 1), null)[0].charge, 0);
  assert.equal(L.chargeDecharge(e, 1, 8), 0);
});

test("import : aller-retour identique, fichiers invalides refusés", () => {
  const e = exo("squat");
  const d = { ...L.donneesVides(), debutCycle: "2026-12-21", palierIsolation: 2,
    seances: [seance("2026-12-23", { squat: entree(e, 1, [[100, 8, 3]]) }, 3)] };
  assert.deepEqual(L.lireDonnees(JSON.stringify(d)), d);
  const refuse = (change) => { const c = structuredClone(d); change(c); assert.throws(() => L.lireDonnees(JSON.stringify(c))); };
  assert.throws(() => L.lireDonnees("bonjour"));
  assert.throws(() => L.lireDonnees("null"));
  refuse((c) => (c.app = "autre"));
  refuse((c) => (c.version = 99));
  refuse((c) => (c.debutCycle = "2026-13-45"));
  refuse((c) => (c.seances[0].date = "2026-02-31"));
  refuse((c) => (c.seances[0].exercices.squat.series[0].charge = "100"));
  refuse((c) => (c.seances[0].exercices.squat.series[0].charge = null));
  refuse((c) => delete c.seances[0].exercices.squat.prevu);
  refuse((c) => c.seances.push(c.seances[0]));
});
