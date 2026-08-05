# Bingo des voitures

Application web statique de bingo joué en voiture pendant les trajets. Chaque
passager ouvre le site sur son téléphone, génère une grille et coche les cases
au fil des observations.

## Contraintes

- **Angular** (version LTS courante), composants standalone, signals, pas de
  NgModule.
- **100 % statique**, hébergé sur GitHub Pages. Aucun backend, aucune base de
  données.
- **PWA obligatoire** : le jeu doit fonctionner hors ligne (tunnels, zones
  blanches). C'est le point de défaillance principal de ce type d'application.
- Routing en mode hash (`withHashLocation()`) pour éviter les 404 sur Pages.
- Mobile first, thème sombre disponible pour les trajets de nuit.
- Le code doit passer `ng lint` (ESLint + `@angular-eslint`) et
  `markdownlint` sans avertissement.
- Préférer YAML à JSON pour toute configuration.

## Architecture fonctionnelle

### Graine déterministe

Une grille n'est jamais persistée : elle est **recalculée** à partir d'une
graine courte encodée dans l'URL (`#/g/K7F2QX`).

- Graine : 6 caractères base36.
- PRNG : `mulberry32(hash32(graine + optionsSérialisées))`. Ne **jamais**
  utiliser `Math.random()`, sinon la grille cesse d'être reproductible.
- Conséquence : une grille est partageable par URL ou QR code, et rejouable à
  l'identique.

### Génération d'une grille

1. Charger `assets/criteres.yaml` au runtime (`js-yaml`), pas via
   `environment.ts`. Ajouter un critère doit être un simple commit, sans
   rebuild du bundle, et le fichier reste cacheable par le service worker.
2. Filtrer les critères selon les `tags` (options actives) et les `zones`.
3. Tirage pondéré : `poids = 6 - rarete`, en respectant les quotas par
   catégorie (remplir les `min` d'abord, puis compléter jusqu'à la taille de
   la grille).
4. Instancier les variables `{marque}`, `{couleur}`… avec le même PRNG.
   Dédupliquer sur le libellé rendu.
5. L'état des cases cochées vit dans `localStorage`, clé `grille:{graine}`,
   indépendamment de la génération : un rechargement ne perd rien.

### Options avant génération

- Taille : 3×3 (enfants, pictogrammes seuls), 4×4, 5×5 avec case centrale
  offerte.
- Poids lourds (ils ne circulent pas tout le temps).
- Zone : autoroute / nationale / ville.
- Durée du trajet, qui calibre la difficulté globale.

Pas d'option de région : elle imposerait de répéter dans le fichier les
départements et les enseignes déjà listés globalement. Les plaques sont donc
tirées dans les 95 départements, ce qui rend le critère volontairement rare.

### Score

Score par points plutôt que bingo simple : une éolienne vaut 1 point, une
dépanneuse 5. Évite que le gagnant soit celui qui a tiré la grille la plus
facile. Un **joker** par partie permet de remplacer une case jugée impossible.

Pas de classement partagé (aucun backend) : chacun annonce son score.

### Confort

- Wake Lock API pour garder l'écran allumé.
- Vibration au bingo.
- Bouton de partage de grille (URL + QR code).

## Format des critères

Fichier `src/assets/criteres.yaml` :

```yaml
---
version: 1

listes:
  marques: [Renault, Peugeot, Citroën, Dacia, Volkswagen, Toyota, Tesla]
  couleurs: [rouge, bleue, jaune, verte, blanche, grise]
  petroliers: [Total, Avia, Esso, BP, Shell, Intermarché, Leclerc]
  departements: ["29", "56", "75", "13", "59", "69"]

criteres:
  - id: voiture-marque-couleur
    modele: "Une {marque} {couleur}"
    variables:
      marque: marques
      couleur: couleurs
    categorie: voiture
    rarete: 2
    icone: "🚗"

  - id: plaque-departement
    modele: "Une plaque du {departement}"
    variables:
      departement: departements
    categorie: plaque
    rarete: 4
    icone: "🔢"

  - id: station-marque
    modele: "Une station {petrolier}"
    variables:
      petrolier: petroliers
    categorie: infrastructure
    rarete: 3
    zones: [autoroute, nationale]
    icone: "⛽"

  - id: camion-remorque-double
    modele: "Un camion avec deux remorques"
    categorie: poids-lourd
    rarete: 5
    tags: [poids-lourds]
    icone: "🚛"

  - id: eolienne
    modele: "Une éolienne"
    categorie: paysage
    rarete: 1
    icone: "🌬️"

quotas:
  voiture: {min: 4, max: 8}
  plaque: {min: 2, max: 5}
  paysage: {min: 3, max: 6}
  infrastructure: {min: 2, max: 5}
  poids-lourd: {min: 0, max: 4}
```

`rarete` va de 1 (très courant) à 5 (rare). Elle sert à la fois au poids de
tirage et au nombre de points.

## Pistes de critères

- **Véhicules** : marque, couleur, cabriolet ouvert, camping-car, auto-école,
  tracteur, dépanneuse, gendarmerie, véhicule électrique, coffre de toit,
  porte-vélos, remorque, caravane.
- **Plaques** : département précis, ancien format `1234 AB 75`, plaque
  personnalisée, plaque étrangère (D, B, CH, NL, E, PL), lettre ou chiffre
  précis, début de plaque.
- **Paysage et infrastructure** : éolienne, château d'eau, pylône THT, ferme
  solaire, clocher, radar, aire de repos, montgolfière, panneau d'une ville
  nommée, station-service d'une enseigne donnée.

## Déploiement

Workflow `.github/workflows/pages.yml` :

```yaml
---
name: Deploy Pages

on:
  push:
    branches: [main]
  workflow_dispatch:

permissions:
  contents: read
  pages: write
  id-token: write

concurrency:
  group: pages
  cancel-in-progress: true

jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 22
          cache: npm
      - run: npm ci
      - run: npm run lint
      - run: npx ng build --configuration production --base-href "/${{ github.event.repository.name }}/"
      - name: SPA fallback
        run: cp dist/bingo/browser/index.html dist/bingo/browser/404.html
      - uses: actions/upload-pages-artifact@v3
        with:
          path: dist/bingo/browser

  deploy:
    needs: build
    runs-on: ubuntu-latest
    environment:
      name: github-pages
      url: ${{ steps.deployment.outputs.page_url }}
    steps:
      - id: deployment
        uses: actions/deploy-pages@v4
```

Points d'attention :

- Le chemin de sortie est `dist/<projet>/browser` depuis le builder
  `application` d'Angular 17+. Vérifier le nom réel du projet dans
  `angular.json`.
- Activer Pages en source « GitHub Actions » dans les réglages du dépôt.
- Le `404.html` est indispensable même en routing hash, pour les accès directs
  à une sous-route.

## Développement

```sh
npm ci
npm start          # serveur de développement sur http://localhost:4200/
npm test           # tests unitaires (vitest)
npm run lint       # ESLint + @angular-eslint
npm run lint:md    # markdownlint
npm run build      # build de production dans dist/bingo/browser
```

Le service worker n'est actif qu'en build de production : pour tester le mode
hors ligne, servir `dist/bingo/browser` plutôt que `npm start`.

### Organisation du code

| Chemin | Rôle |
| --- | --- |
| `src/app/core/alea.ts` | `hash32`, `mulberry32`, tirages pondérés |
| `src/app/core/catalogue.ts` | validation du YAML chargé au runtime |
| `src/app/core/generation.service.ts` | tirage de la grille, quotas, réserve |
| `src/app/core/options.ts` | sérialisation des options (graine et URL) |
| `src/app/core/progression.service.ts` | cases cochées et joker, `localStorage` |
| `src/app/pages/accueil` | écran de configuration |
| `src/app/pages/grille` | grille, score, joker, partage |
| `src/assets/criteres.yaml` | catalogue des critères |

## Ordre de travail suggéré

1. Squelette Angular + ESLint + PWA, workflow Pages, déploiement d'une page
   vide vérifié de bout en bout.
2. Chargement et typage de `criteres.yaml`, service PRNG et hachage.
3. Service de génération de grille avec quotas, couvert par des tests
   unitaires (le déterminisme se teste bien : même graine, même grille).
4. Écran de configuration, écran de grille, persistance `localStorage`.
5. Score, joker, partage par URL et QR code.
6. Wake Lock, vibration, thème sombre.
