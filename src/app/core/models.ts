/**
 * Modèle de données du bingo.
 *
 * Le catalogue est chargé au runtime depuis `assets/criteres.yaml` : rien de ce
 * qui est décrit ici n'est figé dans le bundle.
 */

/** Zones de circulation utilisées pour filtrer les critères. */
export const ZONES = ['autoroute', 'nationale', 'ville'] as const;
export type Zone = (typeof ZONES)[number];

/** Tailles de grille proposées. */
export const TAILLES = [3, 4, 5] as const;
export type Taille = (typeof TAILLES)[number];

/** Rareté d'un critère : 1 (très courant) à 5 (rare). */
export type Rarete = 1 | 2 | 3 | 4 | 5;

/** Critère tel qu'il est décrit dans le fichier YAML. */
export interface Critere {
  readonly id: string;
  /** Libellé avec variables, par exemple `Une {marque} {couleur}`. */
  readonly modele: string;
  /** Association `nom de variable` → `nom de liste`. */
  readonly variables: Readonly<Record<string, string>>;
  readonly categorie: string;
  readonly rarete: Rarete;
  /** Zones où le critère a du sens. Vide = toutes les zones. */
  readonly zones: readonly Zone[];
  /** Options qui doivent être actives pour que le critère soit tiré. */
  readonly tags: readonly string[];
  readonly icone: string;
}

/** Bornes de tirage pour une catégorie. */
export interface Quota {
  readonly min: number;
  readonly max: number;
}

/** Région : surcharge certaines listes (plaques, enseignes locales…). */
export interface Region {
  readonly id: string;
  readonly nom: string;
  readonly listes: Readonly<Record<string, readonly string[]>>;
}

/** Contenu validé de `criteres.yaml`. */
export interface Catalogue {
  readonly version: number;
  readonly listes: Readonly<Record<string, readonly string[]>>;
  readonly regions: readonly Region[];
  readonly criteres: readonly Critere[];
  readonly quotas: Readonly<Record<string, Quota>>;
}

/** Valeur spéciale des options « pas de filtre ». */
export const TOUTES = 'toutes';

/** Options choisies avant génération. Elles entrent dans la graine. */
export interface OptionsPartie {
  readonly taille: Taille;
  readonly zone: Zone | typeof TOUTES;
  readonly region: string;
  readonly poidsLourds: boolean;
  /** Durée du trajet en minutes ; calibre la difficulté. */
  readonly dureeMinutes: number;
}

/** Une case de la grille, entièrement dérivée de la graine. */
export interface CaseGrille {
  /** Identifiant stable : `idCritère#libellé`. */
  readonly cle: string;
  readonly critereId: string;
  readonly libelle: string;
  readonly icone: string;
  readonly categorie: string;
  /** Points marqués si la case est cochée (= rareté). */
  readonly points: number;
  /** Case centrale offerte des grilles 5×5. */
  readonly offerte: boolean;
}

/** Grille recalculée à partir d'une graine et d'options. */
export interface Grille {
  readonly graine: string;
  readonly options: OptionsPartie;
  readonly taille: Taille;
  readonly cases: readonly CaseGrille[];
  /** Cases de remplacement, utilisées par le joker. */
  readonly reserve: readonly CaseGrille[];
  readonly totalPoints: number;
}

/** État de jeu, seule donnée réellement persistée. */
export interface Progression {
  /** Index des cases cochées. */
  readonly cochees: readonly number[];
  /** Index de la case remplacée par le joker, ou `null`. */
  readonly joker: number | null;
}

export const PROGRESSION_VIDE: Progression = { cochees: [], joker: null };
