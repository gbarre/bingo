import { DOCUMENT, Injectable, effect, inject, signal } from '@angular/core';

export type Theme = 'clair' | 'sombre';

const CLE = 'theme';

/**
 * Thème clair/sombre.
 *
 * Par défaut on suit la préférence système ; un choix explicite est mémorisé,
 * les trajets de nuit se font en sombre.
 */
@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly document = inject(DOCUMENT);

  readonly theme = signal<Theme>(this.themeInitial());

  constructor() {
    effect(() => {
      const theme = this.theme();
      this.document.documentElement.dataset['theme'] = theme;
      this.document
        .querySelector('meta[name="theme-color"]')
        ?.setAttribute('content', theme === 'sombre' ? '#12161f' : '#f4f6fb');
    });
  }

  basculer(): void {
    const suivant: Theme = this.theme() === 'sombre' ? 'clair' : 'sombre';
    this.theme.set(suivant);
    try {
      globalThis.localStorage?.setItem(CLE, suivant);
    } catch {
      // Préférence non mémorisée, sans conséquence sur la session en cours.
    }
  }

  private themeInitial(): Theme {
    try {
      const memorise = globalThis.localStorage?.getItem(CLE);
      if (memorise === 'clair' || memorise === 'sombre') {
        return memorise;
      }
    } catch {
      // Stockage indisponible : on retombe sur la préférence système.
    }
    return globalThis.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'sombre' : 'clair';
  }
}
