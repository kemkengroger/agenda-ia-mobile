import React, { createContext, useContext, useState } from 'react';
import {
  DemandeIAReponse,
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
}

const AIContext = createContext<AIContextValue | undefined>(undefined);

export function AIProvider({ children }: { children: React.ReactNode }) {
  const [texteDemande, setTexteDemande] = useState(
    'Réunion avec Awa jeudi à 14 h pendant une heure.'
  );
  const [typeSaisie, setTypeSaisie] = useState<TypeSaisie>('texte');
  const [modeValidation, setModeValidation] = useState<ModeValidation>('apercu');
  const [derniereReponse, setDerniereReponse] = useState<DemandeIAReponse | null>(null);
  const [propositionActive, setPropositionActive] = useState<Proposition | null>(null);

  const reinitialiserDemande = () => {
    setTexteDemande('');
    setTypeSaisie('texte');
    setDerniereReponse(null);
    setPropositionActive(null);
  };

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
