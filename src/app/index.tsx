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
import { DemandeIAEnFile } from '@/types/api';

function formaterStatutFile(statut: DemandeIAEnFile['statut']): {
  label: string;
  couleur: string;
  fond: string;
} {
  switch (statut) {
    case 'en_attente_reseau':
      return {
        label: 'En attente du réseau',
        couleur: '#E5B85C',
        fond: '#2A2214',
      };
    case 'en_cours_traitement':
      return {
        label: 'Interprétation…',
        couleur: '#8EA2F8',
        fond: '#1D243B',
      };
    case 'interpretee':
      return {
        label: 'Interprétée à la reconnexion',
        couleur: '#56C288',
        fond: '#15291E',
      };
    case 'precision_requise':
      return {
        label: 'Précision requise',
        couleur: '#8EA2F8',
        fond: '#1D243B',
      };
    case 'erreur':
    default:
      return {
        label: 'Erreur',
        couleur: '#E06C75',
        fond: '#2B1618',
      };
  }
}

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
  } = useAI();

  const [chargement, setChargement] = useState(false);
  const [enregistrementVoix, setEnregistrementVoix] = useState(false);
  const [questionPrecision, setQuestionPrecision] = useState<string | null>(null);
  const [messageInfo, setMessageInfo] = useState<string | null>(null);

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
    setMessageInfo(null);

    try {
      const resultat = await soumettreDemandeAvecFileHorsLigne(
        {
          texte: texteDemande.trim(),
          typeSaisie,
          fuseauHoraire: 'Africa/Douala',
          dateReference: new Date().toISOString(),
        },
        modeValidation
      );

      if (resultat.miseEnFile) {
        setMessageInfo(
          resultat.doublonEvite
            ? 'Demande déjà présente dans la file hors ligne (doublon évité). Elle sera interprétée au retour du réseau.'
            : 'Hors ligne : demande ajoutée à la file d’attente (sans doublon). Elle sera interprétée automatiquement dès la reconnexion.'
        );
        return;
      }

      const reponse = resultat.reponse;
      if (!reponse) return;

      if (reponse.statut === 'precision_requise' && reponse.question) {
        setQuestionPrecision(reponse.question);
        return;
      }

      const premiereProp = reponse.propositions?.[0] ?? null;
      setDerniereReponse(reponse);
      setPropositionActive(premiereProp);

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

  const handleSimulerReconnexionEtTraiter = async () => {
    setEstHorsLigne(false);
    setMessageInfo(null);
    const rapport = await synchroniserFileAuRetourReseau({
      forcerMockSiHorsLigne: true,
    });
    if (rapport.premiereReponseInterpretee) {
      router.push('/apercu-arbitrage');
    } else if (rapport.nbTraitees > 0) {
      setMessageInfo(
        `${rapport.nbTraitees} demande(s) hors ligne interprétée(s) à la reconnexion sans doublon.`
      );
    }
  };

  const handleAnnuler = () => {
    setEnregistrementVoix(false);
    setQuestionPrecision(null);
    setMessageInfo(null);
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
          {/* En-tête + indicateur d'état réseau */}
          <View style={styles.header}>
            <View style={styles.headerTopRow}>
              <Text style={styles.title}>Nouvelle demande</Text>
              <Pressable
                onPress={() => setEstHorsLigne(!estHorsLigne)}
                style={[
                  styles.networkBadge,
                  estHorsLigne ? styles.networkBadgeOffline : styles.networkBadgeOnline,
                ]}>
                <Text
                  style={[
                    styles.networkBadgeText,
                    estHorsLigne
                      ? styles.networkBadgeTextOffline
                      : styles.networkBadgeTextOnline,
                  ]}>
                  {estHorsLigne ? 'Hors ligne' : 'En ligne'}
                </Text>
              </Pressable>
            </View>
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

          {/* Message de file d'attente hors ligne / déduplication */}
          {messageInfo ? (
            <View style={styles.infoBanner}>
              <Text style={styles.infoBannerText}>{messageInfo}</Text>
            </View>
          ) : null}

          {/* Question si précision requise */}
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

          {/* File d'attente des demandes IA hors ligne (US17) */}
          {fileAttenteIA.length > 0 ? (
            <View style={styles.queueSection}>
              <View style={styles.queueHeader}>
                <Text style={styles.queueTitle}>
                  File d’attente IA ({nbEnAttenteReseau} en attente)
                </Text>
                <View style={styles.queueHeaderActions}>
                  {nbEnAttenteReseau > 0 ? (
                    <Pressable
                      onPress={handleSimulerReconnexionEtTraiter}
                      disabled={traitementFileEnCours}
                      style={styles.syncButton}>
                      {traitementFileEnCours ? (
                        <ActivityIndicator size="small" color="#11131C" />
                      ) : (
                        <Text style={styles.syncButtonText}>Traiter à la reconnexion</Text>
                      )}
                    </Pressable>
                  ) : (
                    <Pressable onPress={nettoyerDemandesInterpretees}>
                      <Text style={styles.clearLink}>Effacer traitées</Text>
                    </Pressable>
                  )}
                </View>
              </View>

              {fileAttenteIA.map((item) => {
                const badge = formaterStatutFile(item.statut);
                const estInterpretee =
                  item.statut === 'interpretee' && Boolean(item.reponseIA);
                return (
                  <View key={item.id} style={styles.queueCard}>
                    <View style={styles.queueCardTop}>
                      <View style={[styles.statusPill, { backgroundColor: badge.fond }]}>
                        <Text style={[styles.statusPillText, { color: badge.couleur }]}>
                          {badge.label}
                        </Text>
                      </View>
                      <Pressable onPress={() => retirerDemandeFile(item.id)}>
                        <Text style={styles.removeText}>Retirer</Text>
                      </Pressable>
                    </View>

                    <Text style={styles.queueText} numberOfLines={2}>
                      {item.requete.texte}
                    </Text>

                    {estInterpretee ? (
                      <Pressable
                        onPress={() => {
                          ouvrirPropositionDepuisFile(item);
                          router.push('/apercu-arbitrage');
                        }}
                        style={styles.openProposalBtn}>
                        <Text style={styles.openProposalText}>
                          Voir la proposition interprétée →
                        </Text>
                      </Pressable>
                    ) : null}
                  </View>
                );
              })}
            </View>
          ) : null}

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
                <Text style={styles.primaryButtonText}>
                  {estHorsLigne
                    ? 'Mettre en file hors ligne'
                    : 'Analyser et voir l’aperçu'}
                </Text>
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
  headerTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    marginBottom: 6,
  },
  title: {
    fontSize: 28,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  networkBadge: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
  },
  networkBadgeOnline: {
    backgroundColor: '#15291E',
    borderColor: '#2B5E42',
  },
  networkBadgeOffline: {
    backgroundColor: '#2A2214',
    borderColor: '#6E531E',
  },
  networkBadgeText: {
    fontSize: 12,
    fontWeight: '700',
  },
  networkBadgeTextOnline: {
    color: '#56C288',
  },
  networkBadgeTextOffline: {
    color: '#E5B85C',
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
  infoBanner: {
    marginTop: 12,
    backgroundColor: '#241E14',
    borderColor: '#695122',
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
  },
  infoBannerText: {
    color: '#E5B85C',
    fontSize: 13,
    lineHeight: 19,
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
    marginTop: 24,
    marginBottom: 20,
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
    marginBottom: 20,
  },
  queueSection: {
    backgroundColor: '#18191C',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#2C2D32',
    padding: 14,
    marginBottom: 20,
    gap: 10,
  },
  queueHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  queueTitle: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  queueHeaderActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  syncButton: {
    backgroundColor: '#8298F8',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  syncButtonText: {
    color: '#11131C',
    fontSize: 12,
    fontWeight: '700',
  },
  clearLink: {
    color: '#9BA1A6',
    fontSize: 12,
    fontWeight: '600',
  },
  queueCard: {
    backgroundColor: '#121212',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#26282E',
    padding: 12,
    gap: 6,
  },
  queueCardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  statusPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  statusPillText: {
    fontSize: 11,
    fontWeight: '700',
  },
  removeText: {
    color: '#E06C75',
    fontSize: 12,
    fontWeight: '600',
  },
  queueText: {
    color: '#E6E8EC',
    fontSize: 13,
    lineHeight: 18,
  },
  openProposalBtn: {
    marginTop: 2,
  },
  openProposalText: {
    color: '#8EA2F8',
    fontSize: 12,
    fontWeight: '700',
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
