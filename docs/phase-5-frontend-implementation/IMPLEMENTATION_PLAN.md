# Phase 5 — Plan d'implémentation frontend

Date de l'audit : 2026-11-29
Branche de travail : `feature/phase-5-complete`

## 1. État initial

### 1.1 Déjà livré (Phases 5.1 à 5.4)

- Fondation React 19, TypeScript strict, Vite, Tailwind 4.
- Client API centralisé (`lib/api/client.ts`), rafraîchissement single-flight, gestion des Problem Details.
- TanStack Query configuré, Zustand pour la session, React Router.
- Authentification, restauration de session, gardes `ProtectedRoute` / `GuestOnlyRoute`, changement d'organisation.
- Dashboard Overview : KPI, graphiques Revenus, tableau des événements récents, filtres de période synchronisés avec l'URL.
- Tests Vitest / Testing Library des couches API, filtres, KPI, graphiques, tableau, page et routes.

Ces éléments ne sont pas réécrits. Les seules modifications prévues sont des intégrations indispensables (layout applicatif partagé, client de téléchargement/upload, composants analytics partagés).

### 1.2 Structure frontend initiale

```
apps/web/src/
  app/                 App.tsx, providers.tsx
  config/              env.ts
  features/
    auth/              login, session, gardes
    overview/          dashboard 5.4
  lib/api/             client, erreurs, refresh, query client
  stores/              session.store.ts
  styles/              globals.css
  test/                fixtures auth + overview
```

Absences constatées :
- aucun shell applicatif (sidebar, header, breadcrumbs, page header) ;
- aucun composant UI partagé (`components/ui` ne contient qu'un `.gitkeep`) ;
- aucune feature métier hors auth/overview ;
- aucune route lazy ni découpage de bundle.

## 2. Contrats backend réels

Enveloppes :
- succès simple : `{ data: T }` ;
- collection : `{ data: T[] }` ;
- pagination curseur : `{ data: T[], meta: { limit, hasMore, nextCursor } }` ;
- erreurs : Problem Details (`type`, `title`, `status`, `code`, `detail?`, `requestId?`, `errors?`).

Rôles : `OWNER`, `ADMIN`, `EVENT_MANAGER`, `ANALYST`, `VIEWER`.
Un `EVENT_MANAGER` est limité à ses événements assignés et doit fournir `eventId` sur participants, inscriptions, transactions, remboursements, check-ins et imports.

### 2.1 Événements et billets

| Fonction | Endpoint | Rôles |
|---|---|---|
| Liste | `GET /events` (`limit`, `cursor`, `status`, `eventType`, `from`, `to`, `q`, `managerMembershipId`, `sort`) | Tous, périmètre/statuts filtrés côté serveur |
| Détail | `GET /events/:eventId` | Tous, statuts visibles |
| Création | `POST /events` | O, A, EM |
| Mise à jour | `PATCH /events/:eventId` | O, A, EM |
| Suppression | `DELETE /events/:eventId` | O, A — DRAFT/CANCELLED sans inscription |
| Transitions | `POST /events/:eventId/{publish,start,complete,archive,cancel}` | O, A, EM |
| Manager | `PATCH /events/:eventId/manager` | O, A |
| Billets | `GET/POST /events/:eventId/tickets`, `PATCH/DELETE /events/:eventId/tickets/:ticketId` | Lecture/écriture O, A, EM ; suppression O, A |

Transitions : `DRAFT→PUBLISHED→ONGOING→COMPLETED→ARCHIVED`; `CANCELLED` depuis DRAFT/PUBLISHED/ONGOING. Champs de planification figés dès ONGOING. Type figé hors DRAFT/PUBLISHED.

### 2.2 Participants

| Fonction | Endpoint | Rôles |
|---|---|---|
| Liste / détail | `GET /participants`, `GET /participants/:id` | O, A, EM (PII) |
| Création / mise à jour | `POST /participants`, `PATCH /participants/:id` | O, A, EM |
| Suppression | `DELETE /participants/:id` | O, A |
| Fusion | `POST /participants/merge` (`sourceParticipantId`, `targetParticipantId`, `confirm: true`) | O, A |
| Anonymisation | `POST /participants/:id/anonymize` | O, A |
| Effacement | `POST /participants/:id/erase` | O, A |
| Inscriptions | `GET /participants/:id/registrations` | O, A, EM |

Filtres : `q`, `eventId`, `country`, `region`, `city`, `from`, `to`, `sort`, curseur.

### 2.3 Inscriptions

| Fonction | Endpoint | Rôles |
|---|---|---|
| Liste / détail | `GET /registrations`, `GET /registrations/:id` | O, A, EM |
| Création | `POST /registrations` | O, A, EM |
| Mise à jour billet/statut | `PATCH /registrations/:id` | O, A, EM |
| Confirmation | `POST /registrations/:id/confirm` | O, A, EM |
| Annulation | `POST /registrations/:id/cancel` | O, A, EM |
| Suppression | `DELETE /registrations/:id` | O, A, sans transaction ni check-in |

Statuts : `PENDING`, `CONFIRMED`, `WAITLISTED`, `CANCELLED`. Filtres : `eventId`, `participantId`, `ticketId`, `status`, `source`, `from`, `to`, curseur. La transition exacte est contrôlée par le backend.

### 2.4 Transactions et remboursements

| Fonction | Endpoint | Rôles |
|---|---|---|
| Liste / détail | `GET /transactions`, `GET /transactions/:id` | O, A, EM |
| Mise à jour statut manuel | `PATCH /transactions/:id` (`PAID`, `FAILED`, `CANCELLED` depuis `PENDING`) | O, A, EM |
| Remboursement | `POST /transactions/:id/refunds` (`amount`, `reason?`) | O, A, EM |
| Liste / détail remboursements | `GET /refunds`, `GET /refunds/:id` | O, A, EM |

Création de transaction supportée par l'API mais non priorisée dans cette phase : elle exige une référence inscription ou réservation de stand, et aucune API de réservation de stand n'est exposée. Les transactions BOOTH existantes restent consultables.

### 2.5 Check-ins

| Fonction | Endpoint | Rôles |
|---|---|---|
| Liste / détail | `GET /check-ins`, `GET /check-ins/:id` | O, A, EM |
| Enregistrement | `POST /check-ins` (`eventId`, `participantId`, `registrationId`, `source`, `checkedInAt?`) | O, A, EM |

Un check-in invalide (hors fenêtre, inscription non confirmée/annulée, références absentes) est **enregistré** avec `status: INVALID` et un motif. Un doublon valide renvoie `409 CHK_DUPLICATE`.

### 2.6 Analytics

| Endpoint | Contenu |
|---|---|
| `GET /analytics/overview` | REG-001, REG-002, PAR-001, REV-003/004/005, EXH-004, CHK-002 |
| `GET /analytics/revenue` | REV-001 à REV-008 |
| `GET /analytics/audience` | PAR-001/002, AUD-001/002/003, CHK-002/003/005 |
| `GET /analytics/exhibitors` | EXH-001 à EXH-004 |
| `GET /analytics/events/:eventId` | KPI événement + bloc `event` |
| `GET /analytics/compare` | événements 2 à 5 (2 pour VIEWER) + KPI agrégés |
| `GET /analytics/advanced` | OWNER/ANALYST uniquement |

Paramètres : `from`, `to` (ensemble), `compare=previous`, `eventIds` CSV, `eventType`, `mode`, `eventStatuses`, `geoLevel`. Les pourcentages sont déjà sur 0–100. Les KPI ne sont jamais recalculés côté frontend.

### 2.7 Rapports et exports

| Fonction | Endpoint | Rôles |
|---|---|---|
| Catalogue | `GET /reports/catalog` | O, A, EM, AN |
| Liste / détail | `GET /exports`, `GET /exports/:id` | O, A, EM, AN |
| Création | `POST /exports` (`reportType`, `format`, `parameters`, `Idempotency-Key?`) | O, A, EM, AN |
| Téléchargement | `GET /exports/:id/download` → 302 URL signée 15 min | O, A, EM, AN |

Rapports : EVENT_PERFORMANCE, FINANCIAL, ATTENDANCE, EXHIBITORS, EVENT_COMPARISON (≥ 2 `eventIds`).
Formats : CSV, XLSX, PDF. Statuts : PENDING, PROCESSING, COMPLETED, FAILED, EXPIRED.
Erreurs spécifiques : 409 non prêt/échec, 410 expiré, 403 lien invalide, 503 file indisponible.

### 2.8 Imports

| Fonction | Endpoint | Rôles |
|---|---|---|
| Liste / détail | `GET /imports`, `GET /imports/:id` | O, A, EM |
| Aperçu | `POST /imports/preview` (multipart) | O, A, EM |
| Création | `POST /imports` (multipart) | O, A, EM |
| Rapport d'erreurs | `GET /imports/:id/errors` → 302 CSV signé | O, A, EM |

Types : PARTICIPANTS, REGISTRATIONS, CHECKINS, PAYMENTS. CSV uniquement (XLSX non disponible). `eventId` requis pour tout sauf PARTICIPANTS. Stratégies : SKIP, UPDATE, ERROR. Taille maximale fournie par `IMPORT_MAX_FILE_BYTES` (non exposée par l'API ; validation serveur).

UI : aperçu obligatoire avant confirmation, rendu des compteurs et erreurs strictement issus du backend (aucun parsage CSV local), historique paginé avec filtres URL, fiche avec polling et téléchargement du rapport d'erreurs via le client authentifié. Les colonnes attendues sont affichées à titre indicatif ; leur validation reste serveur.

### 2.9 Organisation, administration et audit

| Fonction | Endpoint | Rôles |
|---|---|---|
| Organisation courante | `GET /organizations/current` | Tous |
| Mise à jour | `PATCH /organizations/current` (`name`, `slug`, `timezone`, `currency`, `exportRetentionDays`) | O, A |
| Membres | `GET /organizations/current/members` | O, A |
| Membre | `PATCH/DELETE /organizations/current/members/:id` | O, A |
| Invitations | `GET/POST /organizations/current/invitations`, `DELETE /.../:id` | O, A |
| Clés API | `GET/POST /organizations/current/api-keys`, `POST /.../:id/{revoke,rotate}` | O, A |
| Audit | `GET /audit-logs`, `GET /audit-logs/:id` | O, A |

Garde-fous backend : dernier OWNER, ADMIN ne peut pas cibler un OWNER. Le frontend masque les actions non autorisées sans les considérer comme sécurisées.

## 3. Limitations backend démontrées

1. **Exposants / stands / réservations** : aucune route API CRUD n'est montée. Les tables existent, les KPI EXH-* et les transactions `BOOTH` sont exposés, mais aucune création/modification/réservation/libération n'est possible. La Phase 5.9 est donc limitée à la consultation analytique (Phase 5.10) et documentée comme non réalisable sans backend. Aucune interface factice n'est créée.
2. **Membres** : pas de pagination ni recherche serveur ; `GET /organizations/current/members` renvoie une collection. L'UI filtre côté client sur cette collection bornée.
3. **Invitations** : pas de renvoi explicite ; seule création et révocation existent.
4. **Audit** : pas d'endpoint d'export ; lecture seule.
5. **Imports** : pas de téléchargement de modèle CSV ni d'import XLSX.
6. **Rapports** : pas de progression en pourcentage ; statuts uniquement, polling.
7. **Création de transaction** : non exposée dans l'UI faute de sélecteur de réservation de stand et par priorité fonctionnelle ; aucune simulation.
8. **Événements** : pas de KPI par ligne ni total count ; la liste utilise la pagination curseur et n'affiche que les champs réels.

## 4. Dépendances et ordre d'implémentation

1. **Socle partagé** : types API, formatage, permissions, navigation, shell, composants UI, téléchargement/upload, toasts.
2. **5.5 Événements** : socle de référence (selecteur d'événement, billets) réutilisé par les autres modules.
3. **5.6 Participants & inscriptions**.
4. **5.7 Paiements & remboursements**.
5. **5.8 Check-ins**.
6. **5.9 Exposants** : non implémentable (limitation documentée), aucune route factice.
7. **5.10 Analytics** : overview existant conservé, pages events/revenue/audience/exhibitors/advanced + comparaison.
8. **5.11 Rapports & exports**.
9. **5.12 Imports**.
10. **5.13 Administration**.
11. **5.14 Finalisation** : lazy routes, gardes, tests, accessibilité, lint/typecheck/build/format.

## 5. Clés de cache et invalidation

Chaque clé inclut `organizationId`. Les mutations invalident la racine de la feature pour l'organisation active, et les références impactées (événement, participants, inscriptions, analytics) lorsque nécessaire. Le changement d'organisation vide déjà tout le cache via `sessionManager`.

## 6. Tests prévus

- Contrats API : chemins, méthodes, corps, paramètres, enveloppes, erreurs.
- Filtres URL, debounce, conversions de dates/fuseaux, validation des formulaires.
- Pages : chargement, erreur, vide, permissions, pagination, actions.
- Mutations : confirmation, invalidation, messages d'erreur métier.
- Gardes de routes et navigation par rôle.
- Analytics : N/A vs 0, aucune recalcul local, comparaison disponible uniquement via endpoints.
- Exports/imports : statuts asynchrones, téléchargement, erreurs 410/409.
- Administration : masquage OWNER/ADMIN, dernier OWNER, audit.
- Validation finale : tests web, lint, typecheck, build, format check, `git diff --check`.

## 7. Critères de sortie

- Toutes les fonctionnalités réalisables connectées aux endpoints réels.
- Aucune donnée fictive ni opération simulée.
- Aucun token en stockage persistant.
- Limitations backend documentées et visibles dans le rapport final.
- Validation réelle exécutée et rapport A–G produit.