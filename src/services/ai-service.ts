import { AI_TIMEOUT_MS, apiRequest } from './api-client';
import {
  DemandeIAReponse,
  DemandeIARequete,
  EvenementSaisie,
  ModeValidation,
  Proposition,
  PropositionAppliquee,
} from '@/types/api';

// Active les mocks fidèles au contrat OpenAPI quand le serveur mock/gateway n'est pas démarré
const USE_MOCK_FALLBACK = true;

function buildMockResponse(
  requete: DemandeIARequete,
  mode: ModeValidation
): DemandeIAReponse {
  const texteLower = requete.texte.toLowerCase();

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

  const hasConflict = isAwaMeeting || texteLower.includes('conflit');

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
  mode: ModeValidation = 'apercu',
  options?: {
    idempotencyKey?: string;
    allowMockFallback?: boolean;
  }
): Promise<DemandeIAReponse> {
  const autoriserMock = options?.allowMockFallback ?? USE_MOCK_FALLBACK;
  try {
    return await apiRequest<DemandeIAReponse>('/ai/requests', {
      method: 'POST',
      body: JSON.stringify(requete),
      timeoutMs: AI_TIMEOUT_MS,
      idempotencyKey: options?.idempotencyKey,
    });
  } catch (error) {
    if (autoriserMock) {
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
      await new Promise((resolve) => setTimeout(resolve, 400));
      const evtSaisie = options.corrections ||
        options.propositionFallback.evenement || {
          titre: 'Événement validé',
          dateDebut: '2026-11-19T15:30:00+01:00',
          dateFin: '2026-11-19T16:30:00+01:00',
        };
      return {
        proposition: {
          ...options.propositionFallback,
          statut: 'validee',
          evenement: evtSaisie,
        },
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
