# Agenda IA - application mobile

Application Expo/React Native pour Android et iOS, avec une interface Web de
développement.

## Démarrage

1. Démarrez MySQL, le backend et la gateway en suivant les instructions dans
   [le README du backend](../agenda-ia-backend/README.md) et
   [le README de la gateway](../agenda-ia-gateway/README.md).
2. Installez les dépendances :

   ```powershell
   npm install
   ```

3. Configurez l'URL de la gateway accessible depuis l'appareil avant de lancer
   Expo :

   ```powershell
   $env:EXPO_PUBLIC_API_URL = "http://localhost:8080/api/v1"
   npx expo start
   ```

`localhost` convient au Web local et au simulateur iOS. Pour l'émulateur
Android, utilisez `http://10.0.2.2:8080/api/v1`. Pour un téléphone physique,
remplacez `localhost` par l'adresse IP locale de l'ordinateur et vérifiez que
le téléphone et l'ordinateur sont sur le même réseau. En production, utilisez
l'URL HTTPS publique de la gateway.

Les requêtes IA utilisent le jeton de la session connectée. Les réponses
simulées sont désactivées par défaut ; pour une démonstration sans backend,
activez-les avant de lancer Expo :

```powershell
$env:EXPO_PUBLIC_AI_MOCKS = "true"
```

## Parcours disponibles

- Création de compte avec consentement explicite au traitement IA, connexion
  et déconnexion avec révocation de session.
- Choix du mode aperçu ou automatique, enregistré sur le profil utilisateur.
- Création minimale d'un événement et partage d'un lien public valable sept
  jours.
- Consultation d'une invitation depuis l'application ou la page Web.

Sur Android et iOS, le jeton d'accès est stocké avec `expo-secure-store`. En
Web, il reste en mémoire et n'est pas persisté dans `localStorage`.

## Vérification

```powershell
npx expo lint
npx tsc --noEmit
```
