# Déploiement du portfolio — Render Free

Ce guide décrit le déploiement de démonstration d'EventPulse Analytics. Il ne constitue pas une configuration de production commerciale : les services gratuits peuvent s'endormir, être redémarrés et perdre leur système de fichiers local.

## 1. Architecture retenue

Le déploiement utilise **un seul Render Web Service** :

- Express expose l'API sous `/api/v1` et les contrôles de santé sous `/health` ;
- Express sert aussi le build React (`apps/web/dist`) et renvoie `index.html` pour les routes du frontend ;
- le même processus Node démarre les workers BullMQ (`imports`, `exports`, `maintenance`) ;
- PostgreSQL est hébergé sur Neon ;
- Redis est hébergé sur Upstash.

Le frontend appelle l'API sur l'origine relative `/api/v1`. Le navigateur utilise ainsi le même domaine pour l'interface, les routes API et le cookie de rafraîchissement `ep_rt` (`HttpOnly`, `Secure`, `SameSite=Strict`). Ne pas séparer l'interface et l'API sur deux domaines `*.onrender.com` sans revoir l'authentification : `onrender.com` est traité comme suffixe public et les sous-domaines ne sont donc pas une origine « same-site » l'un pour l'autre.

Le service écoute le port fourni par Render et se lie à `0.0.0.0`. Le délai d'arrêt gracieux Render est porté à 120 secondes afin de laisser les workers terminer leurs tâches en cours lors d'un redéploiement ; les tâches dépassant la fenêtre de terminaison restent sujettes à l'arrêt forcé de la plateforme. `render.yaml` est la configuration Blueprint associée à la branche `feature/render-combined-api-worker`.

## 2. Limites connues de l'offre gratuite

- Le Web Service Render Free s'endort après une période sans requêtes entrantes et peut prendre environ une minute à se réveiller. Le premier accès d'un recruteur peut donc être lent.
- Render Free ne fournit pas de Background Worker séparé : le worker BullMQ tourne dans le même processus que l'API.
- Le système de fichiers du service gratuit est éphémère. Les fichiers uploadés/importés et les exports locaux peuvent disparaître lors d'un redémarrage, d'un redéploiement ou d'une mise en veille.
- Neon et Upstash ont des quotas gratuits susceptibles d'évoluer. Surveiller leur consommation et les limites affichées dans leurs consoles.
- Le mail de réinitialisation de mot de passe n'est pas envoyé tant qu'un fournisseur SMTP/API mail n'est pas configuré. Le compte de démonstration doit donc être précréé et ses identifiants conservés séparément.

Le stockage persistant objet (par exemple Cloudflare R2) n'est pas encore intégré à l'adaptateur de stockage de ce dépôt. Ne pas considérer les fichiers d'import/export comme durables sur Render Free.

## 3. Préparer PostgreSQL sur Neon

1. Créer un projet PostgreSQL Neon et relever la région, la base et le rôle administrateur.
2. Copier la chaîne de connexion **directe** (désactiver le toggle de pooling dans Neon) pour exécuter les migrations. Ne pas utiliser l'URL `-pooler` pour `prisma migrate deploy`.
3. Créer un login applicatif membre du rôle `eventpulse_app`, en suivant précisément [`DATABASE_HARDENING_RUNBOOK.md`](../phase-4-implementation/DATABASE_HARDENING_RUNBOOK.md), section 2. Le mot de passe doit être généré hors du dépôt et ne jamais être écrit dans une migration.
4. Copier l'URL de connexion du login runtime avec pooling activé (hôte contenant `-pooler`). Elle sera utilisée par `DATABASE_RUNTIME_URL` sur Render.
5. Appliquer les migrations **une seule fois** depuis l'environnement local ou un environnement d'administration, avec `DATABASE_URL` pointant vers l'URL directe du rôle propriétaire :

   ```bash
   npm run prisma:migrate:deploy
   npm run db:verify:integrity
   ```

   Pour `db:verify:integrity`, veiller aussi à ne pas avoir une variable `DATABASE_RUNTIME_URL` locale qui ferait utiliser le login applicatif à la place du propriétaire (la retirer temporairement ou la régler sur la même URL directe propriétaire). Le rôle propriétaire utilisé pour cette étape doit posséder les droits nécessaires aux migrations du projet, notamment à la création du rôle `eventpulse_app`. Si Neon refuse cette opération, suivre la procédure d'exploitation du runbook et créer le rôle de groupe avant de relancer les migrations.

6. Ne jamais placer l'URL du rôle propriétaire dans l'environnement permanent de l'API. Sur Render, `DATABASE_URL` et `DATABASE_RUNTIME_URL` sont toutes les deux définies sur l'URL pooled du login runtime : le schéma Zod exige `DATABASE_URL`, mais le client Prisma de l'application utilise `DATABASE_RUNTIME_URL`. L'URL propriétaire directe reste locale et temporaire pour les migrations.

`DATABASE_POOL_SIZE=3` réduit le nombre de connexions Prisma ouvertes par cette instance de démonstration.

## 4. Préparer Redis sur Upstash

1. Créer une base Redis compatible TCP dans la console Upstash (pas une base REST).
2. Copier l'URL TLS `rediss://...` et la renseigner dans `REDIS_URL` sur Render.
3. Ne pas ajouter `QUEUE_PREFIX` ou `REDIS_KEY_PREFIX` sauf besoin réel : les valeurs par défaut sont distinctes et prévues pour séparer les files BullMQ du rate limiting.

Redis est obligatoire en production : le rate limiting d'authentification échoue volontairement en mode fermé si Redis est indisponible.

## 5. Déployer sur Render

1. Pousser la branche `feature/render-combined-api-worker` sur le dépôt GitHub. Cette archive ne pousse aucun commit et ne crée pas le service Render à ta place.
2. Dans Render, créer un Blueprint depuis le dépôt et sélectionner `render.yaml`.
3. Vérifier que le service s'appelle `eventpulse-analytics`, qu'il suit la branche `feature/render-combined-api-worker` et qu'il est configuré en plan `Free`, région `Frankfurt`.
4. Lors de la création, fournir les valeurs secrètes `DATABASE_URL`, `DATABASE_RUNTIME_URL` et `REDIS_URL` depuis Neon/Upstash. Le Blueprint génère les cinq secrets d'application.
5. Vérifier que l'origine `CORS_ALLOWED_ORIGINS` correspond exactement à l'URL HTTPS du service. Si le nom du service ou le domaine change, corriger cette variable avant de valider l'authentification.
6. Laisser `AUTH_COOKIE_DOMAIN` non défini : le cookie doit rester host-only. `AUTH_COOKIE_SECURE=true`, `AUTH_RATE_LIMIT_FAIL_CLOSED=true` et `TRUST_PROXY_HOPS=1` sont configurés par le Blueprint.
7. Le build exécute `npm ci --include=dev --no-audit --no-fund && npm run build`. L'option `--include=dev` est volontaire : Render expose aussi `NODE_ENV=production` pendant le build, alors que TypeScript, Vite et Prisma CLI sont des dépendances de développement nécessaires à la compilation. Le démarrage exécute `npm run start:render --workspace @eventpulse/api`.

Les paramètres de concurrence des workers sont volontairement limités à `1` pour chaque file afin de réduire la pression mémoire sur le plan gratuit. Ne pas déployer plusieurs instances de ce même service en plan gratuit : le worker de maintenance et les consommateurs seraient démultipliés.

## 6. Contrôles après le premier déploiement

Vérifier dans cet ordre :

1. `https://eventpulse-analytics.onrender.com/health` doit répondre `200` avec `{"status":"ok"}` ; c'est le health check de vie utilisé par Render, pas un test complet de PostgreSQL ou Redis.
2. L'URL racine doit afficher l'application React compilée.
3. Une URL frontend profonde (par exemple `/events`) doit renvoyer le même `index.html`.
4. Une route API inconnue sous `/api/v1/...` doit toujours répondre en `404` Problem Details, et non renvoyer le frontend.
5. Tester la connexion, une navigation authentifiée, puis le rafraîchissement de session. Dans les outils de développement du navigateur, vérifier la présence du cookie `ep_rt` avec `Secure`, `HttpOnly` et `SameSite=Strict`.
6. Tester un flux métier simple : créer un événement, créer/associer un participant, enregistrer une inscription puis effectuer un check-in. Vérifier le résultat dans les écrans de suivi et d'analytique.
7. Tester une tâche asynchrone seulement pendant que le service est réveillé ; contrôler les logs API/worker et les résultats en base.

`/health/ready` expose actuellement l'état de la configuration d'envoi d'e-mails de réinitialisation, mais ne doit pas être interprété comme un contrôle exhaustif de la disponibilité PostgreSQL/Redis.

## 7. Préparer la démonstration recruteur

Le dépôt ne contient pas de script versionné de création d'un compte propriétaire de démonstration ni de seed synthétique complet prêt pour un environnement distant. Avant d'annoncer la démo, il faut donc encore :

- créer le compte propriétaire et l'organisation de démonstration par une procédure contrôlée ;
- charger des données synthétiques cohérentes et sans données personnelles réelles ;
- vérifier que les routes et actions exposées correspondent aux rôles prévus ;
- documenter les identifiants de démonstration dans un canal privé, jamais dans Git ;
- définir une procédure de remise à zéro des données de démo et la tester.

Ne pas ouvrir l'inscription publique ni exposer un compte propriétaire dans le dépôt. La remise à zéro doit tenir compte des tables immuables (`check_ins`, `refunds`, `audit_logs`) et des contraintes de clé étrangère : ne pas utiliser `TRUNCATE` comme procédure de reset.

## 8. Retour arrière

- Conserver la branche Git et le commit exact déployé.
- Pour revenir en arrière, sélectionner le déploiement précédent dans Render ou redéployer un commit connu ; ne pas exécuter de reset/drop PostgreSQL.
- Une migration déjà appliquée ne doit pas être annulée manuellement sans migration corrective et analyse des données.
- Après chaque redéploiement, refaire au minimum les contrôles `/health`, chargement frontend, connexion/refresh et un flux métier.

## Références fournisseurs

- [Render — Free services](https://render.com/docs/free)
- [Render — Node.js version](https://render.com/docs/node-version)
- [Render — Blueprints](https://render.com/docs/blueprint-spec)
- [Neon — Connection pooling](https://neon.com/docs/connect/connection-pooling)
- [Neon — Connect to Neon](https://neon.com/docs/get-started/connect-neon)
- [Upstash — Redis](https://upstash.com/docs/redis/overall/getstarted)
