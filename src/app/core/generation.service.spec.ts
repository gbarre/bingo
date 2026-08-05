import { load } from 'js-yaml';
import { beforeEach, describe, expect, it } from 'vitest';

import { analyserCatalogue } from './catalogue';
import { ErreurGeneration, GenerationService } from './generation.service';
import { Catalogue, OptionsPartie, TOUTES } from './models';
import { OPTIONS_PAR_DEFAUT } from './options';

const YAML = `
version: 1
listes:
  marques: [Renault, Peugeot, Citroën, Dacia, Volkswagen, Toyota]
  couleurs: [rouge, bleue, jaune, verte, blanche, grise]
  departements: ["29", "56", "75", "13", "59", "69", "33", "44"]
  pays: [D, B, CH, NL, E]
  petroliers: [Total, Avia, Esso, BP, Shell]
regions:
  bretagne:
    nom: Bretagne
    listes:
      departements: ["22", "29", "35", "56", "44"]
criteres:
  - id: voiture-marque-couleur
    modele: "Une {marque} {couleur}"
    variables: {marque: marques, couleur: couleurs}
    categorie: voiture
    rarete: 2
    icone: "🚗"
  - id: depanneuse
    modele: "Une dépanneuse"
    categorie: voiture
    rarete: 5
    icone: "🛻"
  - id: camping-car
    modele: "Un camping-car"
    categorie: voiture
    rarete: 3
    icone: "🚐"
  - id: moto
    modele: "Une moto"
    categorie: voiture
    rarete: 2
    icone: "🏍️"
  - id: auto-ecole
    modele: "Une voiture auto-école"
    categorie: voiture
    rarete: 3
    zones: [nationale, ville]
    icone: "🔰"
  - id: plaque-departement
    modele: "Une plaque du {departement}"
    variables: {departement: departements}
    categorie: plaque
    rarete: 4
    icone: "🔢"
  - id: plaque-etrangere
    modele: "Une plaque étrangère ({pays})"
    variables: {pays: pays}
    categorie: plaque
    rarete: 4
    icone: "🌍"
  - id: station-marque
    modele: "Une station {petrolier}"
    variables: {petrolier: petroliers}
    categorie: infrastructure
    rarete: 3
    zones: [autoroute, nationale]
    icone: "⛽"
  - id: radar
    modele: "Un radar fixe"
    categorie: infrastructure
    rarete: 3
    icone: "📷"
  - id: peage
    modele: "Un péage"
    categorie: infrastructure
    rarete: 3
    zones: [autoroute]
    icone: "🎫"
  - id: chantier
    modele: "Un chantier avec des cônes"
    categorie: infrastructure
    rarete: 2
    icone: "🚧"
  - id: camion-remorque-double
    modele: "Un camion avec deux remorques"
    categorie: poids-lourd
    rarete: 5
    tags: [poids-lourds]
    icone: "🚛"
  - id: camion-citerne
    modele: "Un camion-citerne"
    categorie: poids-lourd
    rarete: 3
    tags: [poids-lourds]
    icone: "🛢️"
  - id: eolienne
    modele: "Une éolienne"
    categorie: paysage
    rarete: 1
    icone: "🌬️"
  - id: chateau-eau
    modele: "Un château d'eau"
    categorie: paysage
    rarete: 2
    icone: "🗼"
  - id: pylone
    modele: "Un pylône très haute tension"
    categorie: paysage
    rarete: 1
    icone: "⚡"
  - id: clocher
    modele: "Un clocher d'église"
    categorie: paysage
    rarete: 2
    zones: [nationale, ville]
    icone: "⛪"
  - id: montgolfiere
    modele: "Une montgolfière"
    categorie: paysage
    rarete: 5
    icone: "🎈"
  - id: pont
    modele: "Un pont au-dessus de la route"
    categorie: paysage
    rarete: 1
    zones: [autoroute, nationale]
    icone: "🌉"
quotas:
  voiture: {min: 2, max: 8}
  plaque: {min: 2, max: 5}
  paysage: {min: 2, max: 6}
  infrastructure: {min: 1, max: 5}
  poids-lourd: {min: 0, max: 4}
`;

const OPTIONS: OptionsPartie = { ...OPTIONS_PAR_DEFAUT, taille: 4, dureeMinutes: 180 };

describe('GenerationService', () => {
  let catalogue: Catalogue;
  let service: GenerationService;

  beforeEach(() => {
    catalogue = analyserCatalogue(load(YAML));
    service = new GenerationService();
  });

  it('redonne exactement la même grille pour une même graine', () => {
    const premiere = service.genererGrille(catalogue, 'k7f2qx', OPTIONS);
    const seconde = service.genererGrille(catalogue, 'k7f2qx', OPTIONS);
    expect(seconde.cases).toEqual(premiere.cases);
    expect(seconde.reserve).toEqual(premiere.reserve);
  });

  it('donne une grille différente pour une autre graine', () => {
    const premiere = service.genererGrille(catalogue, 'k7f2qx', OPTIONS);
    const seconde = service.genererGrille(catalogue, 'a1b2c3', OPTIONS);
    expect(seconde.cases).not.toEqual(premiere.cases);
  });

  it('change de grille quand les options changent, à graine égale', () => {
    const avec = service.genererGrille(catalogue, 'k7f2qx', OPTIONS);
    const sans = service.genererGrille(catalogue, 'k7f2qx', { ...OPTIONS, poidsLourds: false });
    expect(sans.cases).not.toEqual(avec.cases);
  });

  it('remplit la grille sans doublon de libellé', () => {
    const grille = service.genererGrille(catalogue, 'k7f2qx', OPTIONS);
    const libelles = grille.cases.map((caseGrille) => caseGrille.libelle);
    expect(libelles).toHaveLength(16);
    expect(new Set(libelles).size).toBe(16);
  });

  it('offre la case centrale des grilles 5×5', () => {
    const grille = service.genererGrille(catalogue, 'k7f2qx', { ...OPTIONS, taille: 5 });
    expect(grille.cases).toHaveLength(25);
    expect(grille.cases[12].offerte).toBe(true);
    expect(grille.cases.filter((caseGrille) => caseGrille.offerte)).toHaveLength(1);
  });

  it('respecte les minimums et maximums par catégorie', () => {
    const grille = service.genererGrille(catalogue, 'zzz999', OPTIONS);
    const parCategorie = new Map<string, number>();
    for (const caseGrille of grille.cases) {
      parCategorie.set(caseGrille.categorie, (parCategorie.get(caseGrille.categorie) ?? 0) + 1);
    }
    for (const [categorie, quota] of Object.entries(catalogue.quotas)) {
      const compte = parCategorie.get(categorie) ?? 0;
      expect(compte).toBeGreaterThanOrEqual(quota.min);
      expect(compte).toBeLessThanOrEqual(quota.max);
    }
  });

  it('écarte les poids lourds quand l’option est désactivée', () => {
    const grille = service.genererGrille(catalogue, 'k7f2qx', { ...OPTIONS, poidsLourds: false });
    expect(grille.cases.every((caseGrille) => caseGrille.categorie !== 'poids-lourd')).toBe(true);
  });

  it('écarte les critères hors zone', () => {
    const grille = service.genererGrille(catalogue, 'k7f2qx', { ...OPTIONS, zone: 'ville' });
    expect(grille.cases.every((caseGrille) => caseGrille.critereId !== 'station-marque')).toBe(
      true,
    );
  });

  it('écarte les critères trop rares sur un trajet court', () => {
    const grille = service.genererGrille(catalogue, 'k7f2qx', {
      ...OPTIONS,
      taille: 3,
      dureeMinutes: 30,
    });
    expect(grille.cases.every((caseGrille) => caseGrille.points <= 3)).toBe(true);
  });

  it('utilise les départements de la région choisie', () => {
    const grille = service.genererGrille(catalogue, 'k7f2qx', {
      ...OPTIONS,
      taille: 5,
      region: 'bretagne',
    });
    const plaques = grille.cases.filter((caseGrille) => caseGrille.critereId === 'plaque-departement');
    expect(plaques.length).toBeGreaterThan(0);
    for (const plaque of plaques) {
      expect(plaque.libelle).toMatch(/^Une plaque du (22|29|35|56)$/);
    }
  });

  it('compte les points comme la somme des raretés', () => {
    const grille = service.genererGrille(catalogue, 'k7f2qx', OPTIONS);
    const somme = grille.cases.reduce((total, caseGrille) => total + caseGrille.points, 0);
    expect(grille.totalPoints).toBe(somme);
  });

  it('prévoit des cases de réserve pour le joker', () => {
    const grille = service.genererGrille(catalogue, 'k7f2qx', OPTIONS);
    expect(grille.reserve.length).toBeGreaterThan(0);
    const libelles = new Set(grille.cases.map((caseGrille) => caseGrille.libelle));
    for (const rechange of grille.reserve) {
      expect(libelles.has(rechange.libelle)).toBe(false);
    }
  });

  it('signale les options trop restrictives', () => {
    expect(() =>
      service.genererGrille(catalogue, 'k7f2qx', {
        ...OPTIONS,
        taille: 5,
        zone: 'ville',
        region: TOUTES,
        poidsLourds: false,
        dureeMinutes: 30,
      }),
    ).toThrow(ErreurGeneration);
  });
});
