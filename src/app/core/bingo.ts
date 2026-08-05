import { Taille } from './models';

/** Lignes, colonnes et diagonales d'une grille carrée. */
export function lignesPossibles(taille: Taille): readonly (readonly number[])[] {
  const lignes: number[][] = [];
  const diagonale: number[] = [];
  const antidiagonale: number[] = [];

  for (let i = 0; i < taille; i++) {
    const ligne: number[] = [];
    const colonne: number[] = [];
    for (let j = 0; j < taille; j++) {
      ligne.push(i * taille + j);
      colonne.push(j * taille + i);
    }
    lignes.push(ligne, colonne);
    diagonale.push(i * taille + i);
    antidiagonale.push(i * taille + (taille - 1 - i));
  }

  lignes.push(diagonale, antidiagonale);
  return lignes;
}

/** Index des cases appartenant à au moins une ligne complète. */
export function casesGagnantes(taille: Taille, cochees: ReadonlySet<number>): Set<number> {
  const gagnantes = new Set<number>();
  for (const ligne of lignesPossibles(taille)) {
    if (ligne.every((index) => cochees.has(index))) {
      ligne.forEach((index) => gagnantes.add(index));
    }
  }
  return gagnantes;
}

/** Nombre de lignes complètes. */
export function nombreDeBingos(taille: Taille, cochees: ReadonlySet<number>): number {
  return lignesPossibles(taille).filter((ligne) => ligne.every((index) => cochees.has(index)))
    .length;
}
