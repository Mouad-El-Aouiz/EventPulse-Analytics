# Périmètre V1 — EventPulse Analytics

Ce document distingue les fonctionnalités du V1 des fonctionnalités historiques ou futures.

## Fonctionnalités V1

- Authentification, sessions, JWT, RBAC et isolement organisationnel.
- Gestion des événements, participants, inscriptions, billets, paiements, remboursements et check-ins.
- Gestion des exposants, stands et réservations de stands.
- Fusion restreinte des participants avec protections financières, check-ins et conflits d'inscription.
- Imports CSV avec aperçu, validation, idempotence et traitement BullMQ.
- Rapports, exports CSV/XLSX/PDF et historique.
- Analytics, KPI, audit des opérations et administration des organisations.
- Création, rotation et révocation des API Keys administratives.

## Hors périmètre V1

| Élément | Statut actuel | Motif d'exclusion | Données ou implémentation résiduelle |
|---|---|---|---|
| Machine Ingestion API | Aucun endpoint actif | Décision EP-002 | API Keys administratives conservées ; provenance historique `INGESTION_API` conservée |
| Authentification machine `X-API-Key` | Absent | Décision EP-002 | Aucun middleware machine |
| Workers dédiés à la machine ingestion | Absents | Décision EP-002 | Workers d'import/export/maintenance conservés |
| Détection automatique des participants dupliqués | Absente | Décision EP-001 | Recherche manuelle conservée |
| Livraison réelle des emails | Absente | Décision EP-003 | `NullMailPort`, erreurs 503, tokens sécurisés conservés |
| Socket.IO / mises à jour temps réel | Absent | Portée SHOULD non implementée | Polling et requêtes REST conservés |
| OpenAPI/Swagger exécutable | Absent | Pas d'outil ni contrat exécutable | `API_DESIGN.md` reste la référence humaine |
| CI/CD automatisé | Absent | Infrastructure hors périmètre | Docker Compose local conservé |
| Images Docker applicatives et déploiement géré | Absents | Infrastructure hors périmètre | API, worker et frontend démarrés séparément |
| Imports Excel/XLSX | Absents | CSV confirmé comme format V1 | Le backend refuse les fichiers XLS/XLSX |
| Template CSV téléchargeable | Absent | Aucun workflow réellement implémenté | Le formulaire accepte les fichiers CSV |
| Progression vivante détaillée | Absente | Pas de Socket.IO ni UI complète | Statuts PENDING/PROCESSING/COMPLETED/FAILED conservés |
| Suite Playwright E2E complète | Absente | Pas d'infrastructure navigateur complète | Tests Vitest, HTTP et intégration conservés |
| Matrice automatisée complète des 77 règles | Absente | Qualité future | Tests métier ciblés conservés |
| Matrice automatisée complète des 24 KPI | Absente | Qualité future | Calculs et tests KPI existants conservés |
| Audit visuel/axe complet | Absent | Infrastructure future | Tests composants accessibles existants |
| Sentry | Absent | Intégration future | Pino/logs structurés conservés |
| Base de test pleinement éphémère | Absente | Aucun reset destructif | Base `_test` persistante et données UUID conservées |
| Rétention des fichiers sources d'import | Politique non approuvée | Aucun arbitrage de durée approuvé | Purge désactivée tant que `IMPORT_FILE_RETENTION_DAYS` est absent |

## Prérequis séparés du V1

La démonstration recruteur reste une préparation opérationnelle distincte :

- Compte recruteur préconfiguré.
- Jeu de données synthétiques.
- Réinitialisation reproductible.
- Environnement isolé.
- Vérification périodique des workflows.

Ces éléments ne constituent pas des fonctionnalités métier V1 et ne sont pas implémentés dans ce dépôt.

## Règle de documentation

Les documents historiques peuvent conserver des décisions antérieures mais ne doivent pas les présenter comme une fonctionnalité V1 active. Toute ambiguïté est résolue par ce document.
