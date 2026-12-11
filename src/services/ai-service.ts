import { File } from 'expo-file-system';
import { Platform } from 'react-native';

import { AI_TIMEOUT_MS, apiRequest } from './api-client';
import {
  DemandeIAReponse,
  DemandeIARequete,
  EvenementSaisie,
  ModeValidation,
  Proposition,
  PropositionAppliquee,
} from '@/types/api';

const USE_MOCK_FALLBACK = process.env.EXPO_PUBLIC_AI_MOCKS === 'true';

function buildMockResponse(
  requete: DemandeIARequete,
  mode: ModeValidation
): DemandeIAReponse {
  const texteLower = requete.texte.toLowerCase();
  const demandeAgenda = /\b(planifier|planifie|programmer|programme|ajouter|ajoute|créer|crée|modifier|modifie|déplacer|déplace|reprogrammer|reprogramme|supprimer|supprime|annuler|annule|créneau|disponible|agenda|calendrier|événements?)\b/i.test(
    requete.texte
  );

  if (!demandeAgenda) {
    return {
      demandeId: null,
      statut: 'conversation',
      message: /^(bonjour|salut|hello|coucou)\b/i.test(texteLower.trim())
        ? 'Bonjour ! Je peux discuter avec vous librement, ou consulter votre agenda si vous le souhaitez.'
        : 'Je vous écoute. Si votre demande concerne votre agenda, dites-moi ce que vous souhaitez vérifier ou planifier.',
      propositions: [],
    };
  }

  if (/\b(supprimer|supprime|annuler|annule|modifier|modifie|déplacer|déplace)\b/i.test(requete.texte)) {
    return {
      demandeId: null,
      statut: 'conversation',
      message: 'Le mode simulation ne peut pas modifier votre véritable agenda. Désactivez les mocks pour effectuer cette action.',
      propositions: [],
    };
  }

  // Cas ambigu (precision_requise)
  if (texteLower.includes('rendez-vous') && !texteLower.match(/\d+\s*h/)) {
    return {
      demandeId: Math.floor(Math.random() * 1000) + 100,
      statut: 'precision_requise',
      question: 'À quelle heure souhaitez-vous planifier cet événement ?',
      propositions: [],
    };
  }

  // Cas standard conforme à la maquette ("Réunion avec Awa jeudi à 14 h pendant une heure.")
  const isAwaMeeting = texteLower.includes('awa') || texteLower.includes('14');
  const titre = isAwaMeeting
    ? 'Réunion avec Awa'
    : requete.texte.trim().slice(0, 45) || 'Nouvel événement IA';

  const hasConflict = texteLower.includes('simuler un conflit');

  return {
    demandeId: 42,
    statut: 'traite',
    question: null,
    propositions: [
      {
        id: 101,
        action: 'ajout',
        statut: mode === 'automatique' && !hasConflict ? 'appliquee' : 'en_attente',
        evenement: {
          titre,
          dateDebut: '2026-11-19T14:00:00+01:00',
          dateFin: '2026-11-19T15:00:00+01:00',
          lieu: 'Non précisé (En ligne ou Bureau)',
          description: `Généré depuis la demande : "${requete.texte}"`,
          recurrence: null,
        },
        evenementCibleId: null,
        conflits: hasConflict
          ? [
              {
                id: 7,
                titre: 'Cours de conception SI',
                dateDebut: '2026-11-19T14:00:00+01:00',
                dateFin: '2026-11-19T15:30:00+01:00',
                lieu: 'Salle B2',
              },
            ]
          : [],
        alternatives: hasConflict
          ? [
              {
                dateDebut: '2026-11-19T15:30:00+01:00',
                dateFin: '2026-11-19T16:30:00+01:00',
              },
            ]
          : [],
        messageIA: hasConflict
          ? 'Conflit d’horaires détecté. Vous avez déjà « Cours de conception SI » de 14:00 à 15:30. Créneau libre optimal proposé : 15:30 – 16:30.'
          : null,
      },
    ],
  };
}

export async function envoyerDemandeIA(
  requete: DemandeIARequete,
  mode: ModeValidation = 'apercu'
): Promise<DemandeIAReponse> {
  try {
    return await apiRequest<DemandeIAReponse>('/ai/requests', {
      method: 'POST',
      body: JSON.stringify(requete),
      timeoutMs: AI_TIMEOUT_MS,
    });
  } catch (error) {
    if (USE_MOCK_FALLBACK) {
      await new Promise((resolve) => setTimeout(resolve, 650));
      return buildMockResponse(requete, mode);
    }
    throw error;
  }
}

export async function validerPropositionIA(
  propositionId: number,
  options?: {
    corrections?: EvenementSaisie;
    confirmerConflit?: boolean;
    propositionFallback?: Proposition;
  }
): Promise<PropositionAppliquee> {
  const query = options?.confirmerConflit ? '?confirmerConflit=true' : '';
  try {
    return await apiRequest<PropositionAppliquee>(
      `/ai/proposals/${propositionId}/validate${query}`,
      {
        method: 'POST',
        body: options?.corrections
          ? JSON.stringify({ corrections: options.corrections })
          : undefined,
      }
    );
  } catch (error) {
    if (USE_MOCK_FALLBACK && options?.propositionFallback) {
      if (options.propositionFallback.action !== 'ajout') {
        throw error;
      }
      await new Promise((resolve) => setTimeout(resolve, 400));
      const proposition = {
        ...options.propositionFallback,
        statut: 'validee' as const,
      };

      const evtSaisie = options.corrections ||
        options.propositionFallback.evenement || {
          titre: 'Événement validé',
          dateDebut: '2026-11-19T15:30:00+01:00',
          dateFin: '2026-11-19T16:30:00+01:00',
        };
      return {
          proposition: { ...proposition, evenement: evtSaisie },
        evenement: {
          id: 999,
          ...evtSaisie,
        },
      };
    }
    throw error;
  }
}

export async function annulerPropositionIA(
  propositionId: number,
  propositionFallback?: Proposition
): Promise<Proposition> {
  try {
    return await apiRequest<Proposition>(`/ai/proposals/${propositionId}/cancel`, {
      method: 'POST',
    });
  } catch (error) {
    if (USE_MOCK_FALLBACK && propositionFallback) {
      await new Promise((resolve) => setTimeout(resolve, 300));
      return {
        ...propositionFallback,
        statut: 'annulee',
      };
    }
    throw error;
  }
}

export async function transcrireAudio(uri: string): Promise<string> {
  let fichierAudio: Blob;
  let nomFichier = 'enregistrement.webm';
  if (Platform.OS === 'web') {
    fichierAudio = await (await fetch(uri)).blob();
  } else {
    const fichierLocal = new File(uri);
    fichierAudio = fichierLocal;
    nomFichier = fichierLocal.name;
  }

  const donnees = new FormData();
  donnees.append('audio', fichierAudio, nomFichier);

  const reponse = await apiRequest<{ transcription: string }>('/ai/transcriptions', {
    method: 'POST',
    body: donnees,
    timeoutMs: 270000,
  });
  return reponse.transcription;
}
