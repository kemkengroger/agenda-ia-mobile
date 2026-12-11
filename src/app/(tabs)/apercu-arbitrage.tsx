import { router } from 'expo-router';
import { useState } from 'react';
import { SymbolView } from 'expo-symbols';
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

import { AppDesign } from '@/constants/app-design';
import { useAI } from '@/context/ai-context';
import { useEvents } from '@/context/events-context';
import { annulerPropositionIA, validerPropositionIA } from '@/services/ai-service';
import type { EvenementSaisie } from '@/types/api';

function formaterCreneau(dateDebutIso?: string, dateFinIso?: string): string {
  if (!dateDebutIso || !dateFinIso) {
    return 'Date et heure non précisées';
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
  if (!dateDebutIso || !dateFinIso) return 'Horaire non précisé';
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
    return 'Horaire non disponible';
  }
}

export default function ApercuArbitrageScreen() {
  const {
    propositionActive,
    setPropositionActive,
    propositionsEnAttente,
    setPropositionsEnAttente,
    ajouterMessage,
  } = useAI();
  const { refresh } = useEvents();
  const proposition = propositionActive;
  const estSuppression = proposition?.action === 'suppression';
  const estModification = proposition?.action === 'modification';
  const evenementCible = proposition?.evenementCible;

  const [chargement, setChargement] = useState(false);
  const [modalEditionVisible, setModalEditionVisible] = useState(false);
  const [titreEdite, setTitreEdite] = useState(
    proposition?.evenement?.titre || ''
  );
  const [lieuEdite, setLieuEdite] = useState(
    proposition?.evenement?.lieu || ''
  );
  const [dateDebutEditee, setDateDebutEditee] = useState(
    proposition?.evenement?.dateDebut || ''
  );
  const [dateFinEditee, setDateFinEditee] = useState(
    proposition?.evenement?.dateFin || ''
  );

  const alternative = proposition?.alternatives?.[0];
  const aUnConflit = Boolean(proposition?.conflits?.length);
  const conflitPrincipal = proposition?.conflits?.[0];

  const creneauDemandeTexte = formaterCreneau(
    proposition?.evenement?.dateDebut,
    proposition?.evenement?.dateFin
  );
  const heuresDemandees = extraireHeures(
    proposition?.evenement?.dateDebut,
    proposition?.evenement?.dateFin
  );
  const heuresAlternative = alternative
    ? extraireHeures(alternative.dateDebut, alternative.dateFin)
    : 'Aucune alternative disponible';

  const terminerProposition = (message: string, type: 'success' | undefined) => {
    if (!proposition) return;
    const restantes = propositionsEnAttente.filter((item) => item.id !== proposition.id);
    setPropositionsEnAttente(restantes);
    setPropositionActive(restantes[0] ?? null);
    const suite = restantes.length
      ? ` Il reste ${restantes.length} proposition${restantes.length > 1 ? 's' : ''} à vérifier.`
      : ' Toutes les propositions ont été traitées.';
    ajouterMessage({ role: 'assistant', texte: `${message}${suite}`, type });
    setModalEditionVisible(false);
    router.replace(restantes.length ? '/apercu-arbitrage' : '/demande-ia');
  };

  const handleValiderAlternative = async () => {
    if (!proposition?.evenement || !alternative) return;
    setChargement(true);
    try {
      const corrections: EvenementSaisie = {
        ...proposition.evenement,
        dateDebut: alternative.dateDebut,
        dateFin: alternative.dateFin,
      };
      await validerPropositionIA(proposition.id, {
        corrections,
        propositionFallback: proposition,
      });
      await refresh();
      const message = estModification
        ? `« ${corrections.titre} » a été modifié sur le créneau ${heuresAlternative}.`
        : `« ${corrections.titre} » a été ajouté à votre agenda sur le créneau ${heuresAlternative}.`;
      terminerProposition(message, 'success');
    } catch (err) {
      Alert.alert('Erreur', err instanceof Error ? err.message : 'Impossible de valider l’alternative.');
    } finally {
      setChargement(false);
    }
  };

  const handleForcerCreneau = async () => {
    if (!proposition || estSuppression) return;
    setChargement(true);
    try {
      await validerPropositionIA(proposition.id, {
        confirmerConflit: true,
        propositionFallback: proposition,
      });
      await refresh();
      const action = estModification ? 'modifié' : 'ajouté';
      const message = aUnConflit
        ? `« ${proposition.evenement?.titre || 'Événement'} » a été ${action} malgré le conflit (${heuresDemandees}).`
        : estModification
          ? `« ${proposition.evenement?.titre || 'Événement'} » a été modifié dans votre agenda (${heuresDemandees}).`
          : `« ${proposition.evenement?.titre || 'Événement'} » a été ajouté à votre agenda (${heuresDemandees}).`;
      terminerProposition(message, 'success');
    } catch (err) {
      Alert.alert('Erreur', err instanceof Error ? err.message : 'Impossible de forcer le créneau.');
    } finally {
      setChargement(false);
    }
  };

  const handleConfirmerSuppression = async () => {
    if (!proposition || !estSuppression) return;
    setChargement(true);
    try {
      await validerPropositionIA(proposition.id, { propositionFallback: proposition });
      await refresh();
      terminerProposition(
        `« ${evenementCible?.titre || 'Événement'} » a été supprimé de votre agenda.`,
        'success'
      );
    } catch (err) {
      Alert.alert('Erreur', err instanceof Error ? err.message : 'Impossible de supprimer cet événement.');
    } finally {
      setChargement(false);
    }
  };

  const handleSauvegarderModification = async () => {
    if (!proposition || estSuppression) return;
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
      await validerPropositionIA(proposition.id, {
        corrections,
        confirmerConflit: true,
        propositionFallback: proposition,
      });
      await refresh();
      const message = estModification
        ? `« ${corrections.titre} » a été mis à jour dans votre agenda.`
        : `« ${corrections.titre} » a été ajouté à votre agenda.`;
      terminerProposition(message, 'success');
    } catch (err) {
      Alert.alert('Erreur', err instanceof Error ? err.message : 'Impossible d’enregistrer les corrections.');
    } finally {
      setChargement(false);
    }
  };

  const handleRejeter = async () => {
    if (!proposition) return;
    setChargement(true);
    try {
      await annulerPropositionIA(proposition.id, proposition);
      const titre = estSuppression
        ? evenementCible?.titre
        : proposition.evenement?.titre;
      terminerProposition(`La proposition « ${titre || 'Événement'} » a été refusée. Votre agenda reste inchangé.`, undefined);
    } catch (err) {
      Alert.alert('Erreur', err instanceof Error ? err.message : 'Impossible d’annuler la proposition.');
    } finally {
      setChargement(false);
    }
  };

  if (!proposition) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.emptyState}>
          <Text style={styles.title}>Aucune proposition à vérifier</Text>
          <Text style={styles.subtitle}>Décrivez d’abord une demande à l’assistant.</Text>
          <Pressable onPress={() => router.replace('/demande-ia')} style={styles.primaryButton}>
            <Text style={styles.primaryButtonText}>Ouvrir l’assistant</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.page}>
        <ScrollView style={styles.scroll} contentContainerStyle={styles.container}>
        <View style={styles.header}>
          <Text style={styles.title}>
            {estSuppression
              ? 'Confirmer la suppression'
              : estModification
                ? 'Vérifier la modification'
                : 'Vérifier la proposition'}
          </Text>
          <Text style={styles.subtitle}>
            {propositionsEnAttente.length > 1
              ? `${propositionsEnAttente.length} propositions à examiner, une par une.`
              : estSuppression
                ? 'L’événement sera supprimé uniquement après votre confirmation.'
                : estModification
                  ? 'L’événement existant ne changera qu’après votre confirmation.'
                  : 'Rien n’est ajouté sans votre validation explicite.'}
          </Text>
        </View>

        <View style={styles.summaryCard}>
          <View style={styles.fieldBlock}>
            <Text style={styles.fieldLabel}>
              {estSuppression
                ? 'ÉVÉNEMENT À SUPPRIMER'
                : estModification
                  ? 'ÉVÉNEMENT À MODIFIER'
                  : 'TITRE'}
            </Text>
            <Text style={styles.fieldValue}>
              {(estSuppression || estModification
                ? evenementCible?.titre
                : proposition.evenement?.titre) || 'Titre non précisé'}
            </Text>
          </View>

          <View style={styles.fieldBlock}>
            <Text style={styles.fieldLabel}>
              {estSuppression || estModification ? 'DATE ET HEURE ACTUELLES' : 'DATE ET HEURE DEMANDÉES'}
            </Text>
            <Text style={styles.fieldValue}>
              {estSuppression || estModification
                ? formaterCreneau(evenementCible?.dateDebut, evenementCible?.dateFin)
                : creneauDemandeTexte}
            </Text>
          </View>

          {estModification ? (
            <>
              <View style={styles.fieldBlock}>
                <Text style={styles.fieldLabel}>NOUVEAU TITRE</Text>
                <Text style={styles.fieldValue}>{proposition.evenement?.titre || 'Titre non précisé'}</Text>
              </View>
              <View style={styles.fieldBlock}>
                <Text style={styles.fieldLabel}>NOUVELLE DATE ET HEURE</Text>
                <Text style={styles.fieldValue}>{creneauDemandeTexte}</Text>
              </View>
              <View style={styles.fieldBlock}>
                <Text style={styles.fieldLabel}>LIEU ACTUEL</Text>
                <Text style={styles.fieldValue}>{evenementCible?.lieu || 'Aucun lieu précisé'}</Text>
              </View>
              <View style={styles.fieldBlockLast}>
                <Text style={styles.fieldLabel}>NOUVEAU LIEU</Text>
                <Text style={styles.fieldValue}>{proposition.evenement?.lieu || 'Aucun lieu précisé'}</Text>
              </View>
            </>
          ) : !estSuppression ? (
            <View style={styles.fieldBlockLast}>
              <Text style={styles.fieldLabel}>LIEU</Text>
              <Text style={styles.fieldValue}>
                {proposition.evenement?.lieu || 'Aucun lieu précisé'}
              </Text>
            </View>
          ) : null}
        </View>

        {aUnConflit ? (
          <View style={styles.conflictCard}>
            <View style={styles.conflictHeading}>
              <SymbolView
                name={{ ios: 'exclamationmark.triangle.fill', android: 'warning', web: 'warning' }}
                size={16}
                tintColor={AppDesign.amber}
              />
              <Text style={styles.conflictBadge}>Conflit d&apos;horaires détecté.</Text>
            </View>
            <Text style={styles.conflictText}>
              {`Ce créneau chevauche « ${conflitPrincipal?.titre || 'un autre événement'} »${
                conflitPrincipal
                  ? ` de ${extraireHeures(conflitPrincipal.dateDebut, conflitPrincipal.dateFin)}`
                  : ''
              }. ${
                alternative
                  ? `Créneau libre proposé : ${heuresAlternative}.`
                  : 'Aucun autre créneau libre n’a été proposé.'
              }`}
            </Text>
          </View>
        ) : null}

        <View style={styles.spacer} />

        <View style={styles.actionsSection}>
          {!estSuppression && aUnConflit && alternative ? (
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
            onPress={estSuppression ? handleConfirmerSuppression : handleForcerCreneau}
            disabled={chargement}
            style={({ pressed }) => [
              estSuppression
                ? styles.dangerButton
                : aUnConflit
                  ? styles.secondaryButton
                  : styles.primaryButton,
              pressed && styles.pressed,
              chargement && styles.disabled,
            ]}>
            {chargement ? (
              <ActivityIndicator
                color={estSuppression ? AppDesign.red : aUnConflit ? AppDesign.text : '#FFFFFF'}
              />
            ) : (
              <Text
                style={
                  estSuppression
                    ? styles.dangerButtonText
                    : aUnConflit
                      ? styles.secondaryButtonText
                      : styles.primaryButtonText
                }>
                {estSuppression
                  ? 'Confirmer la suppression'
                  : estModification
                    ? aUnConflit
                      ? `Forcer la modification : ${heuresDemandees}`
                      : 'Valider la modification'
                    : aUnConflit
                      ? `Forcer le créneau : ${heuresDemandees}`
                      : `Valider le créneau : ${heuresDemandees}`}
              </Text>
            )}
          </Pressable>

          {!estSuppression ? <Pressable
            onPress={() => {
              setTitreEdite(proposition.evenement?.titre || '');
              setLieuEdite(proposition.evenement?.lieu || '');
              setDateDebutEditee(proposition.evenement?.dateDebut || '');
              setDateFinEditee(proposition.evenement?.dateFin || '');
              setModalEditionVisible(true);
            }}
            disabled={chargement}
            style={({ pressed }) => [
              styles.secondaryButton,
              pressed && styles.pressed,
            ]}>
            <Text style={styles.secondaryButtonText}>
              {estModification ? 'Ajuster manuellement' : 'Modifier manuellement'}
            </Text>
          </Pressable> : null}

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
              placeholder="Date de début ISO 8601"
              placeholderTextColor="#6E737D"
            />

            <Text style={styles.modalLabel}>Date de fin (ISO 8601)</Text>
            <TextInput
              style={styles.modalInput}
              value={dateFinEditee}
              onChangeText={setDateFinEditee}
              placeholder="Date de fin ISO 8601"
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
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: AppDesign.background },
  page: { flex: 1, backgroundColor: AppDesign.background },
  scroll: { flex: 1 },
  container: {
    flexGrow: 1,
    gap: 10,
    paddingHorizontal: 22,
    paddingTop: 24,
    paddingBottom: 20,
  },
  emptyState: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, padding: 24, backgroundColor: AppDesign.background },
  header: { gap: 5, marginBottom: 3 },
  title: {
    fontSize: 24,
    fontWeight: '700',
    color: AppDesign.text,
  },
  subtitle: {
    fontSize: 13,
    lineHeight: 18,
    color: AppDesign.textMuted,
  },
  summaryCard: {
    backgroundColor: AppDesign.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: AppDesign.border,
    padding: 13,
  },
  fieldBlock: {
    marginBottom: 9,
  },
  fieldBlockLast: {
    marginBottom: 0,
  },
  fieldLabel: {
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 0.8,
    color: AppDesign.textMuted,
    marginBottom: 4,
  },
  fieldValue: {
    fontSize: 14,
    fontWeight: '700',
    color: AppDesign.text,
  },
  conflictCard: {
    backgroundColor: '#FFF4E1',
    borderRadius: 13,
    borderWidth: 1,
    borderColor: '#F1C57E',
    padding: 12,
    gap: 5,
  },
  conflictHeading: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  conflictBadge: {
    fontWeight: '700',
    color: '#754B05',
    fontSize: 12,
  },
  conflictText: {
    fontSize: 12,
    lineHeight: 17,
    color: '#754B05',
  },
  spacer: { flexGrow: 1, minHeight: 18 },
  actionsSection: {
    gap: 10,
  },
  primaryButton: {
    minHeight: 48,
    backgroundColor: AppDesign.accent,
    borderRadius: 13,
    paddingVertical: 13,
    paddingHorizontal: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  secondaryButton: {
    backgroundColor: AppDesign.surface,
    borderRadius: 13,
    borderWidth: 1,
    borderColor: AppDesign.border,
    paddingVertical: 13,
    paddingHorizontal: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryButtonText: {
    color: AppDesign.text,
    fontSize: 13,
    fontWeight: '600',
  },
  dangerButton: {
    backgroundColor: AppDesign.surface,
    borderRadius: 13,
    borderWidth: 1,
    borderColor: '#E8B6B1',
    paddingVertical: 13,
    paddingHorizontal: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dangerButtonText: {
    color: AppDesign.red,
    fontSize: 13,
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
    backgroundColor: 'rgba(23, 30, 23, 0.36)',
    justifyContent: 'flex-end',
  },
  modalCard: {
    backgroundColor: AppDesign.surface,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    borderTopWidth: 1,
    borderColor: AppDesign.border,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: AppDesign.text,
    marginBottom: 14,
  },
  modalLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: AppDesign.textMuted,
    marginBottom: 6,
    marginTop: 8,
  },
  modalInput: {
    backgroundColor: AppDesign.background,
    borderWidth: 1,
    borderColor: AppDesign.border,
    borderRadius: 10,
    color: AppDesign.text,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
  },
  modalButtons: {
    marginTop: 18,
    gap: 10,
  },
});
