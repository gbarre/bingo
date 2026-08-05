import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import qrcode from 'qrcode-generator';

const MARGE = 2;

/**
 * QR code rendu en SVG.
 *
 * Les modules sont dessinés dans un unique `path` : pas d'`innerHTML`, pas de
 * canvas, et l'image reste nette quelle que soit la densité de l'écran.
 */
@Component({
  selector: 'app-qr-code',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <svg
      [attr.viewBox]="'0 0 ' + cote() + ' ' + cote()"
      role="img"
      [attr.aria-label]="etiquette()"
      shape-rendering="crispEdges"
    >
      <rect [attr.width]="cote()" [attr.height]="cote()" fill="#fff" />
      <path [attr.d]="chemin()" fill="#000" />
    </svg>
  `,
  styles: `
    :host {
      display: block;
    }

    svg {
      display: block;
      width: 100%;
      height: auto;
      border-radius: 0.5rem;
    }
  `,
})
export class QrCode {
  readonly valeur = input.required<string>();
  readonly etiquette = input('QR code de la grille');

  private readonly code = computed(() => {
    // Type 0 = choix automatique de la version ; correction M, tolérante aux
    // reflets et aux photos prises de travers dans une voiture.
    const qr = qrcode(0, 'M');
    qr.addData(this.valeur());
    qr.make();
    return qr;
  });

  protected readonly cote = computed(() => this.code().getModuleCount() + MARGE * 2);

  protected readonly chemin = computed(() => {
    const qr = this.code();
    const modules = qr.getModuleCount();
    let chemin = '';
    for (let ligne = 0; ligne < modules; ligne++) {
      for (let colonne = 0; colonne < modules; colonne++) {
        if (qr.isDark(ligne, colonne)) {
          chemin += `M${colonne + MARGE} ${ligne + MARGE}h1v1h-1z`;
        }
      }
    }
    return chemin;
  });
}
