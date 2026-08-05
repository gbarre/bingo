import {
  ChangeDetectionStrategy,
  Component,
  DOCUMENT,
  DestroyRef,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, ParamMap, RouterLink } from '@angular/router';
import { map } from 'rxjs';

import { graineValide, normaliserGraine } from '../../core/alea';
import { casesGagnantes, nombreDeBingos } from '../../core/bingo';
import { CriteresService } from '../../core/criteres.service';
import { GenerationService } from '../../core/generation.service';
import { Grille as GrilleModele, PROGRESSION_VIDE, Progression } from '../../core/models';
import { depuisParametres, indexCaseOfferte, versParametres } from '../../core/options';
import { ProgressionService } from '../../core/progression.service';
import { QrCode } from '../../shared/qr-code/qr-code';
import { WakeLockService } from '../../core/wake-lock.service';

/** Vibration jouée à chaque nouvelle ligne complète. */
const VIBRATION_BINGO = [90, 60, 90, 60, 200];

@Component({
  selector: 'app-grille',
  imports: [RouterLink, QrCode],
  templateUrl: './grille.html',
  styleUrl: './grille.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Grille {
  private readonly route = inject(ActivatedRoute);
  private readonly document = inject(DOCUMENT);
  private readonly criteres = inject(CriteresService);
  private readonly generation = inject(GenerationService);
  private readonly progressionService = inject(ProgressionService);

  protected readonly wakeLock = inject(WakeLockService);

  protected readonly graine = toSignal(
    this.route.paramMap.pipe(map((params) => normaliserGraine(params.get('graine') ?? ''))),
    { initialValue: '' },
  );

  /** Les options font partie de l'identité de la grille : elles voyagent dans l'URL. */
  protected readonly options = toSignal(
    this.route.queryParamMap.pipe(map((params) => depuisParametres(enregistrement(params)))),
    { initialValue: depuisParametres({}) },
  );

  protected readonly chargement = this.criteres.chargement;
  protected readonly erreurCatalogue = this.criteres.erreur;

  private readonly resultat = computed<{ grille: GrilleModele | null; erreur: string | null }>(
    () => {
      const catalogue = this.criteres.catalogue();
      const graine = this.graine();
      if (!catalogue) {
        return { grille: null, erreur: null };
      }
      if (!graineValide(graine)) {
        return { grille: null, erreur: 'Cette graine est invalide (6 caractères attendus).' };
      }
      try {
        return {
          grille: this.generation.genererGrille(catalogue, graine, this.options()),
          erreur: null,
        };
      } catch (erreur) {
        return { grille: null, erreur: erreur instanceof Error ? erreur.message : String(erreur) };
      }
    },
  );

  protected readonly grille = computed(() => this.resultat().grille);
  protected readonly erreurGrille = computed(() => this.resultat().erreur);

  protected readonly progression = signal<Progression>(PROGRESSION_VIDE);
  protected readonly modeJoker = signal(false);
  protected readonly message = signal<string | null>(null);
  protected readonly partageOuvert = signal(false);

  /** Cases affichées : la case remplacée par le joker vient de la réserve. */
  protected readonly cases = computed(() => {
    const grille = this.grille();
    if (!grille) {
      return [];
    }
    const joker = this.progression().joker;
    if (joker === null || grille.reserve.length === 0) {
      return grille.cases;
    }
    return grille.cases.map((caseGrille, index) =>
      index === joker ? grille.reserve[0] : caseGrille,
    );
  });

  /** La case offerte compte comme cochée dès l'ouverture. */
  protected readonly cochees = computed(() => {
    const cochees = new Set(this.progression().cochees);
    const offerte = indexCaseOfferte(this.options().taille);
    if (offerte !== null) {
      cochees.add(offerte);
    }
    return cochees;
  });

  protected readonly score = computed(() =>
    this.cases().reduce(
      (somme, caseGrille, index) => somme + (this.cochees().has(index) ? caseGrille.points : 0),
      0,
    ),
  );

  protected readonly totalPoints = computed(() =>
    this.cases().reduce((somme, caseGrille) => somme + caseGrille.points, 0),
  );

  protected readonly bingos = computed(() =>
    nombreDeBingos(this.options().taille, this.cochees()),
  );

  protected readonly gagnantes = computed(() =>
    casesGagnantes(this.options().taille, this.cochees()),
  );

  protected readonly grillePleine = computed(() => {
    const cases = this.cases();
    return cases.length > 0 && cases.every((_, index) => this.cochees().has(index));
  });

  protected readonly jokerDisponible = computed(
    () => this.progression().joker === null && (this.grille()?.reserve.length ?? 0) > 0,
  );

  protected readonly urlPartage = computed(() => {
    const parametres = new URLSearchParams(versParametres(this.options()));
    return `${this.document.baseURI}#/g/${this.graine()}?${parametres.toString()}`;
  });

  protected readonly partageNatif = 'share' in navigator;

  /** Action déclenchée par l'appui, par opposition à l'état affiché. */
  protected readonly actionEcran = computed(() =>
    this.wakeLock.actif()
      ? "Laisser l'écran s'éteindre normalement"
      : "Garder l'écran allumé pendant la partie",
  );

  constructor() {
    void this.criteres.charger().catch(() => undefined);

    // Rechargement de l'état à chaque changement de graine : la grille, elle,
    // est toujours recalculée.
    effect(() => {
      const graine = this.graine();
      this.progression.set(graine ? this.progressionService.lire(graine) : PROGRESSION_VIDE);
    });

    effect(() => {
      if (this.grille()) {
        this.progressionService.memoriserDernierePartie(this.urlPartage());
      }
    });

    void this.wakeLock.activer();
    inject(DestroyRef).onDestroy(() => void this.wakeLock.desactiver());
  }

  protected basculerCase(index: number): void {
    const caseGrille = this.cases()[index];
    if (!caseGrille || caseGrille.offerte) {
      return;
    }

    if (this.modeJoker()) {
      this.appliquerJoker(index);
      return;
    }

    const avant = this.bingos();
    const cochees = new Set(this.progression().cochees);
    if (!cochees.delete(index)) {
      cochees.add(index);
    }
    this.enregistrer({ ...this.progression(), cochees: [...cochees].sort((a, b) => a - b) });

    if (this.bingos() > avant) {
      navigator.vibrate?.(VIBRATION_BINGO);
    }
  }

  protected basculerModeJoker(): void {
    this.modeJoker.update((actif) => !actif);
  }

  protected async basculerWakeLock(): Promise<void> {
    if (this.wakeLock.actif()) {
      await this.wakeLock.desactiver();
    } else {
      await this.wakeLock.activer();
    }
  }

  protected recommencer(): void {
    this.enregistrer(PROGRESSION_VIDE);
    this.modeJoker.set(false);
    this.annoncer('Partie remise à zéro.');
  }

  protected async partager(): Promise<void> {
    const url = this.urlPartage();
    if (this.partageNatif) {
      try {
        await navigator.share({ title: 'Bingo des voitures', text: 'Ma grille :', url });
        return;
      } catch {
        // Partage annulé : on retombe sur la copie du lien.
      }
    }
    await this.copierLien();
  }

  protected async copierLien(): Promise<void> {
    try {
      await navigator.clipboard.writeText(this.urlPartage());
      this.annoncer('Lien copié.');
    } catch {
      this.annoncer('Copie impossible : sélectionnez le lien à la main.');
    }
  }

  protected basculerPartage(): void {
    this.partageOuvert.update((ouvert) => !ouvert);
  }

  /** Le joker retire une case jugée impossible et la remplace par la réserve. */
  private appliquerJoker(index: number): void {
    this.modeJoker.set(false);
    if (!this.jokerDisponible()) {
      return;
    }
    const cochees = this.progression().cochees.filter((coche) => coche !== index);
    this.enregistrer({ cochees, joker: index });
    this.annoncer('Joker utilisé : la case a été remplacée.');
  }

  private enregistrer(progression: Progression): void {
    this.progression.set(progression);
    const graine = this.graine();
    if (graine) {
      this.progressionService.ecrire(graine, progression);
    }
  }

  private annoncer(texte: string): void {
    this.message.set(texte);
  }
}

function enregistrement(params: ParamMap): Record<string, string | undefined> {
  return Object.fromEntries(params.keys.map((cle) => [cle, params.get(cle) ?? undefined]));
}
