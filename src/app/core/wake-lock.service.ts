import { DOCUMENT, Injectable, inject, signal } from '@angular/core';

/**
 * Maintien de l'écran allumé pendant une partie.
 *
 * L'API n'est pas disponible partout et le verrou saute dès que l'onglet passe
 * en arrière-plan : il faut le reprendre au retour.
 */
@Injectable({ providedIn: 'root' })
export class WakeLockService {
  private readonly document = inject(DOCUMENT);

  readonly disponible = 'wakeLock' in navigator;
  readonly actif = signal(false);

  private verrou: WakeLockSentinel | null = null;
  private surVisibilite: (() => void) | null = null;

  async activer(): Promise<void> {
    if (!this.disponible || this.verrou) {
      return;
    }
    await this.prendreVerrou();

    this.surVisibilite = () => {
      if (this.document.visibilityState === 'visible' && !this.verrou) {
        void this.prendreVerrou();
      }
    };
    this.document.addEventListener('visibilitychange', this.surVisibilite);
  }

  async desactiver(): Promise<void> {
    if (this.surVisibilite) {
      this.document.removeEventListener('visibilitychange', this.surVisibilite);
      this.surVisibilite = null;
    }
    const verrou = this.verrou;
    this.verrou = null;
    this.actif.set(false);
    await verrou?.release().catch(() => undefined);
  }

  private async prendreVerrou(): Promise<void> {
    try {
      const verrou = await navigator.wakeLock.request('screen');
      verrou.addEventListener('release', () => {
        this.verrou = null;
        this.actif.set(false);
      });
      this.verrou = verrou;
      this.actif.set(true);
    } catch {
      // Refus du navigateur (batterie faible, permission) : on joue sans.
      this.actif.set(false);
    }
  }
}
