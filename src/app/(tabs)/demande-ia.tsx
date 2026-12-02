import { SymbolView } from 'expo-symbols';
import { router } from 'expo-router';
import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAI } from '@/context/ai-context';
import { envoyerDemandeIA } from '@/services/ai-service';

export default function DemandeIAScreen() {
  const {
    texteDemande,
    setTexteDemande,
    typeSaisie,
    setTypeSaisie,
    modeValidation,
    setModeValidation,
    setDerniereReponse,
    setPropositionActive,
    reinitialiserDemande,
  } = useAI();

  const [chargement, setChargement] = useState(false);
  const [enregistrementVoix, setEnregistrementVoix] = useState(false);
  const [questionPrecision, setQuestionPrecision] = useState<string | null>(null);

  const handleToggleDictation = () => {
    if (enregistrementVoix) {
      setEnregistrementVoix(false);
      setTypeSaisie('voix');
      if (!texteDemande.trim()) {
        setTexteDemande('Réunion avec Awa jeudi à 14 h pendant une heure.');
      }
    } else {
      setEnregistrementVoix(true);
      setTypeSaisie('voix');
    }
  };

  const handleAnalyser = async () => {
    if (!texteDemande.trim()) {
      Alert.alert(
        'Demande vide',
        'Veuillez saisir ou dicter un événement avant de lancer l’analyse.'
      );
      return;
    }

    setChargement(true);
    setQuestionPrecision(null);

    try {
      const reponse = await envoyerDemandeIA(
        {
          texte: texteDemande.trim(),
          typeSaisie,
          fuseauHoraire: 'Africa/Douala',
          dateReference: new Date().toISOString(),
        },
        modeValidation
      );

      setDerniereReponse(reponse);

      if (reponse.statut === 'precision_requise' && reponse.question) {
        setQuestionPrecision(reponse.question);
        return;
      }

      const premiereProp = reponse.propositions?.[0] ?? null;
      setPropositionActive(premiereProp);

      // L'écran d'arbitrage UC05 est dans le groupe d'onglets.
      router.push('/apercu-arbitrage');
    } catch (err: any) {
      Alert.alert(
        'Assistant IA indisponible',
        err?.message || 'Impossible d’analyser la demande. Réessayez.'
      );
    } finally {
      setChargement(false);
    }
  };

  const handleAnnuler = () => {
    setEnregistrementVoix(false);
    setQuestionPrecision(null);
    reinitialiserDemande();
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          contentContainerStyle={styles.container}
          keyboardShouldPersistTaps="handled">
          {/* En-tête */}
          <View style={styles.header}>
            <Text style={styles.title}>Nouvelle demande</Text>
            <Text style={styles.subtitle}>
              Décrivez un ou plusieurs événements, ou tout un programme.
            </Text>
          </View>

          {/* Zone de saisie en langage naturel (US12) */}
          <View style={styles.inputCard}>
            <TextInput
              style={styles.textInput}
              multiline
              placeholder="Ex : Réunion avec Awa jeudi à 14 h pendant une heure."
              placeholderTextColor="#6E737D"
              value={texteDemande}
              onChangeText={(val) => {
                setTexteDemande(val);
                if (typeSaisie === 'voix' && !enregistrementVoix) {
                  setTypeSaisie('texte');
                }
              }}
              textAlignVertical="top"
            />
          </View>

          {/* Question si précision requise (OpenAPI: statut precision_requise) */}
          {questionPrecision ? (
            <View style={styles.precisionBanner}>
              <Text style={styles.precisionTitle}>Précision requise par l’IA</Text>
              <Text style={styles.precisionText}>{questionPrecision}</Text>
            </View>
          ) : null}

          {/* Bouton dictée vocale (US15) */}
          <View style={styles.micSection}>
            <Pressable
              onPress={handleToggleDictation}
              style={({ pressed }) => [
                styles.micButton,
                enregistrementVoix && styles.micButtonActive,
                pressed && styles.pressed,
              ]}>
              <SymbolView
                name={{ ios: 'mic.fill', android: 'mic', web: 'mic' }}
                size={28}
                tintColor="#12141D"
              />
            </Pressable>
            <Text style={styles.micHint}>
              {enregistrementVoix
                ? 'Écoute en cours… Touchez pour terminer la dictée'
                : 'Touchez pour dicter ou tapez au clavier'}
            </Text>
          </View>

          {/* Sélecteur Mode aperçu / Mode automatique (US19 / US14) */}
          <View style={styles.modeRow}>
            <Pressable
              onPress={() => setModeValidation('apercu')}
              style={[
                styles.modePill,
                modeValidation === 'apercu' && styles.modePillSelected,
              ]}>
              <Text
                style={[
                  styles.modePillText,
                  modeValidation === 'apercu' && styles.modePillTextSelected,
                ]}>
                Mode aperçu (recommandé)
              </Text>
            </Pressable>

            <Pressable
              onPress={() => setModeValidation('automatique')}
              style={[
                styles.modePill,
                modeValidation === 'automatique' && styles.modePillSelected,
              ]}>
              <Text
                style={[
                  styles.modePillText,
                  modeValidation === 'automatique' && styles.modePillTextSelected,
                ]}>
                Mode automatique
              </Text>
            </Pressable>
          </View>

          <Text style={styles.modeDescription}>
            {modeValidation === 'apercu'
              ? "En mode aperçu, l'IA détecte les conflits et vous soumet des alternatives avant d'inscrire l'événement."
              : "En mode automatique, les ajouts sans conflit sont inscrits directement ; les conflits et modifications restent soumis à validation."}
          </Text>

          {/* Actions basses */}
          <View style={styles.footerActions}>
            <Pressable
              onPress={handleAnalyser}
              disabled={chargement}
              style={({ pressed }) => [
                styles.primaryButton,
                pressed && styles.pressed,
                chargement && styles.disabledButton,
              ]}>
              {chargement ? (
                <ActivityIndicator color="#12141D" />
              ) : (
                <Text style={styles.primaryButtonText}>Analyser et voir l’aperçu</Text>
              )}
            </Pressable>

            <Pressable
              onPress={handleAnnuler}
              disabled={chargement}
              style={({ pressed }) => [
                styles.secondaryButton,
                pressed && styles.pressed,
              ]}>
              <Text style={styles.secondaryButtonText}>Annuler</Text>
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#121212',
  },
  flex: {
    flex: 1,
  },
  container: {
    flexGrow: 1,
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 28,
  },
  header: {
    marginBottom: 18,
  },
  title: {
    fontSize: 28,
    fontWeight: '700',
    color: '#FFFFFF',
    marginBottom: 6,
  },
  subtitle: {
    fontSize: 15,
    lineHeight: 21,
    color: '#9BA1A6',
  },
  inputCard: {
    backgroundColor: '#1C1C1E',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#2C2D32',
    padding: 16,
    minHeight: 135,
  },
  textInput: {
    color: '#F4F5F7',
    fontSize: 16,
    lineHeight: 23,
    minHeight: 105,
  },
  precisionBanner: {
    marginTop: 12,
    backgroundColor: '#1F263D',
    borderColor: '#485B9E',
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
  },
  precisionTitle: {
    color: '#8EA2F8',
    fontSize: 13,
    fontWeight: '700',
    marginBottom: 4,
  },
  precisionText: {
    color: '#E4E8F5',
    fontSize: 14,
  },
  micSection: {
    alignItems: 'center',
    marginTop: 26,
    marginBottom: 22,
  },
  micButton: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: '#8298F8',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#8298F8',
    shadowOpacity: 0.28,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  },
  micButtonActive: {
    backgroundColor: '#F59E0B',
  },
  micHint: {
    marginTop: 12,
    fontSize: 13,
    color: '#9BA1A6',
    textAlign: 'center',
  },
  modeRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 14,
  },
  modePill: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#2E3035',
    backgroundColor: '#1A1B1E',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modePillSelected: {
    backgroundColor: '#1D243B',
    borderColor: '#566BC2',
  },
  modePillText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#D0D4DC',
    textAlign: 'center',
  },
  modePillTextSelected: {
    color: '#8EA2F8',
  },
  modeDescription: {
    fontSize: 13,
    lineHeight: 19,
    color: '#9BA1A6',
    marginBottom: 24,
  },
  footerActions: {
    marginTop: 'auto',
    gap: 12,
  },
  primaryButton: {
    backgroundColor: '#8298F8',
    borderRadius: 12,
    paddingVertical: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryButtonText: {
    color: '#11131C',
    fontSize: 16,
    fontWeight: '700',
  },
  secondaryButton: {
    backgroundColor: '#1C1C1E',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#2C2D32',
    paddingVertical: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryButtonText: {
    color: '#F4F5F7',
    fontSize: 15,
    fontWeight: '600',
  },
  pressed: {
    opacity: 0.85,
  },
  disabledButton: {
    opacity: 0.6,
  },
});
