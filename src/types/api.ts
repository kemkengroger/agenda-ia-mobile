export type TypeSaisie = 'texte' | 'voix';
export type ModeValidation = 'apercu' | 'automatique';
export type ActionProposition = 'ajout' | 'modification' | 'suppression';
export type StatutProposition = 'en_attente' | 'appliquee' | 'validee' | 'annulee';
export type StatutDemandeIA = 'traite' | 'precision_requise';
export type StatutFileAttenteIA =
  | 'en_attente_reseau'
  | 'en_cours_traitement'
  | 'interpretee'
  | 'precision_requise'
  | 'erreur';

export interface EvenementSaisie {
  titre: string;
  dateDebut: string;
  dateFin: string;
  lieu?: string | null;
  description?: string | null;
  recurrence?: string | null;
}

export interface Evenement extends EvenementSaisie {
  id: number;
}

export interface CreneauAlternatif {
  dateDebut: string;
  dateFin: string;
}

export interface Proposition {
  id: number;
  action: ActionProposition;
  statut: StatutProposition;
  evenement?: EvenementSaisie;
  evenementCibleId?: number | null;
  conflits?: Evenement[];
  alternatives?: CreneauAlternatif[];
  messageIA?: string | null;
}

export interface DemandeIARequete {
  texte: string;
  typeSaisie: TypeSaisie;
  fuseauHoraire: string;
  dateReference?: string;
  clientRequestId?: string;
}

export interface DemandeIAReponse {
  demandeId: number;
  statut: StatutDemandeIA;
  question?: string | null;
  propositions?: Proposition[];
}

export interface PropositionAppliquee {
  proposition: Proposition;
  evenement?: Evenement;
}

export interface ErreurAPI {
  code: string;
  message: string;
  details?: { champ: string; message: string }[];
}

export interface DemandeIAEnFile {
  id: string; // Identifiant unique côté client (anti-doublon / idempotence)
  empreinteDemande: string; // Empreinte normalisée (texte + type + fuseau + fenêtre temporelle)
  requete: DemandeIARequete;
  modeValidation: ModeValidation;
  dateCreation: string; // ISO 8601 au moment de la saisie hors ligne
  statut: StatutFileAttenteIA;
  tentatives: number;
  dernierErreur?: string | null;
  reponseIA?: DemandeIAReponse | null;
}
