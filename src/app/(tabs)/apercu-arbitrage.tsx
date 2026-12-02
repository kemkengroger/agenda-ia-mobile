import { router } from 'expo-router';
import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAI } from '@/context/ai-context';
import { annulerPropositionIA, validerPropositionIA } from '@/services/ai-service';
import { EvenementSaisie } from '@/types/api';

function formaterCreneau(dateDebutIso?: string, dateFinIso?: string): string {
  if (!dateDebutIso || !dateFinIso) {
    return 'Jeudi 19 nov. · 14:00 – 15:00';
  }
  try {
    const debut = new Date(dateDebutIso);
    const fin = new Date(dateFinIso);
    const jour = debut.toLocaleDateString('fr-FR', {
      weekday: 'long',
      day: 'numeric',
      month: 'short',
    });
    const jourCap = jour.charAt(0).toUpperCase() + jour.slice(1);
    const heureDebut = debut.toLocaleTimeString('fr-FR', {
      hour: '2-digit',
      minute: '2-digit',
    });
    const heureFin = fin.toLocaleTimeString('fr-FR', {
      hour: '2-digit',
      minute: '2-digit',
    });
    return `${jourCap} · ${heureDebut} – ${heureFin}`;
  } catch {
    return `${dateDebutIso} – ${dateFinIso}`;
  }
}

function extraireHeures(dateDebutIso?: string, dateFinIso?: string): string {
  if (!dateDebutIso || !dateFinIso) return '14:00 – 15:00';
  try {
    const d = new Date(dateDebutIso).toLocaleTimeString('fr-FR', {
      hour: '2-digit',
      minute: '2-digit',
    });
    const f = new Date(dateFinIso).toLocaleTimeString('fr-FR', {
      hour: '2-digit',
      minute: '2-digit',
    });
    return `${d} – ${f}`;
  } catch {
    return '15:30 – 16:30';
  }
}

export default function ApercuArbitrageScreen() {
  const { propositionActive, setPropositionActive } = useAI();

  // Fallback si l'utilisateur ouvre directement l'écran 8 depuis les onglets.
  const proposition = useMemo(() => {
    if (propositionActive) return propositionActive;
    return {
      id: 101,
      action: 'ajout' as const,
      statut: 'en_attente' as const,
      evenement: {
        titre: 'Réunion avec Awa',
        dateDebut: '2026-11-19T14:00:00+01:00',
        dateFin: '2026-11-19T15:00:00+01:00',
        lieu: 'Non précisé (En ligne ou Bureau)',
      },
      conflits: [
        {
          id: 7,
          titre: 'Cours de conception SI',
          dateDebut: '2026-11-19T14:00:00+01:00',
          dateFin: '2026-11-19T15:30:00+01:00',
        },
      ],
      alternatives: [
        {
          dateDebut: '2026-11-19T15:30:00+01:00',
          dateFin: '2026-11-19T16:30:00+01:00',
        },
      ],
      messageIA:
        'Conflit d’horaires détecté. Vous avez déjà « Cours de conception SI » de 14:00 à 15:30. Créneau libre optimal proposé : 15:30 – 16:30.',
    };
  }, [propositionActive]);

  const [chargement, setChargement] = useState(false);
  const [modalEditionVisible, setModalEditionVisible] = useState(false);
  const [titreEdite, setTitreEdite] = useState(
    proposition.evenement?.titre || 'Réunion avec Awa'
  );
  const [lieuEdite, setLieuEdite] = useState(
    proposition.evenement?.lieu || 'Non précisé (En ligne ou Bureau)'
  );
  const [dateDebutEditee, setDateDebutEditee] = useState(
    proposition.evenement?.dateDebut || '2026-11-19T14:00:00+01:00'
  );
  const [dateFinEditee, setDateFinEditee] = useState(
    proposition.evenement?.dateFin || '2026-11-19T15:00:00+01:00'
  );

  const alternative = proposition.alternatives?.[0];
  const aUnConflit =
    (proposition.conflits && proposition.conflits.length > 0) ||
    Boolean(proposition.messageIA);

  const creneauDemandeTexte = formaterCreneau(
    proposition.evenement?.dateDebut,
    proposition.evenement?.dateFin
  );
  const heuresDemandees = extraireHeures(
    proposition.evenement?.dateDebut,
    proposition.evenement?.dateFin
  );
  const heuresAlternative = alternative
    ? extraireHeures(alternative.dateDebut, alternative.dateFin)
    : '15:30 – 16:30';

  const handleValiderAlternative = async () => {
    if (!proposition.evenement) return;
    setChargement(true);
    try {
      const corrections: EvenementSaisie = {
        ...proposition.evenement,
        dateDebut: alternative?.dateDebut || '2026-11-19T15:30:00+01:00',
        dateFin: alternative?.dateFin || '2026-11-19T16:30:00+01:00',
      };
      const res = await validerPropositionIA(proposition.id, {
        corrections,
        propositionFallback: proposition,
      });
      setPropositionActive(res.proposition);
      Alert.alert(
        'Événement inscrit',
        `« ${corrections.titre} » a été planifié sur le créneau ${heuresAlternative}.`,
        [{ text: 'OK', onPress: () => router.replace('/') }]
      );
    } catch (err: any) {
      Alert.alert('Erreur', err?.message || 'Impossible de valider l’alternative.');
    } finally {
      setChargement(false);
    }
  };

  const handleForcerCreneau = async () => {
    setChargement(true);
    try {
      const res = await validerPropositionIA(proposition.id, {
        confirmerConflit: true,
        propositionFallback: proposition,
      });
      setPropositionActive(res.proposition);
      Alert.alert(
        'Créneau maintenu',
        `« ${proposition.evenement?.titre} » a été inscrit malgré le conflit (${heuresDemandees}).`,
        [{ text: 'OK', onPress: () => router.replace('/') }]
      );
    } catch (err: any) {
      Alert.alert('Erreur', err?.message || 'Impossible de forcer le créneau.');
    } finally {
      setChargement(false);
    }
  };

  const handleSauvegarderModification = async () => {
    if (!titreEdite.trim()) {
      Alert.alert('Champ requis', 'Le titre de l’événement est obligatoire.');
      return;
    }
    setModalEditionVisible(false);
    setChargement(true);
    try {
      const corrections: EvenementSaisie = {
        titre: titreEdite.trim(),
        dateDebut: dateDebutEditee,
        dateFin: dateFinEditee,
        lieu: lieuEdite.trim() || null,
      };
      const res = await validerPropositionIA(proposition.id, {
        corrections,
        confirmerConflit: true,
        propositionFallback: proposition,
      });
      setPropositionActive(res.proposition);
      Alert.alert(
        'Proposition modifiée et validée',
        `« ${corrections.titre} » a été enregistré dans votre agenda.`,
        [{ text: 'OK', onPress: () => router.replace('/') }]
      );
    } catch (err: any) {
      Alert.alert('Erreur', err?.message || 'Impossible d’enregistrer les corrections.');
    } finally {
      setChargement(false);
    }
  };

  const handleRejeter = async () => {
    setChargement(true);
    try {
      await annulerPropositionIA(proposition.id, proposition);
      setPropositionActive(null);
      Alert.alert(
        'Proposition rejetée',
        'Aucune modification n’a été apportée à votre agenda.',
        [{ text: 'Retour', onPress: () => router.replace('/') }]
      );
    } catch (err: any) {
      Alert.alert('Erreur', err?.message || 'Impossible d’annuler la proposition.');
    } finally {
      setChargement(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.container}>
        {/* En-tête */}
        <View style={styles.header}>
          <Text style={styles.title}>Vérifier la proposition</Text>
          <Text style={styles.subtitle}>
            Rien n&apos;est ajouté sans votre validation explicite.
          </Text>
        </View>

        {/* Carte récapitulative de l'événement proposé */}
        <View style={styles.summaryCard}>
          <View style={styles.fieldBlock}>
            <Text style={styles.fieldLabel}>TITRE</Text>
            <Text style={styles.fieldValue}>
              {proposition.evenement?.titre || 'Réunion avec Awa'}
            </Text>
          </View>

          <View style={styles.fieldBlock}>
            <Text style={styles.fieldLabel}>DATE ET HEURE DEMANDÉES</Text>
            <Text style={styles.fieldValue}>{creneauDemandeTexte}</Text>
          </View>

          <View style={styles.fieldBlockLast}>
            <Text style={styles.fieldLabel}>LIEU</Text>
            <Text style={styles.fieldValue}>
              {proposition.evenement?.lieu || 'Non précisé (En ligne ou Bureau)'}
            </Text>
          </View>
        </View>

        {/* Encadré alerte conflit & alternative IA (US16 / Palier 2) */}
        {aUnConflit ? (
          <View style={styles.conflictCard}>
            <Text style={styles.conflictText}>
              <Text style={styles.conflictBadge}>⚠️ Conflit d&apos;horaires détecté. </Text>
              {proposition.messageIA?.replace(/^Conflit d['’]horaires détecté\.\s*/i, '') ||
                `Vous avez déjà « ${proposition.conflits?.[0]?.titre || 'Cours de conception SI'} » de 14:00 à 15:30. Créneau libre optimal proposé : ${heuresAlternative}.`}
            </Text>
          </View>
        ) : null}

        {/* Boutons d'arbitrage (US13) */}
        <View style={styles.actionsSection}>
          {aUnConflit ? (
            <Pressable
              onPress={handleValiderAlternative}
              disabled={chargement}
              style={({ pressed }) => [
                styles.primaryButton,
                pressed && styles.pressed,
                chargement && styles.disabled,
              ]}>
              {chargement ? (
                <ActivityIndicator color="#11131C" />
              ) : (
                <Text style={styles.primaryButtonText}>
                  Valider l&apos;alternative : {heuresAlternative}
                </Text>
              )}
            </Pressable>
          ) : null}

          <Pressable
            onPress={handleForcerCreneau}
            disabled={chargement}
            style={({ pressed }) => [
              aUnConflit ? styles.secondaryButton : styles.primaryButton,
              pressed && styles.pressed,
              chargement && styles.disabled,
            ]}>
            <Text
              style={
                aUnConflit ? styles.secondaryButtonText : styles.primaryButtonText
              }>
              {aUnConflit
                ? `Forcer le créneau : ${heuresDemandees}`
                : `Valider le créneau : ${heuresDemandees}`}
            </Text>
          </Pressable>

          <Pressable
            onPress={() => {
              setTitreEdite(proposition.evenement?.titre || '');
              setLieuEdite(proposition.evenement?.lieu || '');
              setDateDebutEditee(
                proposition.evenement?.dateDebut || '2026-11-19T14:00:00+01:00'
              );
              setDateFinEditee(
                proposition.evenement?.dateFin || '2026-11-19T15:00:00+01:00'
              );
              setModalEditionVisible(true);
            }}
            disabled={chargement}
            style={({ pressed }) => [
              styles.secondaryButton,
              pressed && styles.pressed,
            ]}>
            <Text style={styles.secondaryButtonText}>Modifier manuellement</Text>
          </Pressable>

          <Pressable
            onPress={handleRejeter}
            disabled={chargement}
            style={({ pressed }) => [
              styles.dangerButton,
              pressed && styles.pressed,
            ]}>
            <Text style={styles.dangerButtonText}>Rejeter la proposition</Text>
          </Pressable>
        </View>
      </ScrollView>

      {/* Modale d'édition manuelle (US13 - corrections avant validation) */}
      <Modal
        visible={modalEditionVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setModalEditionVisible(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Modifier la proposition</Text>

            <Text style={styles.modalLabel}>Titre</Text>
            <TextInput
              style={styles.modalInput}
              value={titreEdite}
              onChangeText={setTitreEdite}
              placeholder="Titre de l'événement"
              placeholderTextColor="#6E737D"
            />

            <Text style={styles.modalLabel}>Date de début (ISO 8601)</Text>
            <TextInput
              style={styles.modalInput}
              value={dateDebutEditee}
              onChangeText={setDateDebutEditee}
              placeholder="2026-11-19T15:30:00+01:00"
              placeholderTextColor="#6E737D"
            />

            <Text style={styles.modalLabel}>Date de fin (ISO 8601)</Text>
            <TextInput
              style={styles.modalInput}
              value={dateFinEditee}
              onChangeText={setDateFinEditee}
              placeholder="2026-11-19T16:30:00+01:00"
              placeholderTextColor="#6E737D"
            />

            <Text style={styles.modalLabel}>Lieu</Text>
            <TextInput
              style={styles.modalInput}
              value={lieuEdite}
              onChangeText={setLieuEdite}
              placeholder="Lieu ou lien visio"
              placeholderTextColor="#6E737D"
            />

            <View style={styles.modalButtons}>
              <Pressable
                onPress={() => setModalEditionVisible(false)}
                style={styles.secondaryButton}>
                <Text style={styles.secondaryButtonText}>Fermer</Text>
              </Pressable>

              <Pressable
                onPress={handleSauvegarderModification}
                style={styles.primaryButton}>
                <Text style={styles.primaryButtonText}>Enregistrer et valider</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#121212',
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
  summaryCard: {
    backgroundColor: '#1C1C1E',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#2C2D32',
    padding: 18,
    marginBottom: 16,
  },
  fieldBlock: {
    marginBottom: 16,
  },
  fieldBlockLast: {
    marginBottom: 0,
  },
  fieldLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.8,
    color: '#8E939E',
    marginBottom: 4,
  },
  fieldValue: {
    fontSize: 16,
    fontWeight: '700',
    color: '#F4F5F7',
  },
  conflictCard: {
    backgroundColor: '#241E14',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#695122',
    padding: 15,
    marginBottom: 28,
  },
  conflictBadge: {
    fontWeight: '700',
    color: '#E5B85C',
  },
  conflictText: {
    fontSize: 14,
    lineHeight: 21,
    color: '#DFB664',
  },
  actionsSection: {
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
  dangerButton: {
    backgroundColor: '#181415',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#5C2629',
    paddingVertical: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dangerButtonText: {
    color: '#E06C75',
    fontSize: 15,
    fontWeight: '600',
  },
  pressed: {
    opacity: 0.85,
  },
  disabled: {
    opacity: 0.6,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.75)',
    justifyContent: 'flex-end',
  },
  modalCard: {
    backgroundColor: '#1C1C1E',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    borderTopWidth: 1,
    borderColor: '#2E3035',
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#FFFFFF',
    marginBottom: 14,
  },
  modalLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#9BA1A6',
    marginBottom: 6,
    marginTop: 8,
  },
  modalInput: {
    backgroundColor: '#121212',
    borderWidth: 1,
    borderColor: '#2C2D32',
    borderRadius: 10,
    color: '#FFFFFF',
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
  },
  modalButtons: {
    marginTop: 18,
    gap: 10,
  },
});
