import React, { createContext, useContext, useState } from 'react';
import {
  DemandeIAReponse,
  Proposition,
  TypeSaisie,
} from '@/types/api';

export type MessageAssistant = {
  role: 'user' | 'assistant';
  texte: string;
  type?: 'question' | 'success' | 'proposal';
  proposition?: Proposition;
  actionStatus?: 'pending' | 'processing' | 'validated' | 'cancelled';
  actionError?: string;
};

interface AIContextValue {
  texteDemande: string;
  setTexteDemande: (t: string) => void;
  typeSaisie: TypeSaisie;
  setTypeSaisie: (t: TypeSaisie) => void;
  derniereReponse: DemandeIAReponse | null;
  setDerniereReponse: (r: DemandeIAReponse | null) => void;
  propositionActive: Proposition | null;
  setPropositionActive: (p: Proposition | null) => void;
  propositionsEnAttente: Proposition[];
  setPropositionsEnAttente: (propositions: Proposition[]) => void;
  conversation: MessageAssistant[];
  ajouterMessage: (message: MessageAssistant) => void;
  mettreAJourMessage: (index: number, changements: Partial<MessageAssistant>) => void;
  demandeAClarifier: string | null;
  setDemandeAClarifier: (texte: string | null) => void;
  reinitialiserDemande: () => void;
}

const AIContext = createContext<AIContextValue | undefined>(undefined);

export function AIProvider({ children }: { children: React.ReactNode }) {
  const [texteDemande, setTexteDemande] = useState('');
  const [typeSaisie, setTypeSaisie] = useState<TypeSaisie>('texte');
  const [derniereReponse, setDerniereReponse] = useState<DemandeIAReponse | null>(null);
  const [propositionActive, setPropositionActive] = useState<Proposition | null>(null);
  const [propositionsEnAttente, setPropositionsEnAttente] = useState<Proposition[]>([]);
  const [conversation, setConversation] = useState<MessageAssistant[]>([]);
  const [demandeAClarifier, setDemandeAClarifier] = useState<string | null>(null);

  const ajouterMessage = (message: MessageAssistant) => {
    setConversation((current) => [...current, message]);
  };

  const mettreAJourMessage = (index: number, changements: Partial<MessageAssistant>) => {
    setConversation((current) => current.map((message, messageIndex) => (
      messageIndex === index ? { ...message, ...changements } : message
    )));
  };

  const reinitialiserDemande = () => {
    setTexteDemande('');
    setTypeSaisie('texte');
    setDerniereReponse(null);
    setPropositionActive(null);
    setPropositionsEnAttente([]);
    setConversation([]);
    setDemandeAClarifier(null);
  };

  return (
    <AIContext.Provider
      value={{
        texteDemande,
        setTexteDemande,
        typeSaisie,
        setTypeSaisie,
        derniereReponse,
        setDerniereReponse,
        propositionActive,
        setPropositionActive,
        propositionsEnAttente,
        setPropositionsEnAttente,
        conversation,
        ajouterMessage,
        mettreAJourMessage,
        demandeAClarifier,
        setDemandeAClarifier,
        reinitialiserDemande,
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
