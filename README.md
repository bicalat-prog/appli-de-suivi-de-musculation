# Muscu

Suivi de musculation en français, pour le téléphone. Fonctionne hors ligne, sans compte ni serveur.
Tes données restent dans le navigateur de ton téléphone.

## Lancer l'appli sur un ordinateur

Ouvrir `index.html` par un double-clic ne marche pas : il faut un petit serveur local.

```
git clone https://github.com/bicalat-prog/appli-de-suivi-de-musculation.git
cd appli-de-suivi-de-musculation
python3 -m http.server 8000
```

Puis ouvre http://localhost:8000.

## La mettre sur ton iPhone

L'installation hors ligne demande une adresse HTTPS. GitHub Pages en donne une gratuitement.
Le code est public, pas tes séances.

1. Dans ce dépôt sur GitHub : **Settings > Pages**, choisis **Deploy from a branch**,
   la branche `main`, le dossier `/ (root)`, puis **Save**.
2. Au bout de quelques minutes, ouvre dans **Safari** sur l'iPhone :
   https://bicalat-prog.github.io/appli-de-suivi-de-musculation/
3. Bouton **Partager > Sur l'écran d'accueil > Ajouter**.
4. Ouvre l'appli **depuis sa nouvelle icône**, une fois avec du réseau. Ensuite, elle marche hors ligne.

**Commence tes séances dans l'appli installée, pas dans Safari** : sur iPhone, les deux ont des données séparées.
Si tu as commencé dans Safari, exporte puis importe dans l'appli installée.

Sur Android : même adresse dans Chrome, puis menu **⋮ > Installer l'application**.

## Utilisation

- La séance du jour s'ouvre seule. Les lettres en haut servent à rattraper un autre jour.
- Règle charge, reps et RIR, puis **Valider la série** : le repos démarre.
- Pour corriger une série validée, touche-la.
- **Hausse** : proposée si toutes les séries prévues atteignent le haut de la fourchette, avec un RIR au moins égal au prévu.
  Rien ne change tant que tu ne touches pas « Appliquer la hausse ».
- **Semaine 8** : moitié des séries, charges à -10 % de ta dernière séance normale, arrondies (à 2,5 kg, ou 1 kg en isolation).
  Elle ne sert pas de référence pour la suite. Le cycle repart ensuite en semaine 1.
- **Plus petit palier en isolation** : 7 kg par défaut, à changer dans Réglages.

## Minuteur sur iPhone

- Le temps reste juste même si tu quittes l'appli, et l'écran reste allumé pendant le repos si iOS le permet.
- Écran verrouillé ou appli en arrière-plan, **aucune sonnerie n'est garantie** : iOS met l'appli en pause.
- L'iPhone ne vibre pas depuis une appli web, et le mode silencieux peut couper le son. L'alerte visuelle reste.

## Sauvegarder

Chaque saisie est enregistrée aussitôt. Mais **supprimer l'appli ou effacer les données du site efface tout**.
Exporte régulièrement : **Réglages > Exporter mes données**, puis « Enregistrer dans Fichiers ».
L'import **remplace** les données du téléphone, après confirmation.

## Modifier le programme

Tout est dans `programme.js`, commenté : exercices, séries, reps, repos, RIR, paliers et cycle.
Garde l'`id` d'un exercice pour garder son historique.
Remplace ensuite le fichier sur GitHub et ouvre l'appli **deux fois** avec du réseau :
la première télécharge la nouvelle version, la seconde l'affiche.

## Tests

```
npm test       # calculs : cycle, suggestions, import (Node 20.11+)
npm run e2e    # parcours complet dans un navigateur (demande Playwright)
```
