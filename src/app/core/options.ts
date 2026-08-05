import { OptionsPartie, TAILLES, Taille, TOUTES, Zone, ZONES } from './models';

/**
 * Sérialisation des options.
 *
 * Cette chaîne entre dans la graine du PRNG *et* voyage dans l'URL : elle doit
 * être canonique (ordre fixe, valeurs normalisées) pour que deux téléphones
 * calculent la même grille.
 */

export const OPTIONS_PAR_DEFAUT: OptionsPartie = {
  taille: 4,
  zone: TOUTES,
  region: TOUTES,
  poidsLourds: true,
  dureeMinutes: 90,
};

export const DUREES = [30, 60, 90, 120, 180, 240] as const;

const DUREE_MIN = 15;
const DUREE_MAX = 600;

/** Représentation canonique utilisée pour dériver la graine. */
export function serialiserOptions(options: OptionsPartie): string {
  return [
    `t${options.taille}`,
    `z${options.zone}`,
    `r${options.region}`,
    `p${options.poidsLourds ? 1 : 0}`,
    `d${options.dureeMinutes}`,
  ].join('|');
}

/** Paramètres de requête à accrocher à `#/g/{graine}`. */
export function versParametres(options: OptionsPartie): Record<string, string> {
  return {
    t: String(options.taille),
    z: options.zone,
    r: options.region,
    p: options.poidsLourds ? '1' : '0',
    d: String(options.dureeMinutes),
  };
}

/** Lecture tolérante des paramètres : toute valeur invalide retombe au défaut. */
export function depuisParametres(parametres: Record<string, string | undefined>): OptionsPartie {
  return {
    taille: lireTaille(parametres['t']),
    zone: lireZone(parametres['z']),
    region: lireRegion(parametres['r']),
    poidsLourds: parametres['p'] === undefined ? OPTIONS_PAR_DEFAUT.poidsLourds : parametres['p'] === '1',
    dureeMinutes: lireDuree(parametres['d']),
  };
}

/** Tags actifs déduits des options, comparés aux `tags` des critères. */
export function tagsActifs(options: OptionsPartie): ReadonlySet<string> {
  const tags = new Set<string>();
  if (options.poidsLourds) {
    tags.add('poids-lourds');
  }
  return tags;
}

/**
 * Rareté maximale autorisée : un trajet court ne doit pas se remplir de cases
 * inatteignables.
 */
export function rareteMaximale(dureeMinutes: number): number {
  if (dureeMinutes < 45) {
    return 3;
  }
  if (dureeMinutes < 90) {
    return 4;
  }
  return 5;
}

/** Nombre de cases à tirer : la centrale des 5×5 est offerte. */
export function nombreDeTirages(taille: Taille): number {
  return taille === 5 ? taille * taille - 1 : taille * taille;
}

/** Index de la case offerte, ou `null`. */
export function indexCaseOfferte(taille: Taille): number | null {
  return taille === 5 ? Math.floor((taille * taille) / 2) : null;
}

function lireTaille(valeur: string | undefined): Taille {
  const nombre = Number(valeur);
  return TAILLES.find((taille) => taille === nombre) ?? OPTIONS_PAR_DEFAUT.taille;
}

function lireZone(valeur: string | undefined): Zone | typeof TOUTES {
  return ZONES.find((zone) => zone === valeur) ?? OPTIONS_PAR_DEFAUT.zone;
}

function lireRegion(valeur: string | undefined): string {
  return valeur && /^[a-z0-9-]{1,32}$/.test(valeur) ? valeur : OPTIONS_PAR_DEFAUT.region;
}

function lireDuree(valeur: string | undefined): number {
  const nombre = Number(valeur);
  if (!Number.isFinite(nombre)) {
    return OPTIONS_PAR_DEFAUT.dureeMinutes;
  }
  return Math.min(DUREE_MAX, Math.max(DUREE_MIN, Math.round(nombre)));
}
