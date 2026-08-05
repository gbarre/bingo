import { describe, expect, it } from 'vitest';

import { casesGagnantes, lignesPossibles, nombreDeBingos } from './bingo';

describe('bingo', () => {
  it('énumère lignes, colonnes et diagonales', () => {
    // 3 lignes + 3 colonnes + 2 diagonales.
    expect(lignesPossibles(3)).toHaveLength(8);
    expect(lignesPossibles(4)).toHaveLength(10);
  });

  it('ne compte aucun bingo sur une grille vide', () => {
    expect(nombreDeBingos(3, new Set())).toBe(0);
  });

  it('détecte une ligne complète', () => {
    expect(nombreDeBingos(3, new Set([0, 1, 2]))).toBe(1);
    expect(casesGagnantes(3, new Set([0, 1, 2]))).toEqual(new Set([0, 1, 2]));
  });

  it('détecte une diagonale', () => {
    expect(nombreDeBingos(3, new Set([0, 4, 8]))).toBe(1);
  });

  it('compte plusieurs bingos simultanés', () => {
    // Première ligne, première colonne et les deux diagonales.
    expect(nombreDeBingos(3, new Set([0, 1, 2, 3, 4, 6, 8]))).toBe(4);
  });
});
