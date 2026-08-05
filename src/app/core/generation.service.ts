import { Injectable } from '@angular/core';

import { choisir, indexPondere, melanger, Prng, prngDePartie } from './alea';
import { CaseGrille, Catalogue, Critere, Grille, OptionsPartie, Quota, TOUTES } from './models';
import {
  indexCaseOfferte,
  nombreDeTirages,
  rareteMaximale,
  serialiserOptions,
  tagsActifs,
} from './options';

/** Nombre de cases de rechange tirées pour le joker. */
const TAILLE_RESERVE = 3;

/** Garde-fou : un critère très contraint ne doit pas boucler indéfiniment. */
const ESSAIS_MAX = 32;

export class ErreurGeneration extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ErreurGeneration';
  }
}

/**
 * Génération d'une grille.
 *
 * La grille n'est jamais stockée : elle est reconstruite à l'identique à partir
 * de la graine et des options, sur n'importe quel téléphone.
 */
@Injectable({ providedIn: 'root' })
export class GenerationService {
  genererGrille(catalogue: Catalogue, graine: string, options: OptionsPartie): Grille {
    const listes = this.listesDeRegion(catalogue, options.region);
    const eligibles = this.filtrer(catalogue, listes, options);
    const nombreCases = nombreDeTirages(options.taille);

    if (eligibles.length === 0) {
      throw new ErreurGeneration('Aucun critère ne correspond à ces options.');
    }

    const rng = prngDePartie(graine, serialiserOptions(options));
    const tirage = new Tirage(rng, eligibles, listes);
    const tirees = this.remplir(tirage, catalogue.quotas, nombreCases);
    const reserve = this.tirerReserve(tirage);

    const cases = this.disposer(melanger(rng, tirees), options);
    const totalPoints = cases.reduce((somme, caseGrille) => somme + caseGrille.points, 0);

    return { graine, options, taille: options.taille, cases, reserve, totalPoints };
  }

  /** Listes globales, surchargées par celles de la région choisie. */
  private listesDeRegion(
    catalogue: Catalogue,
    regionId: string,
  ): Record<string, readonly string[]> {
    const region = catalogue.regions.find((candidate) => candidate.id === regionId);
    return { ...catalogue.listes, ...(region?.listes ?? {}) };
  }

  private filtrer(
    catalogue: Catalogue,
    listes: Record<string, readonly string[]>,
    options: OptionsPartie,
  ): Critere[] {
    const tags = tagsActifs(options);
    const rareteMax = rareteMaximale(options.dureeMinutes);

    return catalogue.criteres.filter((critere) => {
      if (critere.rarete > rareteMax) {
        return false;
      }
      if (!critere.tags.every((tag) => tags.has(tag))) {
        return false;
      }
      if (
        options.zone !== TOUTES &&
        critere.zones.length > 0 &&
        !critere.zones.includes(options.zone)
      ) {
        return false;
      }
      return Object.values(critere.variables).every(
        (liste) => (listes[liste]?.length ?? 0) > 0,
      );
    });
  }

  /**
   * Remplit la grille : d'abord les minimums de chaque catégorie, puis le reste
   * en respectant les maximums.
   */
  private remplir(
    tirage: Tirage,
    quotas: Readonly<Record<string, Quota>>,
    nombreCases: number,
  ): CaseGrille[] {
    const cases: CaseGrille[] = [];
    const parCategorie = new Map<string, number>();

    const compter = (caseGrille: CaseGrille): void => {
      cases.push(caseGrille);
      parCategorie.set(caseGrille.categorie, (parCategorie.get(caseGrille.categorie) ?? 0) + 1);
    };

    // Ordre alphabétique : le remplissage des minimums doit être reproductible.
    const categories = Object.keys(quotas).sort();
    for (const categorie of categories) {
      const minimum = Math.min(quotas[categorie].min, nombreCases - cases.length);
      for (let i = 0; i < minimum; i++) {
        const caseGrille = tirage.tirer((critere) => critere.categorie === categorie);
        if (!caseGrille) {
          break;
        }
        compter(caseGrille);
      }
    }

    while (cases.length < nombreCases) {
      const caseGrille = tirage.tirer((critere) => {
        const maximum = quotas[critere.categorie]?.max ?? Number.MAX_SAFE_INTEGER;
        return (parCategorie.get(critere.categorie) ?? 0) < maximum;
      });
      if (!caseGrille) {
        throw new ErreurGeneration(
          `Pas assez de critères disponibles : ${cases.length} case(s) sur ${nombreCases}. ` +
            'Élargissez les options (zone, durée, poids lourds).',
        );
      }
      compter(caseGrille);
    }

    return cases;
  }

  private tirerReserve(tirage: Tirage): CaseGrille[] {
    const reserve: CaseGrille[] = [];
    for (let i = 0; i < TAILLE_RESERVE; i++) {
      const caseGrille = tirage.tirer();
      if (!caseGrille) {
        break;
      }
      reserve.push(caseGrille);
    }
    return reserve;
  }

  /** Insère la case centrale offerte des grilles 5×5. */
  private disposer(cases: CaseGrille[], options: OptionsPartie): CaseGrille[] {
    const index = indexCaseOfferte(options.taille);
    if (index === null) {
      return cases;
    }
    const disposees = [...cases];
    disposees.splice(index, 0, {
      cle: 'offerte',
      critereId: 'offerte',
      libelle: 'Case offerte',
      icone: '⭐',
      categorie: 'offerte',
      points: 0,
      offerte: true,
    });
    return disposees;
  }
}

/**
 * État d'un tirage : poids restants, libellés déjà sortis.
 *
 * Un critère est retiré du jeu quand toutes ses combinaisons de variables ont
 * été utilisées, ce qui garantit la terminaison.
 */
class Tirage {
  private readonly poids: number[];
  private readonly combinaisons: number[];
  private readonly utilisations: number[];
  private readonly libelles = new Set<string>();

  constructor(
    private readonly rng: Prng,
    private readonly criteres: readonly Critere[],
    private readonly listes: Record<string, readonly string[]>,
  ) {
    // poids = 6 - rareté : un critère courant sort plus souvent qu'un critère rare.
    this.poids = criteres.map((critere) => 6 - critere.rarete);
    this.combinaisons = criteres.map((critere) => this.compterCombinaisons(critere));
    this.utilisations = criteres.map(() => 0);
  }

  tirer(filtre?: (critere: Critere) => boolean): CaseGrille | null {
    const poidsFiltres = this.poids.map((poids, index) =>
      !filtre || filtre(this.criteres[index]) ? poids : 0,
    );

    for (let essai = 0; essai < ESSAIS_MAX; essai++) {
      const index = indexPondere(this.rng, poidsFiltres);
      if (index < 0) {
        return null;
      }

      const critere = this.criteres[index];
      const libelle = this.rendre(critere);
      if (!this.libelles.has(libelle)) {
        this.libelles.add(libelle);
        this.consommer(index, poidsFiltres);
        return {
          cle: `${critere.id}#${libelle}`,
          critereId: critere.id,
          libelle,
          icone: critere.icone,
          categorie: critere.categorie,
          points: critere.rarete,
          offerte: false,
        };
      }

      // Le libellé est déjà pris : si le critère n'a plus de combinaison neuve,
      // on l'écarte définitivement au lieu de retenter.
      if (this.combinaisons[index] <= this.utilisations[index] + 1) {
        this.consommer(index, poidsFiltres);
      }
    }
    return null;
  }

  private consommer(index: number, poidsFiltres: number[]): void {
    this.utilisations[index]++;
    if (this.utilisations[index] >= this.combinaisons[index]) {
      this.poids[index] = 0;
      poidsFiltres[index] = 0;
    }
  }

  private rendre(critere: Critere): string {
    const valeurs = new Map<string, string>();
    return critere.modele.replace(/\{([^{}]+)\}/g, (_, nom: string) => {
      const dejaTiree = valeurs.get(nom);
      if (dejaTiree !== undefined) {
        return dejaTiree;
      }
      const valeur = choisir(this.rng, this.listes[critere.variables[nom]]);
      valeurs.set(nom, valeur);
      return valeur;
    });
  }

  private compterCombinaisons(critere: Critere): number {
    return Object.values(critere.variables).reduce(
      (produit, liste) => produit * (this.listes[liste]?.length ?? 0),
      1,
    );
  }
}
