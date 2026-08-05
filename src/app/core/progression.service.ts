import { Injectable } from '@angular/core';

import { Progression, PROGRESSION_VIDE } from './models';

const PREFIXE = 'grille:';
const DERNIERE_PARTIE = 'derniere-partie';

/**
 * Persistance de l'état de jeu.
 *
 * Seules les cases cochées et le joker sont stockés : la grille elle-même est
 * toujours recalculée, un rechargement ne perd donc rien.
 */
@Injectable({ providedIn: 'root' })
export class ProgressionService {
  lire(graine: string): Progression {
    const brut = this.stockage()?.getItem(PREFIXE + graine);
    if (!brut) {
      return PROGRESSION_VIDE;
    }
    try {
      return this.normaliser(JSON.parse(brut));
    } catch {
      return PROGRESSION_VIDE;
    }
  }

  ecrire(graine: string, progression: Progression): void {
    try {
      this.stockage()?.setItem(PREFIXE + graine, JSON.stringify(progression));
    } catch {
      // Mode privé ou quota atteint : le jeu reste jouable, sans reprise.
    }
  }

  effacer(graine: string): void {
    this.stockage()?.removeItem(PREFIXE + graine);
  }

  /** Mémorise l'URL de la dernière grille ouverte, pour la reprendre. */
  memoriserDernierePartie(url: string): void {
    try {
      this.stockage()?.setItem(DERNIERE_PARTIE, url);
    } catch {
      // Sans effet sur le jeu en cours.
    }
  }

  dernierePartie(): string | null {
    return this.stockage()?.getItem(DERNIERE_PARTIE) ?? null;
  }

  private normaliser(brut: unknown): Progression {
    if (typeof brut !== 'object' || brut === null) {
      return PROGRESSION_VIDE;
    }
    const valeur = brut as { cochees?: unknown; joker?: unknown };
    const cochees = Array.isArray(valeur.cochees)
      ? valeur.cochees.filter((index): index is number => Number.isInteger(index))
      : [];
    const joker = Number.isInteger(valeur.joker) ? (valeur.joker as number) : null;
    return { cochees, joker };
  }

  private stockage(): Storage | null {
    try {
      return globalThis.localStorage ?? null;
    } catch {
      return null;
    }
  }
}
