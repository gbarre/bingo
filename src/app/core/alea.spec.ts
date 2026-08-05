import { describe, expect, it } from 'vitest';

import { graineValide, hash32, indexPondere, melanger, mulberry32, normaliserGraine } from './alea';

describe('alea', () => {
  it('produit un hachage stable', () => {
    expect(hash32('k7f2qx|t4')).toBe(hash32('k7f2qx|t4'));
    expect(hash32('k7f2qx|t4')).not.toBe(hash32('k7f2qx|t5'));
  });

  it('rejoue la même séquence pour une même graine', () => {
    const premier = Array.from({ length: 10 }, mulberry32(42));
    const second = Array.from({ length: 10 }, mulberry32(42));
    expect(premier).toEqual(second);
  });

  it('reste dans [0, 1[', () => {
    const rng = mulberry32(hash32('bingo'));
    for (let i = 0; i < 1000; i++) {
      const valeur = rng();
      expect(valeur).toBeGreaterThanOrEqual(0);
      expect(valeur).toBeLessThan(1);
    }
  });

  it('respecte les poids du tirage pondéré', () => {
    const rng = mulberry32(1);
    const tirages = Array.from({ length: 400 }, () => indexPondere(rng, [5, 1, 0]));
    expect(tirages).not.toContain(2);
    expect(tirages.filter((index) => index === 0).length).toBeGreaterThan(
      tirages.filter((index) => index === 1).length,
    );
  });

  it('renvoie -1 quand tous les poids sont nuls', () => {
    expect(indexPondere(mulberry32(1), [0, 0])).toBe(-1);
  });

  it('mélange sans perdre ni dupliquer', () => {
    const valeurs = [1, 2, 3, 4, 5, 6, 7, 8];
    const melange = melanger(mulberry32(7), valeurs);
    expect([...melange].sort((a, b) => a - b)).toEqual(valeurs);
    expect(melange).toEqual(melanger(mulberry32(7), valeurs));
  });

  it('valide le format des graines', () => {
    expect(graineValide('k7f2qx')).toBe(true);
    expect(graineValide('K7F2QX')).toBe(false);
    expect(graineValide(normaliserGraine(' K7F2QX '))).toBe(true);
    expect(graineValide('k7f2q')).toBe(false);
  });
});
