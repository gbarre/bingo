import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';

import { graineValide, normaliserGraine, nouvelleGraine } from '../../core/alea';
import { CriteresService } from '../../core/criteres.service';
import { OptionsPartie, TAILLES, Taille, TOUTES, Zone, ZONES } from '../../core/models';
import { DUREES, OPTIONS_PAR_DEFAUT, versParametres } from '../../core/options';
import { ProgressionService } from '../../core/progression.service';

const CLE_OPTIONS = 'options';

/** Écran de configuration : options de partie, puis génération d'une graine. */
@Component({
  selector: 'app-accueil',
  templateUrl: './accueil.html',
  styleUrl: './accueil.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Accueil {
  private readonly router = inject(Router);
  private readonly criteres = inject(CriteresService);
  private readonly progression = inject(ProgressionService);

  protected readonly tailles = TAILLES;
  protected readonly zones = ZONES;
  protected readonly durees = DUREES;
  protected readonly toutes = TOUTES;

  protected readonly chargement = this.criteres.chargement;
  protected readonly erreurCatalogue = this.criteres.erreur;
  protected readonly regions = this.criteres.regions;

  protected readonly options = signal<OptionsPartie>(this.optionsInitiales());
  protected readonly graineSaisie = signal('');
  protected readonly dernierePartie = signal(this.progression.dernierePartie());

  protected readonly graineSaisieValide = computed(() =>
    graineValide(normaliserGraine(this.graineSaisie())),
  );

  protected readonly nombreCases = computed(() => {
    const taille = this.options().taille;
    return taille * taille;
  });

  constructor() {
    void this.criteres.charger().catch(() => undefined);
  }

  protected majTaille(valeur: string): void {
    const taille = TAILLES.find((candidate) => String(candidate) === valeur);
    if (taille) {
      this.majOptions({ taille });
    }
  }

  protected majZone(valeur: string): void {
    const zone = ZONES.find((candidate) => candidate === valeur);
    this.majOptions({ zone: zone ?? TOUTES });
  }

  protected majRegion(valeur: string): void {
    this.majOptions({ region: valeur });
  }

  protected majDuree(valeur: string): void {
    this.majOptions({ dureeMinutes: Number(valeur) });
  }

  protected majPoidsLourds(actif: boolean): void {
    this.majOptions({ poidsLourds: actif });
  }

  /** Tire une graine neuve et ouvre la grille correspondante. */
  protected async genererGrille(): Promise<void> {
    await this.ouvrir(nouvelleGraine());
  }

  /** Rejoint la grille d'un autre passager à partir de sa graine. */
  protected async rejoindreGrille(): Promise<void> {
    const graine = normaliserGraine(this.graineSaisie());
    if (graineValide(graine)) {
      await this.ouvrir(graine);
    }
  }

  private async ouvrir(graine: string): Promise<void> {
    await this.router.navigate(['/g', graine], { queryParams: versParametres(this.options()) });
  }

  private majOptions(partiel: Partial<OptionsPartie>): void {
    const options = { ...this.options(), ...partiel };
    this.options.set(options);
    try {
      globalThis.localStorage?.setItem(CLE_OPTIONS, JSON.stringify(options));
    } catch {
      // Préférences non mémorisées : sans effet sur la partie.
    }
  }

  private optionsInitiales(): OptionsPartie {
    try {
      const brut = globalThis.localStorage?.getItem(CLE_OPTIONS);
      if (brut) {
        return this.fusionner(JSON.parse(brut) as Partial<OptionsPartie>);
      }
    } catch {
      // Valeur illisible : on repart des options par défaut.
    }
    return OPTIONS_PAR_DEFAUT;
  }

  private fusionner(partiel: Partial<OptionsPartie>): OptionsPartie {
    const taille = TAILLES.find((candidate) => candidate === partiel.taille);
    const zone = ZONES.find((candidate) => candidate === partiel.zone);
    return {
      taille: (taille ?? OPTIONS_PAR_DEFAUT.taille) as Taille,
      zone: (zone ?? OPTIONS_PAR_DEFAUT.zone) as Zone | typeof TOUTES,
      region: typeof partiel.region === 'string' ? partiel.region : OPTIONS_PAR_DEFAUT.region,
      poidsLourds:
        typeof partiel.poidsLourds === 'boolean'
          ? partiel.poidsLourds
          : OPTIONS_PAR_DEFAUT.poidsLourds,
      dureeMinutes: Number.isFinite(partiel.dureeMinutes)
        ? Number(partiel.dureeMinutes)
        : OPTIONS_PAR_DEFAUT.dureeMinutes,
    };
  }
}
