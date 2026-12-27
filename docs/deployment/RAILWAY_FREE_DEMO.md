# Déploiement du portfolio — Railway Free

## 1. Architecture de déploiement

Le déploiement actuel d'EventPulse Analytics utilise deux services Railway distincts :

### Service Web

- Application React compilée avec Vite.
- Servie avec `vite preview`.
- Domaine public : `https://eventpulseweb-production.up.railway.app`.
- Variable de build `VITE_API_BASE_URL` pointant vers l'API.

### Service API

- API REST Express sous `/api/v1`.
- Workers BullMQ démarrés avec le processus API.
- Commande de démarrage :

```bash
npm run start:combined --workspace @eventpulse/api
```

### Service de données

- PostgreSQL hébergé sur Neon.
- Redis hébergé sur Upstash.
- Stockage temporaire des fichiers sous `/tmp/eventpulse-storage`.


## 2. Limites du forfait Railway Free

Le forfait Free comprend :

- 5 $ de crédits d'utilisation par mois.
- Jusqu'à 3 services dans un projet.
- Jusqu'à 1 vCPU et 0,5 Go de RAM par service.
- 0,5 Go de stockage de volume.
- PostgreSQL, Redis et autres bases disponibles.
- Aucun moyen de paiement requis.

Les services s'endorment après 5 à 10 minutes sans trafic sortant et se réveillent à la prochaine requête.

**Attention :** le Worker BullMQ peut générer du trafic sortant régulier en interrogeant Redis. Il peut donc empêcher la mise en veille et consommer les crédits disponibles. Le coût réel doit être surveillé avant de considérer le déploiement comme durablement gratuit.

Lorsque les crédits sont épuisés, les services s'arrêtent jusqu'au prochain cycle ou à un changement de forfait.

Le stockage local `/tmp/eventpulse-storage` est temporaire. Les fichiers d'import et d'export ne doivent pas être considérés comme persistants.

## 3. Préparer PostgreSQL sur Neon

Le projet Neon utilise deux rôles :

- `neondb_owner` : réservé aux migrations et opérations administratives.
- `eventpulse_runtime` : utilisé par l'application.

Le rôle runtime doit être limité et hériter uniquement des permissions applicatives `eventpulse_app`.

Vérifier que l'URL runtime utilise le pooling Neon (`-pooler` dans l'hôte).

Ne jamais placer l'URL du rôle propriétaire dans les variables permanentes de l'application.

Pour l'application :

- `DATABASE_URL` : URL pooled du rôle runtime.
- `DATABASE_RUNTIME_URL` : même URL pooled du rôle runtime.

L'URL directe du propriétaire est réservée aux migrations exécutées séparément.

Les migrations doivent être appliquées avant le premier démarrage applicatif :

```bash
npx prisma migrate deploy --schema apps/api/prisma/schema.prisma
```

Vérifier ensuite :

```bash
npx prisma migrate status --schema apps/api/prisma/schema.prisma
```

Le résultat attendu est que la base est à jour.

## 4. Préparer Redis sur Upstash

Créer une base Redis compatible avec BullMQ.

Récupérer l'URL TLS :

```text
rediss://...
```

Elle sera configurée dans `REDIS_URL`.

Ne jamais publier cette URL dans Git ou dans la documentation.

## 5. Créer les services Railway

Le déploiement utilise deux services depuis le même dépôt GitHub :
`Mouad-El-Aouiz/EventPulse-Analytics`, branche `main`.

### 5.1 Service Web

| Paramètre | Valeur |
|---|---|
| Root Directory | `/` |
| Builder | Railpack |
| Build Command | `npm ci --include=dev --no-audit --no-fund && npm run build --workspace=@eventpulse/web` |
| Start Command | `npm run preview --workspace=@eventpulse/web -- --host 0.0.0.0 --port $PORT` |
| Domaine | `eventpulseweb-production.up.railway.app` |

Variable de build obligatoire :

```text
VITE_API_BASE_URL=https://eventpulseapi-production.up.railway.app/api/v1
```
Le domaine Web doit être autorisé par allowedHosts dans apps/web/vite.config.ts.

### 5.2 Service API

| Paramètre | Valeur |
|---|---|
| Root Directory | / |
| Builder | Railpack |
| Build Command | npm ci --include=dev --no-audit --no-fund && npm run build |
| Start Command | npm run start:combined --workspace @eventpulse/api |
| Healthcheck Path | /health |
| Healthcheck Timeout | 30 secondes |
| Domaine | eventpulseapi-production.up.railway.app |

Le service API démarre également les workers BullMQ.

Chaque service doit utiliser la branche main et être déployé indépendamment.


**Attention :** cette section décrit les paramètres que nous avons identifiés dans le déploiement actuel. Ne modifie aucun paramètre sur Railway.

## 6. Configurer les variables d'environnement

Les variables sont configurées séparément dans les deux services Railway.

### 6.1 Service Web

| Variable | Valeur |
|---|---|
| `VITE_API_BASE_URL` | `https://eventpulseapi-production.up.railway.app/api/v1` |

Cette variable doit être disponible pendant le build Vite.

### 6.2 Service API

Configurer les variables suivantes dans le service API :

| Variable | Valeur |
|---|---|
| `NODE_ENV` | `production` |
| `NODE_VERSION` | `22.24.0` |
| `DATABASE_URL` | URL pooled Neon runtime |
| `DATABASE_RUNTIME_URL` | URL pooled Neon runtime |
| `DATABASE_POOL_SIZE` | `3` |
| `REDIS_URL` | URL TLS Upstash |
| `JWT_ACCESS_SECRET` | Secret aléatoire |
| `REFRESH_TOKEN_PEPPER` | Secret aléatoire |
| `PASSWORD_RESET_TOKEN_PEPPER` | Secret aléatoire |
| `INVITATION_TOKEN_PEPPER` | Secret aléatoire |
| `API_KEY_PEPPER` | Secret aléatoire (requis par la validation de configuration, même si les routes API Keys ne sont pas exposées en V1) |
| `MAIL_ENCRYPTION_KEY` | Clé aléatoire Base64 de 32 octets, conservée durablement pour déchiffrer les jetons d'invitation stockés |
| `RESEND_API_KEY` | Clé API Resend |
| `MAIL_FROM` | Adresse expéditeur autorisée par Resend, par exemple `onboarding@resend.dev` pour le domaine de test |
| `WEB_APP_URL` | `https://eventpulseweb-production.up.railway.app` |
| `CORS_ALLOWED_ORIGINS` | `https://eventpulseweb-production.up.railway.app` |
| `AUTH_COOKIE_SECURE` | `true` |
| `AUTH_RATE_LIMIT_FAIL_CLOSED` | `true` |
| `TRUST_PROXY_HOPS` | `1` |
| `WORKER_ROLE` | `all` |
| `WORKER_IMPORTS_CONCURRENCY` | `1` |
| `WORKER_EXPORTS_CONCURRENCY` | `1` |
| `WORKER_INVITATIONS_CONCURRENCY` | `1` |
| `WORKER_MAINTENANCE_CONCURRENCY` | `1` |
| `STORAGE_ROOT` | `/tmp/eventpulse-storage` |
| `LOG_LEVEL` | `info` |

Les secrets doivent être générés indépendamment et ne doivent jamais être commis dans Git. `MAIL_ENCRYPTION_KEY` doit être une clé Base64 décodant en exactement 32 octets. Ne pas la régénérer après l'enregistrement d'invitations chiffrées : les jetons déjà stockés ne seraient plus déchiffrables. Les trois variables `RESEND_API_KEY`, `MAIL_FROM` et `WEB_APP_URL` doivent être définies ensemble ou laissées toutes les trois absentes. En production, `WEB_APP_URL` doit utiliser HTTPS.

La configuration Resend décrite ici sert à l'envoi des invitations. Elle ne rend pas disponible l'envoi des emails de réinitialisation du mot de passe, qui reste désactivé en V1. Avec `onboarding@resend.dev`, les destinataires sont limités par Resend à l'adresse associée au compte Resend ; l'envoi à d'autres destinataires nécessite un domaine vérifié.

Les URLs Neon et Upstash ne doivent jamais être publiées dans la documentation.

`CORS_ALLOWED_ORIGINS` doit contenir exactement l'origine HTTPS du frontend, sans slash final.

## 7. Premier déploiement

Avant le premier déploiement ou après une modification importante :

1. Vérifier que les deux services Railway utilisent le dépôt GitHub et la branche `main`.
2. Vérifier que les migrations Prisma sont appliquées sur la base Neon.
3. Vérifier les variables d'environnement du service API et du service Web.
4. Vérifier que chaque service possède son propre domaine public.
5. Vérifier que `CORS_ALLOWED_ORIGINS` contient exactement l'origine du service Web.
6. Déployer d'abord le service API.
7. Vérifier son démarrage et son endpoint `/health`.
8. Déployer ensuite le service Web.
9. Examiner les logs des deux services.

Le démarrage de l'API doit confirmer :

- Connexion PostgreSQL.
- Connexion Redis.
- Enregistrement des tâches de maintenance.
- Démarrage des workers BullMQ.
- Démarrage du serveur HTTP.

Ne pas considérer un build réussi comme une preuve que toute l'application fonctionne.

## 8. Vérifications après déploiement

### 8.1 Service Web

| URL | Résultat attendu |
|---|---|
| `https://eventpulseweb-production.up.railway.app/` | Interface React |
| `https://eventpulseweb-production.up.railway.app/events` | Application React avec navigation fonctionnelle |

Vérifier également :
- Le chargement des fichiers JavaScript et CSS.
- L'absence d'erreurs dans la console du navigateur.
- La communication avec l'API distante.

### 8.2 Service API

| URL | Résultat attendu |
|---|---|
| `https://eventpulseapi-production.up.railway.app/health` | HTTP 200 et statut de santé OK |
| `https://eventpulseapi-production.up.railway.app/api/v1/events` | Réponse API, authentification requise |

### 8.3 Parcours fonctionnels

Effectuer les vérifications suivantes depuis l'interface Web :

- Connexion et déconnexion.
- Navigation entre les principales pages.
- Respect des permissions selon le rôle.
- Création et consultation d'un check-in.
- Consultation des événements et des participants.
- Fonctionnement des imports et exports.
- Absence d'erreurs CORS dans le navigateur.

Vérifier les logs API et workers lorsqu'une opération asynchrone est exécutée.

## 9. Limites fonctionnelles de la démo

- Les données de démonstration sont synthétiques.
- Les fichiers stockés sous `/tmp/eventpulse-storage` sont temporaires et ne sont pas persistants.
- Les emails d'invitation sont envoyés via Resend lorsque les trois variables de configuration sont présentes. Avec `onboarding@resend.dev`, l'envoi est limité par Resend à l'adresse associée au compte ; un domaine vérifié est nécessaire pour envoyer à d'autres destinataires.
- Les emails de réinitialisation du mot de passe restent désactivés en V1.
- Le compte de démonstration OWNER est préconfiguré et testé.
- La réinitialisation automatique périodique des données n'est pas implémentée. Une intervention manuelle peut être nécessaire pour restaurer les données de démonstration.
- Ce déploiement est destiné à une démonstration de portfolio, pas à une exploitation commerciale en production.
- La consommation des crédits Railway doit être surveillée.

## 10. Sécurité et exploitation

- Ne jamais utiliser le rôle propriétaire Neon pour l'application.
- Ne jamais commiter de secrets.
- Ne jamais exposer les URL Redis et PostgreSQL.
- Conserver HTTPS et les cookies sécurisés.
- Vérifier les logs après chaque déploiement.
- Surveiller la consommation des crédits Railway.
- Ne pas exécuter de reset ou de suppression de la base de données pour corriger un déploiement.

## 11. Documentation officielle

- Railway — [Free Plan](https://docs.railway.com/pricing/free-plan)
- Railway — [Services](https://docs.railway.com/services)
- Railway — [Deployments](https://docs.railway.com/deployments/reference)
- Railway — [Infrastructure as Code](https://docs.railway.com/infrastructure-as-code/reference)
- Railway — [Quick Start](https://docs.railway.com/quick-start)
- Neon — [Documentation](https://neon.com/docs)
- Upstash — [Redis Documentation](https://upstash.com/docs/redis/overall/getstarted)