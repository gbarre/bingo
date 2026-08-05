/**
 * Aléatoire déterministe.
 *
 * Toute la génération d'une grille passe par ces fonctions : `Math.random()` est
 * proscrit, sinon une même graine ne redonnerait pas la même grille et le
 * partage par URL n'aurait plus de sens.
 */

/** Générateur pseudo-aléatoire : retourne un flottant dans `[0, 1[`. */
export type Prng = () => number;

const ALPHABET = '0123456789abcdefghijklmnopqrstuvwxyz';
export const LONGUEUR_GRAINE = 6;

/** Hachage FNV-1a 32 bits, stable d'une plateforme à l'autre. */
export function hash32(texte: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < texte.length; i++) {
    h ^= texte.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** PRNG mulberry32 : rapide, sans état externe, suffisant pour un bingo. */
export function mulberry32(graine: number): Prng {
  let a = graine >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Construit le PRNG d'une partie à partir de la graine et des options. */
export function prngDePartie(graine: string, optionsSerialisees: string): Prng {
  return mulberry32(hash32(graine + optionsSerialisees));
}

/** Entier dans `[0, borne[`. */
export function entier(rng: Prng, borne: number): number {
  return Math.floor(rng() * borne);
}

/** Élément tiré uniformément. Le tableau doit être non vide. */
export function choisir<T>(rng: Prng, valeurs: readonly T[]): T {
  return valeurs[entier(rng, valeurs.length)];
}

/**
 * Tirage pondéré : retourne l'index choisi, ou `-1` si tous les poids sont nuls.
 */
export function indexPondere(rng: Prng, poids: readonly number[]): number {
  const total = poids.reduce((somme, p) => somme + Math.max(0, p), 0);
  if (total <= 0) {
    return -1;
  }
  let curseur = rng() * total;
  for (let i = 0; i < poids.length; i++) {
    curseur -= Math.max(0, poids[i]);
    if (curseur < 0) {
      return i;
    }
  }
  return poids.length - 1;
}

/** Mélange de Fisher-Yates, sur une copie. */
export function melanger<T>(rng: Prng, valeurs: readonly T[]): T[] {
  const copie = [...valeurs];
  for (let i = copie.length - 1; i > 0; i--) {
    const j = entier(rng, i + 1);
    [copie[i], copie[j]] = [copie[j], copie[i]];
  }
  return copie;
}

/**
 * Nouvelle graine de 6 caractères base36.
 *
 * Seul endroit où une vraie source d'entropie est utilisée : une fois la graine
 * tirée, tout le reste en découle.
 */
export function nouvelleGraine(): string {
  const octets = new Uint8Array(LONGUEUR_GRAINE);
  crypto.getRandomValues(octets);
  return Array.from(octets, (octet) => ALPHABET[octet % ALPHABET.length]).join('');
}

/** Normalise une graine saisie à la main (casse, espaces). */
export function normaliserGraine(graine: string): string {
  return graine.trim().toLowerCase();
}

export function graineValide(graine: string): boolean {
  return new RegExp(`^[0-9a-z]{${LONGUEUR_GRAINE}}$`).test(graine);
}
