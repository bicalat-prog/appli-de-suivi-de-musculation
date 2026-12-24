// Parcours complet dans un vrai navigateur, à 375 px. Demande Playwright (npm run e2e).
import { createRequire } from "node:module";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { mkdirSync } from "node:fs";
import { extname, join } from "node:path";
import assert from "node:assert/strict";
const { chromium } = createRequire(import.meta.url)("playwright");

const racine = join(import.meta.dirname, ".."), captures = process.env.CAPTURES;
if (captures) mkdirSync(captures, { recursive: true });
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".webmanifest": "application/manifest+json" };
const serveur = createServer(async (q, r) => {
  const p = new URL(q.url, "http://x").pathname;
  try { const c = await readFile(join(racine, p === "/" ? "index.html" : p)); r.writeHead(200, { "content-type": types[extname(p)] ?? "text/html" }); r.end(c); }
  catch { r.writeHead(404); r.end(); }
});
await new Promise((ok) => serveur.listen(0, ok));
const url = `http://localhost:${serveur.address().port}/`;

const nav = await chromium.launch();
const contexte = (o = {}) => nav.newContext({ viewport: { width: 375, height: 667 }, deviceScaleFactor: 2, locale: "fr-FR", timezoneId: "Europe/Paris", ...o });
const ctx = await contexte();
ctx.setDefaultTimeout(5000);
const page = await ctx.newPage();
const erreurs = [];
page.on("pageerror", (e) => erreurs.push(e.message));
page.on("console", (m) => m.type() === "error" && erreurs.push(m.text()));
const etape = async (nom, f) => { await f(); console.log("ok -", nom); };
const photo = async (n, p = page) => captures && p.screenshot({ path: join(captures, n + ".png") });
const bouton = (n, o) => page.getByRole("button", { name: n, ...o });
const stock = () => page.evaluate(() => JSON.parse(localStorage.getItem("muscu.donnees")));
const minuteur = () => page.locator("#minuteur strong").textContent();
// À une seconde près : l'horloge avance aussi pendant le test.
const proche = async (attendu) => {
  const [m, s] = (await minuteur()).split(":").map(Number);
  assert.ok(Math.abs(m * 60 + s - attendu) <= 1, `minuteur à ${m}:${s}, attendu ${attendu} s`);
};
const sansDebord = async () => {
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= 375), "défilement horizontal");
  const petits = await page.locator("button:visible").evaluateAll((bs) => bs.filter((b) => b.offsetHeight < 44).map((b) => b.textContent));
  assert.deepEqual(petits, []);
};

try {
  await page.clock.install({ time: new Date("2026-12-28T18:00:00+01:00") }); // un lundi
  await page.goto(url);

  await etape("premier lancement, puis séance du jour", async () => {
    await photo("1-debut");
    await bouton("Commencer").click();
    assert.equal(await page.locator("h1").textContent(), "Lundi");
    assert.equal(await page.locator(".carte").count(), 5);
    assert.match(await page.locator(".prevu").textContent(), /3 × 5-8 · RIR 3 · repos 3 min/);
    await sansDebord(); await photo("2-seance");
  });

  await etape("charge vide refusée", async () => {
    await bouton("Valider la série").click();
    await page.getByText("Indique la charge en kg.").waitFor();
    assert.equal(await page.locator("#minuteur").isVisible(), false);
  });

  await etape("saisie non validée retrouvée après rechargement", async () => {
    await page.fill("#charge", "60");
    await bouton("Augmenter : Reps").click(); // 6
    await page.reload();
    assert.equal(await page.inputValue("#charge"), "60");
    assert.equal(await page.inputValue("#reps"), "6");
  });

  await etape("minuteur : départ, réglage, rechargement, fin, arrêt", async () => {
    await page.fill("#reps", "8");
    await bouton("Valider la série").click();
    await proche(180);
    assert.equal(await page.inputValue("#charge"), "60"); // reportée sur la série 2
    const cadre = await bouton("Valider la série").boundingBox(), barre = await page.locator("#bas").boundingBox();
    assert.ok(cadre.y + cadre.height <= barre.y, "le minuteur cache le bouton Valider");
    await sansDebord(); await photo("3-minuteur");
    await page.clock.runFor(30000);
    await proche(150);
    await bouton("+15 s").click(); await proche(165);
    await bouton("−15 s").click(); await proche(150);
    await page.reload();
    await proche(150);
    await page.clock.fastForward(150000); // comme un passage en arrière-plan
    await page.getByText("Repos terminé, à toi !").waitFor();
    await photo("4-repos-fini");
    await bouton("OK").click();
    assert.equal(await page.locator("#minuteur").isVisible(), false);
  });

  await etape("séance complète, puis rechargement", async () => {
    for (const reps of ["8", "8"]) { await page.fill("#reps", reps); await bouton("Valider la série").click(); }
    assert.match(await page.locator("[data-test=prochaine]").textContent(), /Prochaine fois : 62,5 kg/);
    await photo("5-exercice-fini");
    for (let garde = 0; garde < 40; garde++) {
      const suite = bouton(/^Suivant :/);
      if (await suite.count()) { await suite.click(); await page.fill("#charge", "12"); }
      if (!(await bouton("Valider la série").count())) break;
      await bouton("Valider la série").click();
    }
    await page.getByText("Séance terminée, bravo !").waitFor();
    const avant = await stock();
    await page.reload();
    assert.deepEqual(await stock(), avant);
    assert.deepEqual(await page.locator(".compte").allTextContents(), ["✓ 3/3", "✓ 3/3", "✓ 2/2", "✓ 3/3", "✓ 2/2"]);
  });

  await etape("correction et annulation d'une série validée", async () => {
    await bouton(/^Développé incliné/).click();
    await bouton(/Série 2/).click();
    await page.fill("#charge", ""); // vide : l'ancienne valeur est conservée
    assert.equal((await stock()).seances[0].exercices["developpe-incline-halteres"].series[1].charge, 12);
    await page.fill("#charge", "14,5");
    await bouton("Terminé").click();
    assert.equal((await stock()).seances[0].exercices["developpe-incline-halteres"].series[1].charge, 14.5);
    await bouton(/Série 2/).click();
    await bouton("Annuler cette série").click();
    assert.equal(await page.locator(".compte").nth(1).textContent(), "2/3");
    await bouton("Valider la série").click();
  });

  await etape("après minuit : la séance en cours reste ouverte", async () => {
    await page.clock.setFixedTime(new Date("2026-12-28T23:50:00+01:00"));
    await bouton(/Série 2/).click(); await page.fill("#rir", "3"); await bouton("Terminé").click();
    await page.clock.setFixedTime(new Date("2026-12-29T00:20:00+01:00"));
    await page.reload();
    assert.equal(await page.locator("h1").textContent(), "Lundi");
    assert.equal(await page.locator(".compte").first().textContent(), "✓ 3/3");
    await page.clock.setFixedTime(new Date("2026-12-29T12:00:00+01:00"));
    await page.reload();
    assert.equal(await page.locator("h1").textContent(), "Mardi");
  });

  await etape("semaine suivante : dernières perfs et hausse", async () => {
    await page.clock.setFixedTime(new Date("2027-01-04T18:00:00+01:00"));
    await page.reload();
    await page.getByText(/Dernière fois \(28 déc/).waitFor();
    assert.match(await page.locator("[data-test=hausse]").textContent(), /62,5 kg/);
    assert.equal(await page.inputValue("#charge"), "60"); // rien n'est imposé
    await photo("6-hausse");
    await bouton("Appliquer la hausse").click();
    assert.equal(await page.inputValue("#charge"), "62,5");
    await bouton("Revenir à l'ancienne charge").click();
    assert.equal(await page.inputValue("#charge"), "60");
    await bouton("Appliquer la hausse").click();
    await page.reload();
    assert.equal(await page.inputValue("#charge"), "62,5");
    await bouton("Valider la série").click();
  });

  await etape("jour de repos et rattrapage", async () => {
    await page.clock.setFixedTime(new Date("2027-01-10T10:00:00+01:00"));
    await page.reload();
    await page.getByRole("heading", { name: "Repos" }).waitFor();
    await bouton("Mardi").click();
    await page.getByLabel(/^Lest/).waitFor();
    assert.equal(await page.inputValue("#charge"), "0");
  });

  await etape("semaine allégée : moitié des séries, charges réduites", async () => {
    await page.clock.setFixedTime(new Date("2027-02-15T18:00:00+01:00"));
    await page.reload();
    assert.match(await page.locator(".prevu").textContent(), /2 × 5-8 · RIR 4/);
    assert.equal(await page.inputValue("#charge"), "57.5".replace(".", ",")); // 62,5 - 10 %
    assert.equal(await page.locator("[data-test=hausse]").count(), 0);
    await bouton("Valider la série").click(); await bouton("Valider la série").click();
  });

  await etape("graphique", async () => {
    await bouton("Progrès").click();
    assert.equal(await page.locator("#graphe circle").count(), 3);
    await page.locator("#graphe").click({ position: { x: 45, y: 100 } });
    assert.match(await page.locator(".lecture").textContent(), /28 déc.* : 60 kg/);
    await sansDebord(); await photo("7-progres");
    await bouton("Reps", { exact: true }).click();
    assert.match(await page.locator(".carte h2").first().textContent(), /reps/);
    await page.selectOption("#choix-exo", "squat");
    await page.getByText(/Aucune série validée/).waitFor();
  });

  let sauvegarde;
  await etape("export JSON", async () => {
    await bouton("Réglages").click();
    await sansDebord(); await photo("8-reglages");
    const [d] = await Promise.all([page.waitForEvent("download"), bouton("Exporter mes données").click()]);
    assert.equal(d.suggestedFilename(), "muscu-2027-02-15.json");
    sauvegarde = await readFile(await d.path());
    assert.deepEqual(JSON.parse(sauvegarde), await stock());
  });

  await etape("import : fichier refusé, annulé, puis accepté sur un appareil vierge", async () => {
    const ctx2 = await contexte(), p2 = await ctx2.newPage();
    await p2.goto(url);
    await p2.getByRole("button", { name: "Réglages" }).click();
    const envoyer = (contenu) => p2.setInputFiles("#fichier", { name: "s.json", mimeType: "application/json", buffer: Buffer.from(contenu) });
    await envoyer("{}");
    await p2.getByText(/Import refusé/).waitFor();
    p2.once("dialog", (d) => d.dismiss());
    await envoyer(sauvegarde);
    await p2.waitForTimeout(300);
    assert.equal(await p2.evaluate(() => localStorage.getItem("muscu.donnees")), null);
    p2.once("dialog", (d) => d.accept());
    await envoyer(sauvegarde);
    await p2.getByText("Import réussi : 3 séances.").waitFor();
    await p2.reload();
    assert.deepEqual(await p2.evaluate(() => JSON.parse(localStorage.getItem("muscu.donnees"))), JSON.parse(sauvegarde));
    await ctx2.close();
  });

  await etape("palier d'isolation réglable", async () => {
    await page.fill("#palier", "2,5"); await page.locator("#palier").blur();
    assert.equal((await stock()).palierIsolation, 2.5);
  });

  await etape("hors ligne, serveur coupé", async () => {
    await page.evaluate(() => navigator.serviceWorker.ready);
    serveur.closeAllConnections(); await new Promise((ok) => serveur.close(ok));
    await page.reload();
    assert.equal(await page.locator("h1").textContent(), "Lundi");
    await bouton("Valider la série").click();
    assert.equal(await page.locator("#minuteur").isVisible(), true);
  });

  assert.deepEqual(erreurs.filter((e) => !/Failed to load resource|ERR_CONNECTION/.test(e)), []);
  console.log("Parcours complet réussi.");
} catch (e) {
  await photo("echec"); console.error(e, erreurs); process.exitCode = 1;
} finally { await nav.close(); serveur.close(); }
