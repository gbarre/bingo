import { describe, expect, it } from 'vitest';

import { TOUTES } from './models';
import {
  depuisParametres,
  indexCaseOfferte,
  nombreDeTirages,
  OPTIONS_PAR_DEFAUT,
  rareteMaximale,
  serialiserOptions,
  tagsActifs,
  versParametres,
} from './options';

describe('options', () => {
  it('sérialise de façon canonique', () => {
    expect(serialiserOptions(OPTIONS_PAR_DEFAUT)).toBe('t4|ztoutes|rtoutes|p1|d90');
  });

  it('fait un aller-retour par les paramètres d’URL', () => {
    const options = { ...OPTIONS_PAR_DEFAUT, taille: 5, zone: 'ville', region: 'bretagne' } as const;
    expect(depuisParametres(versParametres(options))).toEqual(options);
  });

  it('retombe sur les valeurs par défaut si un paramètre est aberrant', () => {
    expect(depuisParametres({ t: '7', z: 'mer', r: '../etc', d: 'abc' })).toEqual(
      OPTIONS_PAR_DEFAUT,
    );
  });

  it('borne la durée', () => {
    expect(depuisParametres({ d: '5' }).dureeMinutes).toBe(15);
    expect(depuisParametres({ d: '99999' }).dureeMinutes).toBe(600);
  });

  it('n’active le tag poids-lourds que si l’option l’est', () => {
    expect(tagsActifs(OPTIONS_PAR_DEFAUT).has('poids-lourds')).toBe(true);
    expect(tagsActifs({ ...OPTIONS_PAR_DEFAUT, poidsLourds: false }).size).toBe(0);
  });

  it('calibre la rareté sur la durée', () => {
    expect(rareteMaximale(30)).toBe(3);
    expect(rareteMaximale(60)).toBe(4);
    expect(rareteMaximale(180)).toBe(5);
  });

  it('offre la case centrale des seules grilles 5×5', () => {
    expect(nombreDeTirages(3)).toBe(9);
    expect(nombreDeTirages(4)).toBe(16);
    expect(nombreDeTirages(5)).toBe(24);
    expect(indexCaseOfferte(4)).toBeNull();
    expect(indexCaseOfferte(5)).toBe(12);
  });

  it('conserve la zone « toutes » par défaut', () => {
    expect(OPTIONS_PAR_DEFAUT.zone).toBe(TOUTES);
  });
});
