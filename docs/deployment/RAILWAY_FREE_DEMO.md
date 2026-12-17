# Déploiement du portfolio — Railway Free

## 1. Architecture de déploiement

EventPulse Analytics est déployé sous forme d'un service Node.js combiné :

- Frontend React compilé et servi par Express.
- API REST Express sous `/api/v1`.
- Workers BullMQ pour les imports, exports et tâches de maintenance.
- PostgreSQL hébergé sur Neon.
- Redis hébergé sur Upstash.

Le processus combiné démarre avec :

```bash
npm run start:combined --workspace @eventpulse/api
```

Le frontend, l'API et les cookies d'authentification partagent la même origine. Ne pas séparer le frontend et l'API sur des domaines différents sans revoir la configuration CORS et les cookies.

Railway fournit le port via `PORT`. Le serveur doit écouter sur `0.0.0.0`.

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

## 5. Créer le projet Railway

1. Ouvrir le tableau de bord Railway.
2. Créer un nouveau projet.
3. Choisir le déploiement depuis GitHub.
4. Sélectionner le dépôt `Mouad-El-Aouiz/EventPulse-Analytics`.
5. Sélectionner la branche `main` après sa fusion.
6. Configurer le service à partir de la racine du dépôt.

Paramètres du service :

| Paramètre | Valeur |
|---|---|
| Root Directory | `/` |
| Builder | Railpack |
| Build Command | `npm ci --include=dev --no-audit --no-fund && npm run build` |
| Start Command | `npm run start:combined --workspace @eventpulse/api` |
| Healthcheck Path | `/health` |
| Healthcheck Timeout | `30` secondes |

Définir également :

```text
NODE_VERSION=22.24.0
```

Le dépôt contient `.node-version` et `.nvmrc` pour fixer la version Node.js.

## 6. Configurer les variables d'environnement

Configurer les variables suivantes dans le service Railway :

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
| `API_KEY_PEPPER` | Secret aléatoire |
| `CORS_ALLOWED_ORIGINS` | Origine HTTPS Railway générée |
| `AUTH_COOKIE_SECURE` | `true` |
| `AUTH_RATE_LIMIT_FAIL_CLOSED` | `true` |
| `TRUST_PROXY_HOPS` | `1` |
| `WORKER_ROLE` | `all` |
| `WORKER_IMPORTS_CONCURRENCY` | `1` |
| `WORKER_EXPORTS_CONCURRENCY` | `1` |
| `WORKER_MAINTENANCE_CONCURRENCY` | `1` |
| `STORAGE_ROOT` | `/tmp/eventpulse-storage` |
| `LOG_LEVEL` | `info` |

Les cinq secrets doivent être générés indépendamment et ne doivent jamais être commis dans Git.

`CORS_ALLOWED_ORIGINS` doit correspondre exactement au domaine HTTPS généré par Railway, sans slash final.

Ne pas remplacer les URLs Neon et Upstash par des URLs fictives ou des valeurs locales.

## 7. Premier déploiement

1. Vérifier que les migrations Neon sont appliquées.
2. Vérifier les variables d'environnement.
3. Générer le domaine public Railway dans les paramètres réseau du service.
4. Renseigner ce domaine dans `CORS_ALLOWED_ORIGINS`.
5. Lancer le déploiement.
6. Examiner les logs de compilation et de démarrage.

Le démarrage doit confirmer :

- Connexion PostgreSQL.
- Connexion Redis.
- Enregistrement des tâches de maintenance.
- Démarrage des workers BullMQ.
- Démarrage du serveur HTTP.

Ne pas considérer un build réussi comme une preuve que toute l'application fonctionne.

## 8. Vérifications après déploiement

Tester les routes suivantes :

| URL | Résultat attendu |
|---|---|
| `/` | Interface React |
| `/health` | HTTP 200 et `{"status":"ok"}` |
| `/events` | Application React |
| `/api/v1/events` | Réponse API, authentification requise |

Vérifier également :

- Les fichiers JavaScript et CSS.
- La connexion et la déconnexion.
- Le cookie de rafraîchissement.
- Les accès PostgreSQL et Redis.
- La création d'un événement.
- Les inscriptions et check-ins.
- Les tâches asynchrones.
- Les logs et la consommation des crédits.

Le health check `/health` vérifie la disponibilité HTTP, pas l'intégralité des dépendances.

## 9. Limites fonctionnelles de la démo

- Les fichiers locaux sont temporaires.
- L'envoi réel des emails de réinitialisation de mot de passe n'est pas configuré.
- Le compte recruteur préconfiguré et les données synthétiques doivent être préparés et testés avant de déclarer la démo publique prête.
- Une stratégie de réinitialisation périodique des données doit être définie.
- La consommation Railway doit être surveillée.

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