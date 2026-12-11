import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { AppState, Platform } from 'react-native';

import {
  ajouterDemandeHorsLigne,
  chargerFileAttenteIA,
  genererIdDemandeUnique,
  supprimerDemandeFile,
  traiterFileAttenteAuRetourReseau,
  viderDemandesInterpretees,
} from '@/services/ai-offline-queue';
import {
  DemandeIAEnFile,
  DemandeIAReponse,
  DemandeIARequete,
  ModeValidation,
  Proposition,
  TypeSaisie,
} from '@/types/api';

interface AIContextValue {
  texteDemande: string;
  setTexteDemande: (t: string) => void;
  typeSaisie: TypeSaisie;
  setTypeSaisie: (t: TypeSaisie) => void;
  modeValidation: ModeValidation;
  setModeValidation: (m: ModeValidation) => void;
  derniereReponse: DemandeIAReponse | null;
  setDerniereReponse: (r: DemandeIAReponse | null) => void;
  propositionActive: Proposition | null;
  setPropositionActive: (p: Proposition | null) => void;
  reinitialiserDemande: () => void;

  // File d'attente hors ligne & reconnexion (US17)
  estHorsLigne: boolean;
  setEstHorsLigne: (horsLigne: boolean) => void;
  fileAttenteIA: DemandeIAEnFile[];
  nbEnAttenteReseau: number;
  traitementFileEnCours: boolean;
  soumettreDemandeAvecFileHorsLigne: (
    requete: DemandeIARequete,
    mode: ModeValidation
  ) => Promise<{
    miseEnFile: boolean;
    doublonEvite: boolean;
    reponse?: DemandeIAReponse;
    elementFile?: DemandeIAEnFile;
  }>;
  synchroniserFileAuRetourReseau: (options?: {
    forcerMockSiHorsLigne?: boolean;
  }) => Promise<{
    nbTraitees: number;
    premiereReponseInterpretee?: {
      element: DemandeIAEnFile;
      reponse: DemandeIAReponse;
    };
  }>;
  retirerDemandeFile: (id: string) => Promise<void>;
  nettoyerDemandesInterpretees: () => Promise<void>;
  ouvrirPropositionDepuisFile: (item: DemandeIAEnFile) => void;
}

const AIContext = createContext<AIContextValue | undefined>(undefined);

async function verifierConnexionReseau(): Promise<boolean> {
  if (Platform.OS === 'web' && typeof navigator !== 'undefined') {
    return navigator.onLine;
  }
  try {
    const netInfoMod = await import('@react-native-community/netinfo').catch(() => null);
    if (netInfoMod?.default) {
      const state = await netInfoMod.default.fetch();
      return Boolean(state.isConnected && state.isInternetReachable !== false);
    }
  } catch {
    // Repli optimiste si NetInfo n'est pas installé
  }
  return true;
}

export function AIProvider({ children }: { children: React.ReactNode }) {
  const [texteDemande, setTexteDemande] = useState(
    'Réunion avec Awa jeudi à 14 h pendant une heure.'
  );
  const [typeSaisie, setTypeSaisie] = useState<TypeSaisie>('texte');
  const [modeValidation, setModeValidation] = useState<ModeValidation>('apercu');
  const [derniereReponse, setDerniereReponse] = useState<DemandeIAReponse | null>(null);
  const [propositionActive, setPropositionActive] = useState<Proposition | null>(null);

  const [estHorsLigne, setEstHorsLigne] = useState(false);
  const [fileAttenteIA, setFileAttenteIA] = useState<DemandeIAEnFile[]>([]);
  const [traitementFileEnCours, setTraitementFileEnCours] = useState(false);

  const reinitialiserDemande = () => {
    setTexteDemande('');
    setTypeSaisie('texte');
    setDerniereReponse(null);
    setPropositionActive(null);
  };

  const synchroniserFileAuRetourReseau = useCallback(
    async (options?: { forcerMockSiHorsLigne?: boolean }) => {
      setTraitementFileEnCours(true);
      try {
        const rapport = await traiterFileAttenteAuRetourReseau(options);
        setFileAttenteIA(rapport.file);

        if (rapport.premiereReponseInterpretee) {
          setDerniereReponse(rapport.premiereReponseInterpretee.reponse);
          setPropositionActive(
            rapport.premiereReponseInterpretee.reponse.propositions?.[0] ?? null
          );
        }

        return {
          nbTraitees: rapport.nbTraitees,
          premiereReponseInterpretee: rapport.premiereReponseInterpretee,
        };
      } finally {
        setTraitementFileEnCours(false);
      }
    },
    []
  );

  // Chargement initial de la file persistée + écoute des changements réseau / retour app
  useEffect(() => {
    let actif = true;

    (async () => {
      const fileChargee = await chargerFileAttenteIA();
      if (!actif) return;
      setFileAttenteIA(fileChargee);

      const enLigne = await verifierConnexionReseau();
      if (!actif) return;
      setEstHorsLigne(!enLigne);

      if (enLigne && fileChargee.some((i) => i.statut === 'en_attente_reseau')) {
        await synchroniserFileAuRetourReseau();
      }
    })();

    // Écoute navigateur Web (`online` / `offline`)
    const handleOnline = async () => {
      if (!actif) return;
      setEstHorsLigne(false);
      await synchroniserFileAuRetourReseau();
    };
    const handleOffline = () => {
      if (!actif) return;
      setEstHorsLigne(true);
    };

    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      window.addEventListener('online', handleOnline);
      window.addEventListener('offline', handleOffline);
    }

    // Écoute retour au premier plan mobile (`AppState`)
    const appStateSub = AppState.addEventListener('change', async (nextState) => {
      if (nextState === 'active' && actif) {
        const enLigne = await verifierConnexionReseau();
        setEstHorsLigne(!enLigne);
        if (enLigne) {
          await synchroniserFileAuRetourReseau();
        }
      }
    });

    // Écoute `@react-native-community/netinfo` si disponible
    let unsubscribeNetInfo: (() => void) | undefined;
    import('@react-native-community/netinfo')
      .then((mod) => {
        if (!actif || !mod?.default) return;
        unsubscribeNetInfo = mod.default.addEventListener(async (state) => {
          if (!actif) return;
          const connecte = Boolean(state.isConnected && state.isInternetReachable !== false);
          setEstHorsLigne(!connecte);
          if (connecte) {
            await synchroniserFileAuRetourReseau();
          }
        });
      })
      .catch(() => {});

    return () => {
      actif = false;
      if (Platform.OS === 'web' && typeof window !== 'undefined') {
        window.removeEventListener('online', handleOnline);
        window.removeEventListener('offline', handleOffline);
      }
      appStateSub.remove();
      if (unsubscribeNetInfo) unsubscribeNetInfo();
    };
  }, [synchroniserFileAuRetourReseau]);

  const soumettreDemandeAvecFileHorsLigne = useCallback(
    async (requete: DemandeIARequete, mode: ModeValidation) => {
      const clientRequestId = requete.clientRequestId || genererIdDemandeUnique();
      const requeteComplete: DemandeIARequete = {
        ...requete,
        clientRequestId,
        dateReference: requete.dateReference || new Date().toISOString(),
      };

      const enLigne = await verifierConnexionReseau();
      if (estHorsLigne || !enLigne) {
        const ajout = await ajouterDemandeHorsLigne(requeteComplete, mode);
        setFileAttenteIA(ajout.file);
        return {
          miseEnFile: true,
          doublonEvite: ajout.doublonEvite,
          elementFile: ajout.element,
        };
      }

      const { envoyerDemandeIA } = await import('@/services/ai-service');
      const { estErreurReseauOuIndisponible } = await import('@/services/api-client');

      try {
        const reponse = await envoyerDemandeIA(requeteComplete, mode, {
          idempotencyKey: clientRequestId,
        });
        setDerniereReponse(reponse);
        setPropositionActive(reponse.propositions?.[0] ?? null);
        return {
          miseEnFile: false,
          doublonEvite: false,
          reponse,
        };
      } catch (err) {
        if (estErreurReseauOuIndisponible(err)) {
          setEstHorsLigne(true);
          const ajout = await ajouterDemandeHorsLigne(requeteComplete, mode);
          setFileAttenteIA(ajout.file);
          return {
            miseEnFile: true,
            doublonEvite: ajout.doublonEvite,
            elementFile: ajout.element,
          };
        }
        throw err;
      }
    },
    [estHorsLigne]
  );

  const retirerDemandeFile = useCallback(async (id: string) => {
    const maj = await supprimerDemandeFile(id);
    setFileAttenteIA(maj);
  }, []);

  const nettoyerDemandesInterpretees = useCallback(async () => {
    const maj = await viderDemandesInterpretees();
    setFileAttenteIA(maj);
  }, []);

  const ouvrirPropositionDepuisFile = useCallback((item: DemandeIAEnFile) => {
    if (item.reponseIA) {
      setDerniereReponse(item.reponseIA);
      setPropositionActive(item.reponseIA.propositions?.[0] ?? null);
    }
  }, []);

  const nbEnAttenteReseau = fileAttenteIA.filter(
    (i) => i.statut === 'en_attente_reseau' || i.statut === 'en_cours_traitement'
  ).length;

  return (
    <AIContext.Provider
      value={{
        texteDemande,
        setTexteDemande,
        typeSaisie,
        setTypeSaisie,
        modeValidation,
        setModeValidation,
        derniereReponse,
        setDerniereReponse,
        propositionActive,
        setPropositionActive,
        reinitialiserDemande,
        estHorsLigne,
        setEstHorsLigne,
        fileAttenteIA,
        nbEnAttenteReseau,
        traitementFileEnCours,
        soumettreDemandeAvecFileHorsLigne,
        synchroniserFileAuRetourReseau,
        retirerDemandeFile,
        nettoyerDemandesInterpretees,
        ouvrirPropositionDepuisFile,
      }}>
      {children}
    </AIContext.Provider>
  );
}

export function useAI() {
  const ctx = useContext(AIContext);
  if (!ctx) {
    throw new Error('useAI doit être utilisé dans un AIProvider');
  }
  return ctx;
}
