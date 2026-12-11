import { Platform } from 'react-native';

import { envoyerDemandeIA } from '@/services/ai-service';
import { estErreurReseauOuIndisponible } from '@/services/api-client';
import {
  DemandeIAEnFile,
  DemandeIAReponse,
  DemandeIARequete,
  ModeValidation,
} from '@/types/api';

const STORAGE_KEY = '@agenda_ia_mobile/file_demandes_ia_v1';

// Stockage mémoire en secours si le stockage natif/web est indisponible
let memoryFallbackStorage: string | null = null;

async function lireStockageBrut(): Promise<string | null> {
  try {
    if (Platform.OS === 'web' && typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage.getItem(STORAGE_KEY);
    }
    // Tentative dynamique d'AsyncStorage si installé dans le projet
    const asyncStorageMod = await import('@react-native-async-storage/async-storage').catch(
      () => null
    );
    if (asyncStorageMod?.default) {
      return await asyncStorageMod.default.getItem(STORAGE_KEY);
    }
  } catch {
    // Ignore et utilise le repli mémoire
  }
  return memoryFallbackStorage;
}

async function ecrireStockageBrut(valeur: string): Promise<void> {
  memoryFallbackStorage = valeur;
  try {
    if (Platform.OS === 'web' && typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(STORAGE_KEY, valeur);
      return;
    }
    const asyncStorageMod = await import('@react-native-async-storage/async-storage').catch(
      () => null
    );
    if (asyncStorageMod?.default) {
      await asyncStorageMod.default.setItem(STORAGE_KEY, valeur);
    }
  } catch {
    // Le repli mémoire reste actif
  }
}

export function genererIdDemandeUnique(): string {
  const aleatoire = Math.random().toString(36).slice(2, 10);
  return `req-ia-${Date.now().toString(36)}-${aleatoire}`;
}

/**
 * Calcule une empreinte normalisée pour éviter les doublons d'une même demande hors ligne
 * (même texte normalisé, même type de saisie, même fuseau, dans une fenêtre de 2 minutes).
 */
export function calculerEmpreinteDemande(requete: DemandeIARequete): string {
  const texteNormalise = requete.texte.trim().toLowerCase().replace(/\s+/g, ' ');
  const refMs = requete.dateReference ? Date.parse(requete.dateReference) : Date.now();
  const bucket2Min = Number.isNaN(refMs) ? 0 : Math.floor(refMs / (2 * 60 * 1000));
  return `${texteNormalise}|${requete.typeSaisie}|${requete.fuseauHoraire}|${bucket2Min}`;
}

export async function chargerFileAttenteIA(): Promise<DemandeIAEnFile[]> {
  const brut = await lireStockageBrut();
  if (!brut) return [];
  try {
    const parsed = JSON.parse(brut);
    if (!Array.isArray(parsed)) return [];
    // Si l'application avait été coupée pendant un traitement, remettre en attente proprement
    return parsed.map((item: DemandeIAEnFile) =>
      item.statut === 'en_cours_traitement'
        ? { ...item, statut: 'en_attente_reseau' }
        : item
    );
  } catch {
    return [];
  }
}

export async function sauvegarderFileAttenteIA(file: DemandeIAEnFile[]): Promise<void> {
  await ecrireStockageBrut(JSON.stringify(file));
}

export interface ResultatAjoutFile {
  file: DemandeIAEnFile[];
  element: DemandeIAEnFile;
  doublonEvite: boolean;
}

/**
 * Ajoute une demande IA à la file hors ligne sans créer de doublon :
 * - Vérifie l'id (`id` / `clientRequestId`)
 * - Vérifie l'empreinte récente (`empreinteDemande`) sur une demande non encore terminée
 */
export async function ajouterDemandeHorsLigne(
  requete: DemandeIARequete,
  modeValidation: ModeValidation
): Promise<ResultatAjoutFile> {
  const fileActuelle = await chargerFileAttenteIA();
  const id = requete.clientRequestId || genererIdDemandeUnique();
  const empreinte = calculerEmpreinteDemande(requete);

  const existantParId = fileActuelle.find(
    (item) => item.id === id || item.requete.clientRequestId === id
  );
  if (existantParId) {
    return { file: fileActuelle, element: existantParId, doublonEvite: true };
  }

  const doublonActif = fileActuelle.find(
    (item) =>
      item.empreinteDemande === empreinte &&
      (item.statut === 'en_attente_reseau' ||
        item.statut === 'en_cours_traitement' ||
        item.statut === 'interpretee' ||
        item.statut === 'precision_requise')
  );
  if (doublonActif) {
    return { file: fileActuelle, element: doublonActif, doublonEvite: true };
  }

  const nouvelElement: DemandeIAEnFile = {
    id,
    empreinteDemande: empreinte,
    requete: {
      ...requete,
      dateReference: requete.dateReference || new Date().toISOString(),
      clientRequestId: id,
    },
    modeValidation,
    dateCreation: new Date().toISOString(),
    statut: 'en_attente_reseau',
    tentatives: 0,
    dernierErreur: null,
    reponseIA: null,
  };

  const nouvelleFile = [nouvelElement, ...fileActuelle];
  await sauvegarderFileAttenteIA(nouvelleFile);

  return { file: nouvelleFile, element: nouvelElement, doublonEvite: false };
}

export async function supprimerDemandeFile(id: string): Promise<DemandeIAEnFile[]> {
  const fileActuelle = await chargerFileAttenteIA();
  const miseAJour = fileActuelle.filter((item) => item.id !== id);
  await sauvegarderFileAttenteIA(miseAJour);
  return miseAJour;
}

export async function viderDemandesInterpretees(): Promise<DemandeIAEnFile[]> {
  const fileActuelle = await chargerFileAttenteIA();
  const restantes = fileActuelle.filter(
    (item) => item.statut === 'en_attente_reseau' || item.statut === 'en_cours_traitement'
  );
  await sauvegarderFileAttenteIA(restantes);
  return restantes;
}

// Verrou mémoire pour empêcher deux traitements concurrents de la file au retour du réseau
let traitementEnCours = false;

export interface RapportTraitementFile {
  file: DemandeIAEnFile[];
  nbTraitees: number;
  nbEncoreHorsLigne: number;
  premiereReponseInterpretee?: {
    element: DemandeIAEnFile;
    reponse: DemandeIAReponse;
  };
}

/**
 * Traite séquentiellement les demandes en attente au retour du réseau.
 * Chaque demande utilise son `id` comme clé d'idempotence (`Idempotency-Key`) afin d'éviter
 * tout doublon côté serveur même en cas de reconnexion instable.
 */
export async function traiterFileAttenteAuRetourReseau(options?: {
  forcerMockSiHorsLigne?: boolean;
}): Promise<RapportTraitementFile> {
  let file = await chargerFileAttenteIA();

  if (traitementEnCours) {
    return {
      file,
      nbTraitees: 0,
      nbEncoreHorsLigne: file.filter((i) => i.statut === 'en_attente_reseau').length,
    };
  }

  traitementEnCours = true;
  let nbTraitees = 0;
  let premiereReponseInterpretee:
    | { element: DemandeIAEnFile; reponse: DemandeIAReponse }
    | undefined;

  try {
    // Ordre chronologique (du plus ancien au plus récent) pour respecter l'ordre des demandes
    const indicesAtraiter = file
      .map((item, idx) => ({ item, idx }))
      .filter(({ item }) => item.statut === 'en_attente_reseau')
      .reverse();

    for (const { idx } of indicesAtraiter) {
      const courant = file[idx];
      if (!courant) continue;

      // Évite de retraiter une demande déjà interprétée
      if (courant.statut === 'interpretee' && courant.reponseIA) {
        continue;
      }

      file = file.map((item, i) =>
        i === idx
          ? {
              ...item,
              statut: 'en_cours_traitement',
              tentatives: item.tentatives + 1,
              dernierErreur: null,
            }
          : item
      );
      await sauvegarderFileAttenteIA(file);

      try {
        const reponse = await envoyerDemandeIA(courant.requete, courant.modeValidation, {
          idempotencyKey: courant.id,
          allowMockFallback: Boolean(options?.forcerMockSiHorsLigne),
        });

        const statutFinal =
          reponse.statut === 'precision_requise' ? 'precision_requise' : 'interpretee';

        const elementMisAJour: DemandeIAEnFile = {
          ...courant,
          tentatives: courant.tentatives + 1,
          statut: statutFinal,
          reponseIA: reponse,
          dernierErreur: null,
        };

        file = file.map((item, i) => (i === idx ? elementMisAJour : item));
        await sauvegarderFileAttenteIA(file);

        nbTraitees += 1;
        if (!premiereReponseInterpretee && reponse.statut === 'traite') {
          premiereReponseInterpretee = { element: elementMisAJour, reponse };
        }
      } catch (err: any) {
        if (estErreurReseauOuIndisponible(err)) {
          // Toujours sans réseau : remet en attente proprement sans perdre la demande
          file = file.map((item, i) =>
            i === idx
              ? {
                  ...item,
                  statut: 'en_attente_reseau',
                  dernierErreur: 'Connexion indisponible — sera traitée dès le retour du réseau.',
                }
              : item
          );
          await sauvegarderFileAttenteIA(file);
          break;
        } else {
          // Erreur métier (ex: 400 / 429)
          file = file.map((item, i) =>
            i === idx
              ? {
                  ...item,
                  statut: 'erreur',
                  dernierErreur: err?.message || 'Erreur lors de l’interprétation de la demande.',
                }
              : item
          );
          await sauvegarderFileAttenteIA(file);
        }
      }
    }

    return {
      file,
      nbTraitees,
      nbEncoreHorsLigne: file.filter((i) => i.statut === 'en_attente_reseau').length,
      premiereReponseInterpretee,
    };
  } finally {
    traitementEnCours = false;
  }
}
