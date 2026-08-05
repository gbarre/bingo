import { Catalogue, Critere, Quota, Rarete, Region, Zone, ZONES } from './models';

/**
 * Validation du YAML chargé au runtime.
 *
 * Le fichier n'est pas typé par le compilateur : une faute de frappe dans un
 * commit de critères doit produire un message lisible, pas un `undefined` qui
 * se propage jusqu'à la grille.
 */

class ErreurCatalogue extends Error {
  constructor(chemin: string, message: string) {
    super(`criteres.yaml — ${chemin} : ${message}`);
    this.name = 'ErreurCatalogue';
  }
}

export function analyserCatalogue(brut: unknown): Catalogue {
  const racine = objet(brut, 'racine');

  const version = Number(racine['version']);
  if (!Number.isInteger(version) || version < 1) {
    throw new ErreurCatalogue('version', 'entier positif attendu');
  }

  const listes = lireListes(racine['listes'], 'listes');
  const regions = lireRegions(racine['regions']);
  const criteres = lireCriteres(racine['criteres'], listes, regions);
  const quotas = lireQuotas(racine['quotas'], criteres);

  return { version, listes, regions, criteres, quotas };
}

function lireListes(brut: unknown, chemin: string): Record<string, readonly string[]> {
  const source = objet(brut, chemin);
  const listes: Record<string, readonly string[]> = {};
  for (const [nom, valeurs] of Object.entries(source)) {
    if (!Array.isArray(valeurs) || valeurs.length === 0) {
      throw new ErreurCatalogue(`${chemin}.${nom}`, 'tableau non vide attendu');
    }
    listes[nom] = valeurs.map((valeur, index) => {
      if (typeof valeur === 'string' && valeur.length > 0) {
        return valeur;
      }
      if (typeof valeur === 'number') {
        return String(valeur);
      }
      throw new ErreurCatalogue(`${chemin}.${nom}[${index}]`, 'chaîne attendue');
    });
  }
  return listes;
}

function lireRegions(brut: unknown): readonly Region[] {
  if (brut === undefined || brut === null) {
    return [];
  }
  const source = objet(brut, 'regions');
  return Object.entries(source).map(([id, valeur]) => {
    const region = objet(valeur, `regions.${id}`);
    const nom = region['nom'];
    if (typeof nom !== 'string' || nom.length === 0) {
      throw new ErreurCatalogue(`regions.${id}.nom`, 'chaîne attendue');
    }
    const listes =
      region['listes'] === undefined ? {} : lireListes(region['listes'], `regions.${id}.listes`);
    return { id, nom, listes };
  });
}

function lireCriteres(
  brut: unknown,
  listes: Record<string, readonly string[]>,
  regions: readonly Region[],
): readonly Critere[] {
  if (!Array.isArray(brut) || brut.length === 0) {
    throw new ErreurCatalogue('criteres', 'tableau non vide attendu');
  }

  const identifiants = new Set<string>();
  return brut.map((valeur, index) => {
    const chemin = `criteres[${index}]`;
    const critere = objet(valeur, chemin);

    const id = critere['id'];
    if (typeof id !== 'string' || id.length === 0) {
      throw new ErreurCatalogue(`${chemin}.id`, 'chaîne attendue');
    }
    if (identifiants.has(id)) {
      throw new ErreurCatalogue(`${chemin}.id`, `identifiant dupliqué « ${id} »`);
    }
    identifiants.add(id);

    const modele = critere['modele'];
    if (typeof modele !== 'string' || modele.length === 0) {
      throw new ErreurCatalogue(`${chemin}.modele`, 'chaîne attendue');
    }

    const categorie = critere['categorie'];
    if (typeof categorie !== 'string' || categorie.length === 0) {
      throw new ErreurCatalogue(`${chemin}.categorie`, 'chaîne attendue');
    }

    const rarete = Number(critere['rarete']);
    if (!Number.isInteger(rarete) || rarete < 1 || rarete > 5) {
      throw new ErreurCatalogue(`${chemin}.rarete`, 'entier de 1 à 5 attendu');
    }

    const icone = critere['icone'];
    if (typeof icone !== 'string' || icone.length === 0) {
      throw new ErreurCatalogue(`${chemin}.icone`, 'chaîne attendue');
    }

    const variables = lireVariables(critere['variables'], chemin, listes, regions);
    verifierModele(modele, variables, chemin);

    return {
      id,
      modele,
      variables,
      categorie,
      rarete: rarete as Rarete,
      zones: lireZones(critere['zones'], chemin),
      tags: lireTags(critere['tags'], chemin),
      icone,
    };
  });
}

function lireVariables(
  brut: unknown,
  chemin: string,
  listes: Record<string, readonly string[]>,
  regions: readonly Region[],
): Record<string, string> {
  if (brut === undefined || brut === null) {
    return {};
  }
  const source = objet(brut, `${chemin}.variables`);
  const variables: Record<string, string> = {};
  for (const [nom, liste] of Object.entries(source)) {
    if (typeof liste !== 'string') {
      throw new ErreurCatalogue(`${chemin}.variables.${nom}`, 'nom de liste attendu');
    }
    const connue =
      Object.hasOwn(listes, liste) || regions.some((region) => Object.hasOwn(region.listes, liste));
    if (!connue) {
      throw new ErreurCatalogue(`${chemin}.variables.${nom}`, `liste inconnue « ${liste} »`);
    }
    variables[nom] = liste;
  }
  return variables;
}

function verifierModele(
  modele: string,
  variables: Record<string, string>,
  chemin: string,
): void {
  for (const occurrence of modele.matchAll(/\{([^{}]+)\}/g)) {
    const nom = occurrence[1];
    if (!Object.hasOwn(variables, nom)) {
      throw new ErreurCatalogue(`${chemin}.modele`, `variable non déclarée « ${nom} »`);
    }
  }
}

function lireZones(brut: unknown, chemin: string): readonly Zone[] {
  if (brut === undefined || brut === null) {
    return [];
  }
  if (!Array.isArray(brut)) {
    throw new ErreurCatalogue(`${chemin}.zones`, 'tableau attendu');
  }
  return brut.map((valeur) => {
    const zone = ZONES.find((connue) => connue === valeur);
    if (!zone) {
      throw new ErreurCatalogue(`${chemin}.zones`, `zone inconnue « ${String(valeur)} »`);
    }
    return zone;
  });
}

function lireTags(brut: unknown, chemin: string): readonly string[] {
  if (brut === undefined || brut === null) {
    return [];
  }
  if (!Array.isArray(brut)) {
    throw new ErreurCatalogue(`${chemin}.tags`, 'tableau attendu');
  }
  return brut.map((valeur, index) => {
    if (typeof valeur !== 'string' || valeur.length === 0) {
      throw new ErreurCatalogue(`${chemin}.tags[${index}]`, 'chaîne attendue');
    }
    return valeur;
  });
}

function lireQuotas(brut: unknown, criteres: readonly Critere[]): Record<string, Quota> {
  if (brut === undefined || brut === null) {
    return {};
  }
  const source = objet(brut, 'quotas');
  const categories = new Set(criteres.map((critere) => critere.categorie));
  const quotas: Record<string, Quota> = {};
  for (const [categorie, valeur] of Object.entries(source)) {
    if (!categories.has(categorie)) {
      throw new ErreurCatalogue(`quotas.${categorie}`, 'catégorie sans critère');
    }
    const bornes = objet(valeur, `quotas.${categorie}`);
    const min = Number(bornes['min'] ?? 0);
    const max = Number(bornes['max'] ?? Number.MAX_SAFE_INTEGER);
    if (!Number.isInteger(min) || min < 0 || !Number.isInteger(max) || max < min) {
      throw new ErreurCatalogue(`quotas.${categorie}`, '0 ≤ min ≤ max attendu');
    }
    quotas[categorie] = { min, max };
  }
  return quotas;
}

function objet(valeur: unknown, chemin: string): Record<string, unknown> {
  if (typeof valeur !== 'object' || valeur === null || Array.isArray(valeur)) {
    throw new ErreurCatalogue(chemin, 'objet attendu');
  }
  return valeur as Record<string, unknown>;
}
