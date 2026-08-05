import { DOCUMENT, Injectable, computed, inject, signal } from '@angular/core';
import { load } from 'js-yaml';

import { analyserCatalogue } from './catalogue';
import { Catalogue } from './models';

/** Chemin relatif au `<base href>`, pour rester valide sous `/<repo>/`. */
const CHEMIN_CRITERES = 'assets/criteres.yaml';

/**
 * Chargement du catalogue de critères.
 *
 * Le YAML est lu au runtime et non compilé dans le bundle : ajouter un critère
 * reste un simple commit, et le service worker garde le fichier hors ligne.
 */
@Injectable({ providedIn: 'root' })
export class CriteresService {
  private readonly document = inject(DOCUMENT);

  private readonly _catalogue = signal<Catalogue | null>(null);
  private readonly _erreur = signal<string | null>(null);
  private readonly _chargement = signal(false);

  readonly catalogue = this._catalogue.asReadonly();
  readonly erreur = this._erreur.asReadonly();
  readonly chargement = this._chargement.asReadonly();

  /** Régions proposées dans l'écran de configuration. */
  readonly regions = computed(() => this._catalogue()?.regions ?? []);

  private promesse: Promise<Catalogue> | null = null;

  /** Charge le catalogue une seule fois, puis sert la valeur mémorisée. */
  charger(): Promise<Catalogue> {
    this.promesse ??= this.telecharger();
    return this.promesse;
  }

  private async telecharger(): Promise<Catalogue> {
    this._chargement.set(true);
    this._erreur.set(null);
    try {
      const url = new URL(CHEMIN_CRITERES, this.document.baseURI).toString();
      const reponse = await fetch(url, { cache: 'no-cache' });
      if (!reponse.ok) {
        throw new Error(`HTTP ${reponse.status}`);
      }
      const catalogue = analyserCatalogue(load(await reponse.text()));
      this._catalogue.set(catalogue);
      return catalogue;
    } catch (erreur) {
      const message = erreur instanceof Error ? erreur.message : String(erreur);
      this._erreur.set(`Impossible de charger les critères (${message}).`);
      this.promesse = null;
      throw erreur;
    } finally {
      this._chargement.set(false);
    }
  }
}
