import { SymbolView } from 'expo-symbols';
import { AudioModule, RecordingPresets, setAudioModeAsync, useAudioRecorder } from 'expo-audio';
import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type ScrollViewInstance,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppDesign } from '@/constants/app-design';
import { useAI } from '@/context/ai-context';
import { useAuth } from '@/context/auth-context';
import { useEvents } from '@/context/events-context';
import type { Proposition } from '@/types/api';
import { annulerPropositionIA, envoyerDemandeIA, transcrireAudio, validerPropositionIA } from '@/services/ai-service';

const suggestions = [
  'Planifier une réunion',
  'Trouver un créneau libre',
];

export default function DemandeIAScreen() {
  const {
    texteDemande,
    setTexteDemande,
    typeSaisie,
    setTypeSaisie,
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
  } = useAI();
  const { user } = useAuth();
  const { refresh } = useEvents();

  const [chargement, setChargement] = useState(false);
  const [erreur, setErreur] = useState('');
  const [enregistrementActif, setEnregistrementActif] = useState(false);
  const [transcriptionEnCours, setTranscriptionEnCours] = useState(false);
  const [transcriptionPrete, setTranscriptionPrete] = useState(false);
  const [actionPropositionEnCours, setActionPropositionEnCours] = useState<number | null>(null);
  const enregistreur = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const selectedMode = user?.preferences.modeValidation ?? 'apercu';
  const conversationRef = useRef<ScrollViewInstance>(null);

  useEffect(() => {
    if (!conversation.length) return;
    const frame = requestAnimationFrame(() => conversationRef.current?.scrollToEnd({ animated: true }));
    return () => cancelAnimationFrame(frame);
  }, [conversation.length, chargement]);

  const envoyerMessage = async () => {
    const texte = texteDemande.trim();
    if (!texte || chargement || enregistrementActif || transcriptionEnCours) return;
    setChargement(true);
    setErreur('');
    setTranscriptionPrete(false);

    try {
      const historique = conversation.slice(-12).map((message) => ({
        role: message.role,
        contenu: message.texte.slice(0, 2000),
      }));
      const reponse = await envoyerDemandeIA(
        {
          texte,
          typeSaisie,
          fuseauHoraire: user?.preferences.fuseauHoraire || 'Africa/Douala',
          dateReference: new Date().toISOString(),
          historique,
        },
        selectedMode
      );

      if (reponse.statut === 'conversation') {
        const message = reponse.message?.trim();
        if (!message) {
          throw new Error('La réponse de l’assistant est vide. Réessayez.');
        }
        setDerniereReponse(reponse);
        ajouterMessage({ role: 'user', texte });
        setTexteDemande('');
        setDemandeAClarifier(null);
        ajouterMessage({ role: 'assistant', texte: message });
        return;
      }

      setDerniereReponse(reponse);
      ajouterMessage({ role: 'user', texte });
      setTexteDemande('');

      if (reponse.statut === 'precision_requise') {
        const question = reponse.question?.trim()
          || 'Pouvez-vous préciser votre demande ?';
        setDemandeAClarifier(demandeAClarifier ?? texte);
        ajouterMessage({ role: 'assistant', texte: question, type: 'question' });
        return;
      }

      setDemandeAClarifier(null);
      const propositions = reponse.propositions ?? [];
      const appliquees = propositions.filter((proposition) => proposition.statut === 'appliquee');
      const aValider = propositions.filter((proposition) => proposition.statut === 'en_attente');

      if (appliquees.length) {
        await refresh();
        ajouterMessage({
          role: 'assistant',
          texte: appliquees.map(messageActionAppliquee).join(' · '),
          type: 'success',
        });
      }

      if (aValider.length) {
        const toutesPropositions = [...propositionsEnAttente, ...aValider];
        setPropositionsEnAttente(toutesPropositions);
        setPropositionActive(propositionActive ?? aValider[0]);
        aValider.forEach((proposition) => ajouterMessage({
          role: 'assistant',
          texte: resumeProposition(proposition),
          type: 'proposal',
          proposition,
          actionStatus: 'pending',
        }));
        return;
      }

      if (!appliquees.length) {
        ajouterMessage({
          role: 'assistant',
          texte: reponse.message?.trim()
            || (propositions.length
              ? 'La demande a été traitée, mais aucune action ne reste à appliquer.'
              : 'Je n’ai pas reçu de proposition exploitable. Pouvez-vous préciser votre demande ?'),
        });
      }
    } catch (requestError) {
      setErreur(
        requestError instanceof Error
          ? requestError.message
          : 'Impossible de joindre l’assistant. Votre message est conservé, réessayez.'
      );
    } finally {
      setChargement(false);
    }
  };

  const terminerActionProposition = (
    proposition: Proposition,
    index: number,
    actionStatus: 'validated' | 'cancelled'
  ) => {
    const restantes = propositionsEnAttente.filter((item) => item.id !== proposition.id);
    setPropositionsEnAttente(restantes);
    if (propositionActive?.id === proposition.id) {
      setPropositionActive(restantes[0] ?? null);
    }
    mettreAJourMessage(index, { actionStatus, actionError: undefined });
  };

  const validerActionProposee = async (proposition: Proposition, index: number) => {
    if (actionPropositionEnCours !== null) return;
    setActionPropositionEnCours(proposition.id);
    mettreAJourMessage(index, { actionStatus: 'processing', actionError: undefined });

    try {
      await validerPropositionIA(proposition.id, {
        confirmerConflit: Boolean(proposition.conflits?.length),
        propositionFallback: proposition,
      });
      terminerActionProposition(proposition, index, 'validated');
      try {
        await refresh();
      } catch {
        mettreAJourMessage(index, {
          actionError: 'Action confirmée, mais l’agenda n’a pas pu être actualisé.',
        });
      }
    } catch (actionError) {
      mettreAJourMessage(index, {
        actionStatus: 'pending',
        actionError: actionError instanceof Error
          ? actionError.message
          : 'Impossible de valider cette action.',
      });
    } finally {
      setActionPropositionEnCours(null);
    }
  };

  const annulerActionProposee = async (proposition: Proposition, index: number) => {
    if (actionPropositionEnCours !== null) return;
    setActionPropositionEnCours(proposition.id);
    mettreAJourMessage(index, { actionStatus: 'processing', actionError: undefined });

    try {
      await annulerPropositionIA(proposition.id, proposition);
      terminerActionProposition(proposition, index, 'cancelled');
    } catch (actionError) {
      mettreAJourMessage(index, {
        actionStatus: 'pending',
        actionError: actionError instanceof Error
          ? actionError.message
          : 'Impossible d’annuler cette action.',
      });
    } finally {
      setActionPropositionEnCours(null);
    }
  };

  const demarrerEnregistrement = async () => {
    setErreur('');
    setTranscriptionPrete(false);

    try {
      const permission = await AudioModule.requestRecordingPermissionsAsync();
      if (!permission.granted) {
        setErreur('L’accès au microphone est nécessaire pour dicter un message.');
        return;
      }

      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      await enregistreur.prepareToRecordAsync(RecordingPresets.HIGH_QUALITY);
      enregistreur.record();
      setEnregistrementActif(true);
    } catch (recordingError) {
      setErreur(
        recordingError instanceof Error
          ? recordingError.message
          : 'Impossible de démarrer l’enregistrement audio.'
      );
    }
  };

  const terminerEnregistrement = async () => {
    setEnregistrementActif(false);
    setTranscriptionEnCours(true);
    setErreur('');

    try {
      await enregistreur.stop();
      const uri = enregistreur.uri;
      if (!uri) {
        throw new Error('Aucun enregistrement audio n’a été créé.');
      }

      const transcription = (await transcrireAudio(uri)).trim();
      if (!transcription) {
        throw new Error('Aucune parole n’a été reconnue. Vous pouvez réessayer.');
      }

      setTexteDemande(
        texteDemande.trim()
          ? `${texteDemande.trim()}\n${transcription}`
          : transcription
      );
      setTypeSaisie('voix');
      setTranscriptionPrete(true);
    } catch (transcriptionError) {
      setErreur(
        transcriptionError instanceof Error
          ? transcriptionError.message
          : 'Impossible de transcrire cet enregistrement. Réessayez.'
      );
    } finally {
      setTranscriptionEnCours(false);
      try {
        await setAudioModeAsync({ allowsRecording: false });
      } catch (modeError) {
        setErreur(
          modeError instanceof Error
            ? modeError.message
            : 'Impossible de rétablir le mode audio.'
        );
      }
    }
  };

  const nouvelleConversation = () => {
    reinitialiserDemande();
    setTranscriptionPrete(false);
    setErreur('');
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.page}>
          <View style={styles.header}>
            <View style={styles.headerIcon}>
              <SymbolView name={{ ios: 'sparkle', android: 'auto_awesome', web: 'auto_awesome' }} size={22} tintColor={AppDesign.accentDark} />
            </View>
            <View style={styles.headerCopy}>
              <Text style={styles.title}>Assistant</Text>
              <Text style={styles.subtitle}>Votre agenda, en langage naturel</Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Nouvelle conversation"
              disabled={chargement || enregistrementActif || transcriptionEnCours || propositionsEnAttente.length > 0}
              onPress={nouvelleConversation}
              style={({ pressed }) => [
                styles.newChatButton,
                chargement || enregistrementActif || transcriptionEnCours || propositionsEnAttente.length > 0
                  ? styles.sendButtonDisabled
                  : null,
                pressed ? styles.pressed : null,
              ]}>
              <SymbolView name={{ ios: 'square.and.pencil', android: 'edit_square', web: 'edit_square' }} size={19} tintColor={AppDesign.accentDark} />
            </Pressable>
          </View>

          <ScrollView
            ref={conversationRef}
            style={styles.conversation}
            contentContainerStyle={styles.conversationContent}
            keyboardShouldPersistTaps="handled">
            {!conversation.length ? (
              <>
                <View style={styles.welcomeRow}>
                  <AIAvatar />
                  <View style={styles.welcomeBubble}>
                    <Text style={styles.messageText}>Bonjour{user?.nom ? ` ${user.nom}` : ''} ! Je suis là pour discuter, répondre à vos questions ou vous aider avec votre agenda.</Text>
                    <Text style={styles.messageHint}>Vous pouvez me demander librement ce que vous voulez, ou me confier une action sur votre agenda.</Text>
                  </View>
                </View>
                <View style={styles.suggestions}>
                  {suggestions.map((suggestion) => (
                    <Pressable
                      key={suggestion}
                      onPress={() => {
                        setTexteDemande(suggestion);
                        setTypeSaisie('texte');
                        setTranscriptionPrete(false);
                      }}
                      style={({ pressed }) => [styles.suggestion, pressed ? styles.pressed : null]}>
                      <Text style={styles.suggestionText}>{suggestion}</Text>
                    </Pressable>
                  ))}
                </View>
              </>
            ) : conversation.map((message, index) => (
              <MessageBubble
                key={`${index}-${message.role}`}
                message={message}
                onValidate={message.proposition ? () => void validerActionProposee(message.proposition!, index) : undefined}
                onCancel={message.proposition ? () => void annulerActionProposee(message.proposition!, index) : undefined}
              />
            ))}
            {chargement ? (
              <View style={styles.thinkingRow}>
                <AIAvatar />
                <View style={styles.thinkingBubble}>
                  <ActivityIndicator size="small" color={AppDesign.accent} />
                  <Text style={styles.messageHint}>Je réfléchis…</Text>
                </View>
              </View>
            ) : null}
            {erreur ? <Text accessibilityRole="alert" style={styles.error}>{erreur}</Text> : null}
          </ScrollView>

          <View style={styles.composerArea}>
            <Text style={styles.disclaimer}>
              Décrivez librement votre besoin ; l’assistant vous demandera des précisions si nécessaire.
            </Text>
            <View style={styles.composer}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={enregistrementActif ? 'Terminer la dictée' : 'Dicter un message'}
                accessibilityState={{ disabled: chargement || transcriptionEnCours }}
                disabled={chargement || transcriptionEnCours}
                onPress={() => void (enregistrementActif ? terminerEnregistrement() : demarrerEnregistrement())}
                style={({ pressed }) => [
                  styles.micButton,
                  enregistrementActif ? styles.recordingMicButton : null,
                  pressed ? styles.pressed : null,
                ]}>
                {transcriptionEnCours
                  ? <ActivityIndicator size="small" color={AppDesign.accentDark} />
                  : <SymbolView
                      name={enregistrementActif
                        ? { ios: 'stop.fill', android: 'stop', web: 'stop' }
                        : { ios: 'mic', android: 'mic', web: 'mic' }}
                      size={19}
                      tintColor={enregistrementActif ? AppDesign.red : AppDesign.accentDark}
                    />}
              </Pressable>
              <TextInput
                accessibilityLabel="Écrire un message à l’assistant"
                value={texteDemande}
                onChangeText={(value) => {
                  setTexteDemande(value);
                  setTypeSaisie('texte');
                  setTranscriptionPrete(false);
                  setErreur('');
                }}
                placeholder={demandeAClarifier ? 'Répondez à la question…' : 'Écrivez votre demande…'}
                placeholderTextColor={AppDesign.textMuted}
                multiline
                maxLength={2000}
                editable={!chargement && !enregistrementActif && !transcriptionEnCours}
                style={styles.input}
                textAlignVertical="center"
              />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Envoyer le message"
                disabled={!texteDemande.trim() || chargement || enregistrementActif || transcriptionEnCours}
                onPress={() => void envoyerMessage()}
                style={({ pressed }) => [
                  styles.sendButton,
                  (!texteDemande.trim() || chargement || enregistrementActif || transcriptionEnCours) ? styles.sendButtonDisabled : null,
                  pressed ? styles.pressed : null,
                ]}>
                {chargement
                  ? <ActivityIndicator size="small" color="#FFFFFF" />
                  : <SymbolView name={{ ios: 'arrow.up', android: 'arrow_upward', web: 'arrow_upward' }} size={19} tintColor="#FFFFFF" />}
              </Pressable>
            </View>
            <Text style={styles.voiceNote}>
              {enregistrementActif
                ? 'Enregistrement en cours · touchez le micro pour terminer.'
                : transcriptionEnCours
                  ? 'Transcription locale en cours…'
                  : transcriptionPrete
                    ? 'Transcription prête : relisez et corrigez le texte avant de l’envoyer.'
                    : 'Votre audio est transcrit par le backend, sans service externe.'}
            </Text>
          </View>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function AIAvatar() {
  return (
    <View style={styles.aiAvatar}>
      <SymbolView name={{ ios: 'sparkle', android: 'auto_awesome', web: 'auto_awesome' }} size={17} tintColor={AppDesign.accentDark} />
    </View>
  );
}

function MessageBubble({
  message,
  onValidate,
  onCancel,
}: {
  message: {
    role: 'user' | 'assistant';
    texte: string;
    type?: string;
    proposition?: Proposition;
    actionStatus?: 'pending' | 'processing' | 'validated' | 'cancelled';
    actionError?: string;
  };
  onValidate?: () => void;
  onCancel?: () => void;
}) {
  const isUser = message.role === 'user';
  const actionStatus = message.actionStatus;
  return (
    <View style={isUser ? styles.userRow : styles.assistantMessage}>
      <View style={isUser ? null : styles.assistantMessageRow}>
        {!isUser ? <AIAvatar /> : null}
        <View style={[
          isUser ? styles.userBubble : styles.welcomeBubble,
          message.type === 'question' ? styles.questionBubble : null,
          message.type === 'success' ? styles.successBubble : null,
          message.type === 'proposal' ? styles.proposalBubble : null,
        ]}>
          <Text style={isUser ? styles.userMessage : styles.messageText}>{message.texte}</Text>
        </View>
      </View>
      {message.proposition ? (
        <ProposalActionCard
          proposition={message.proposition}
          status={actionStatus || 'pending'}
          error={message.actionError}
          onValidate={onValidate}
          onCancel={onCancel}
        />
      ) : null}
    </View>
  );
}

function ProposalActionCard({
  proposition,
  status,
  error,
  onValidate,
  onCancel,
}: {
  proposition: Proposition;
  status: 'pending' | 'processing' | 'validated' | 'cancelled';
  error?: string;
  onValidate?: () => void;
  onCancel?: () => void;
}) {
  const isDelete = proposition.action === 'suppression';
  const isEdit = proposition.action === 'modification';
  const isConflict = Boolean(proposition.conflits?.length);
  const eventToShow = isDelete ? proposition.evenementCible : proposition.evenement;
  const currentEvent = proposition.evenementCible;
  const eventDate = formatProposalDate(eventToShow?.dateDebut, eventToShow?.dateFin);

  return (
    <View style={styles.proposalCard}>
      <View style={styles.proposalCardHeader}>
        <View style={styles.proposalCardIcon}>
          <SymbolView
            name={isDelete
              ? { ios: 'trash', android: 'delete', web: 'delete' }
              : isEdit
                ? { ios: 'pencil', android: 'edit', web: 'edit' }
                : { ios: 'calendar.badge.plus', android: 'event', web: 'event' }}
            size={17}
            tintColor={isDelete ? AppDesign.red : AppDesign.accentDark}
          />
        </View>
        <View style={styles.proposalCardCopy}>
          <Text style={styles.proposalCardTitle}>
            {isDelete ? 'Supprimer de l’agenda' : isEdit ? 'Modifier dans l’agenda' : 'Ajouter à l’agenda'}
          </Text>
          <Text style={styles.proposalCardEvent}>
            {isDelete ? currentEvent?.titre : eventToShow?.titre}
          </Text>
          {isEdit && currentEvent ? (
            <Text style={styles.proposalCardDetail}>
              Avant : {currentEvent.titre} · {formatProposalDate(currentEvent.dateDebut, currentEvent.dateFin)}
            </Text>
          ) : null}
          {eventDate ? <Text style={styles.proposalCardDetail}>{eventDate}</Text> : null}
          {!isDelete && eventToShow?.lieu ? (
            <Text style={styles.proposalCardDetail}>{eventToShow.lieu}</Text>
          ) : null}
        </View>
      </View>
      {isConflict ? (
        <Text style={styles.proposalConflict}>
          Conflit avec « {proposition.conflits?.[0]?.titre || 'un autre événement'} ».
          La validation forcera ce créneau.
        </Text>
      ) : null}
      {status === 'pending' || status === 'processing' ? (
        <>
          {error ? <Text accessibilityRole="alert" style={styles.proposalError}>{error}</Text> : null}
          <View style={styles.proposalActions}>
            <Pressable
              accessibilityRole="button"
              disabled={status === 'processing'}
              onPress={onCancel}
              style={({ pressed }) => [styles.proposalCancelButton, pressed ? styles.pressed : null]}>
              <Text style={styles.proposalCancelText}>Annuler</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              disabled={status === 'processing'}
              onPress={onValidate}
              style={({ pressed }) => [
                isDelete ? styles.proposalDeleteButton : styles.proposalConfirmButton,
                pressed ? styles.pressed : null,
              ]}>
              {status === 'processing'
                ? <ActivityIndicator size="small" color={isDelete ? AppDesign.red : '#FFFFFF'} />
                : <Text style={isDelete ? styles.proposalDeleteText : styles.proposalConfirmText}>
                    {isConflict ? 'Valider quand même' : 'Valider'}
                  </Text>}
            </Pressable>
          </View>
        </>
      ) : (
        <View style={styles.proposalDoneRow}>
          <SymbolView
            name={status === 'validated'
              ? { ios: 'checkmark.circle.fill', android: 'check_circle', web: 'check_circle' }
              : { ios: 'xmark.circle.fill', android: 'cancel', web: 'cancel' }}
            size={17}
            tintColor={status === 'validated' ? AppDesign.accentDark : AppDesign.textMuted}
          />
          <Text style={styles.proposalDoneText}>
            {status === 'validated'
              ? isDelete ? 'Suppression confirmée' : isEdit ? 'Modification confirmée' : 'Ajout confirmé'
              : 'Action annulée'}
          </Text>
        </View>
      )}
      {status !== 'pending' && status !== 'processing' && error ? (
        <Text accessibilityRole="alert" style={styles.proposalError}>{error}</Text>
      ) : null}
    </View>
  );
}

function formatProposalDate(dateDebut?: string, dateFin?: string): string | null {
  if (!dateDebut) return null;
  const debut = new Date(dateDebut);
  if (Number.isNaN(debut.getTime())) return null;
  const jour = debut.toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' });
  const heureDebut = debut.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  if (!dateFin) return `${jour} · ${heureDebut}`;
  const fin = new Date(dateFin);
  if (Number.isNaN(fin.getTime())) return `${jour} · ${heureDebut}`;
  const heureFin = fin.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  return `${jour} · ${heureDebut} – ${heureFin}`;
}

function resumeEvenement(evenement?: Proposition['evenement'] | Proposition['evenementCible']): string {
  const titre = evenement?.titre?.trim() || 'Événement';
  const date = evenement?.dateDebut;
  if (!date) return `« ${titre} »`;
  const dateTexte = new Date(date).toLocaleString('fr-FR', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
  return `« ${titre} » · ${dateTexte}`;
}

function resumeProposition(proposition: Proposition): string {
  const conflit = proposition.conflits?.[0];
  if (conflit) {
    return `Le créneau proposé chevauche « ${conflit.titre} ». ${resumeEvenement(proposition.evenement)}.`;
  }
  if (proposition.action === 'suppression') {
    return `Je vous propose de supprimer ${resumeEvenement(proposition.evenementCible)}. Confirmez ou rejetez cette action.`;
  }
  if (proposition.action === 'modification') {
    return `Je vous propose de modifier ${resumeEvenement(proposition.evenementCible)}. Nouvelle version : ${resumeEvenement(proposition.evenement)}.`;
  }
  return `Voici une proposition à vérifier : ${resumeEvenement(proposition.evenement)}.`;
}

function messageActionAppliquee(proposition: Proposition): string {
  const titre = proposition.action === 'suppression'
    ? proposition.evenementCible?.titre
    : proposition.evenement?.titre;
  const nom = `« ${titre?.trim() || 'Événement'} »`;

  if (proposition.action === 'suppression') {
    return `${nom} a été supprimé de votre agenda.`;
  }
  if (proposition.action === 'modification') {
    return `${nom} a été mis à jour dans votre agenda.`;
  }
  return `${nom} a été ajouté à votre agenda.`;
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: AppDesign.background },
  flex: { flex: 1 },
  page: { flex: 1, backgroundColor: AppDesign.background },
  header: {
    minHeight: 68, paddingHorizontal: 18, paddingVertical: 9, flexDirection: 'row',
    alignItems: 'center', gap: 11, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: AppDesign.border
  },
  headerIcon: { width: 40, height: 40, borderRadius: 14, backgroundColor: AppDesign.accentSoft, alignItems: 'center', justifyContent: 'center' },
  headerCopy: { flex: 1, gap: 2 },
  title: { color: AppDesign.text, fontSize: 17, fontWeight: '700' },
  subtitle: { color: AppDesign.textMuted, fontSize: 10 },
  newChatButton: { width: 38, height: 38, borderRadius: 12, backgroundColor: AppDesign.accentSoft, alignItems: 'center', justifyContent: 'center' },
  conversation: { flex: 1 },
  conversationContent: { flexGrow: 1, padding: 16, gap: 15 },
  welcomeRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, maxWidth: '96%' },
  assistantMessage: { maxWidth: '96%', gap: 7 },
  assistantMessageRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  aiAvatar: { width: 29, height: 29, borderRadius: 11, backgroundColor: AppDesign.accentSoft, alignItems: 'center', justifyContent: 'center' },
  welcomeBubble: { flex: 1, gap: 6, padding: 13, borderRadius: 15, borderTopLeftRadius: 5, backgroundColor: AppDesign.surface, borderWidth: 1, borderColor: AppDesign.border },
  messageText: { color: AppDesign.text, fontSize: 13, lineHeight: 19 },
  messageHint: { color: AppDesign.textMuted, fontSize: 11, lineHeight: 16 },
  suggestions: { marginLeft: 37, gap: 7, alignSelf: 'flex-start' },
  suggestion: { paddingVertical: 8, paddingHorizontal: 12, borderRadius: 18, borderWidth: 1, borderColor: '#CEDBCB', backgroundColor: AppDesign.accentSoft },
  suggestionText: { color: AppDesign.accentDark, fontSize: 11, fontWeight: '600' },
  userRow: { alignItems: 'flex-end' },
  userBubble: { maxWidth: '84%', padding: 12, borderRadius: 15, borderTopRightRadius: 5, backgroundColor: AppDesign.accent },
  userMessage: { color: '#FFFFFF', fontSize: 13, lineHeight: 19 },
  questionBubble: { backgroundColor: AppDesign.amberSoft, borderColor: '#F0D8A7' },
  successBubble: { backgroundColor: AppDesign.accentSoft, borderColor: '#D5E4D3' },
  proposalBubble: { backgroundColor: AppDesign.blueSoft, borderColor: '#D7E2EE' },
  proposalCard: {
    marginLeft: 37, padding: 12, gap: 10, borderRadius: 14, borderWidth: 1,
    borderColor: AppDesign.border, backgroundColor: AppDesign.surface,
  },
  proposalCardHeader: { flexDirection: 'row', alignItems: 'flex-start', gap: 9 },
  proposalCardIcon: {
    width: 32, height: 32, borderRadius: 10, alignItems: 'center', justifyContent: 'center',
    backgroundColor: AppDesign.accentSoft,
  },
  proposalCardCopy: { flex: 1, gap: 3 },
  proposalCardTitle: { color: AppDesign.text, fontSize: 12, fontWeight: '700' },
  proposalCardEvent: { color: AppDesign.text, fontSize: 12 },
  proposalCardDetail: { color: AppDesign.textMuted, fontSize: 10, lineHeight: 15 },
  proposalConflict: { padding: 8, borderRadius: 9, color: AppDesign.amber, backgroundColor: AppDesign.amberSoft, fontSize: 10, lineHeight: 15 },
  proposalError: { color: AppDesign.red, fontSize: 10, lineHeight: 15 },
  proposalActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8 },
  proposalCancelButton: {
    minWidth: 84, minHeight: 36, paddingHorizontal: 13, borderRadius: 10,
    alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: AppDesign.border,
  },
  proposalCancelText: { color: AppDesign.textMuted, fontSize: 11, fontWeight: '600' },
  proposalConfirmButton: {
    minWidth: 94, minHeight: 36, paddingHorizontal: 14, borderRadius: 10,
    alignItems: 'center', justifyContent: 'center', backgroundColor: AppDesign.accent,
  },
  proposalConfirmText: { color: '#FFFFFF', fontSize: 11, fontWeight: '700' },
  proposalDeleteButton: {
    minWidth: 94, minHeight: 36, paddingHorizontal: 14, borderRadius: 10,
    alignItems: 'center', justifyContent: 'center', backgroundColor: AppDesign.redSoft,
  },
  proposalDeleteText: { color: AppDesign.red, fontSize: 11, fontWeight: '700' },
  proposalDoneRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  proposalDoneText: { color: AppDesign.textMuted, fontSize: 10, fontWeight: '600' },
  thinkingRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  thinkingBubble: { flexDirection: 'row', alignItems: 'center', gap: 9, padding: 11, borderRadius: 14, backgroundColor: AppDesign.surface },
  error: { padding: 11, borderRadius: 11, color: AppDesign.red, backgroundColor: AppDesign.redSoft, fontSize: 12, lineHeight: 18 },
  composerArea: { paddingHorizontal: 13, paddingTop: 9, paddingBottom: 7, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: AppDesign.border, backgroundColor: AppDesign.surface },
  disclaimer: { marginBottom: 7, color: AppDesign.textMuted, fontSize: 9, textAlign: 'center' },
  composer: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 7, padding: 4, paddingLeft: 8, borderRadius: 17, borderWidth: 1, borderColor: AppDesign.border, backgroundColor: AppDesign.background },
  micButton: { width: 36, height: 36, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: AppDesign.accentSoft },
  recordingMicButton: { backgroundColor: AppDesign.redSoft },
  input: { flex: 1, maxHeight: 96, minHeight: 36, paddingVertical: 7, color: AppDesign.text, fontSize: 13 },
  sendButton: { width: 36, height: 36, borderRadius: 13, backgroundColor: AppDesign.accent, alignItems: 'center', justifyContent: 'center' },
  sendButtonDisabled: { backgroundColor: '#AFB9AC' },
  voiceNote: { marginTop: 5, color: AppDesign.textMuted, fontSize: 9, textAlign: 'center' },
  pressed: { opacity: 0.75 }
});
