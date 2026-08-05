import { load } from 'js-yaml';
import { describe, expect, it } from 'vitest';

import { analyserCatalogue } from './catalogue';

const MINIMAL = `
version: 1
listes:
  couleurs: [rouge, bleue]
criteres:
  - id: voiture
    modele: "Une voiture {couleur}"
    variables:
      couleur: couleurs
    categorie: voiture
    rarete: 2
    icone: "🚗"
quotas:
  voiture: {min: 1, max: 4}
`;

function analyser(yaml: string) {
  return analyserCatalogue(load(yaml));
}

describe('analyserCatalogue', () => {
  it('accepte un catalogue minimal', () => {
    const catalogue = analyser(MINIMAL);
    expect(catalogue.version).toBe(1);
    expect(catalogue.criteres).toHaveLength(1);
    expect(catalogue.criteres[0].zones).toEqual([]);
    expect(catalogue.quotas['voiture']).toEqual({ min: 1, max: 4 });
  });

  it('convertit les départements numériques en chaînes', () => {
    const catalogue = analyser(`
version: 1
listes:
  departements: [29, "56"]
criteres:
  - id: plaque
    modele: "Une plaque du {departement}"
    variables:
      departement: departements
    categorie: plaque
    rarete: 4
    icone: "🔢"
`);
    expect(catalogue.listes['departements']).toEqual(['29', '56']);
  });

  it('refuse une variable non déclarée', () => {
    expect(() =>
      analyser(`
version: 1
listes:
  couleurs: [rouge]
criteres:
  - id: voiture
    modele: "Une {marque}"
    categorie: voiture
    rarete: 1
    icone: "🚗"
`),
    ).toThrow(/variable non déclarée/);
  });

  it('refuse une liste inconnue', () => {
    expect(() =>
      analyser(`
version: 1
listes:
  couleurs: [rouge]
criteres:
  - id: voiture
    modele: "Une {marque}"
    variables:
      marque: marques
    categorie: voiture
    rarete: 1
    icone: "🚗"
`),
    ).toThrow(/liste inconnue/);
  });

  it('refuse une rareté hors bornes', () => {
    expect(() =>
      analyser(`
version: 1
listes:
  couleurs: [rouge]
criteres:
  - id: voiture
    modele: "Une voiture"
    categorie: voiture
    rarete: 9
    icone: "🚗"
`),
    ).toThrow(/rarete/);
  });

  it('refuse un identifiant dupliqué', () => {
    expect(() =>
      analyser(`
version: 1
listes:
  couleurs: [rouge]
criteres:
  - id: voiture
    modele: "Une voiture"
    categorie: voiture
    rarete: 1
    icone: "🚗"
  - id: voiture
    modele: "Une autre voiture"
    categorie: voiture
    rarete: 1
    icone: "🚙"
`),
    ).toThrow(/dupliqué/);
  });

  it('refuse un quota sans critère', () => {
    expect(() => analyser(`${MINIMAL}\n  fantome: {min: 1, max: 2}\n`)).toThrow(
      /catégorie sans critère/,
    );
  });
});
