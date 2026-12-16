# Phase 5 — Progression

## État courant

- Audit global : terminé.
- Plan : validé et enregistré dans `IMPLEMENTATION_PLAN.md`.
- Lots terminés : socle partagé, 5.5 événements, 5.6 participants & inscriptions, 5.7 paiements & remboursements, 5.8 check-ins, 5.9 exposants & stands (limitation backend documentée), 5.10 analytics, 5.11 rapports & exports, 5.12 imports & ingestion, 5.13 administration.
- Lot 5.14 — finalisation et qualité : terminé.
- Phase 5 frontend : implémentation terminée et validations finales réussies.
- Aucun commit, push ou merge effectué dans le cadre de cette phase.

## Journal des lots

### Lot 0 — Audit

- Documents lus : PRD, KPI_DEFINITIONS, USER_STORIES, BUSINESS_RULES, DESIGN_SYSTEM, INFORMATION_ARCHITECTURE, SCREEN_SPECIFICATIONS, FRONTEND_ARCHITECTURE, API_DESIGN, TESTING_STRATEGY.
- Backend audité : auth, organisations, événements/billets, participants, inscriptions, transactions, remboursements, check-ins, analytics, exports, imports, audit.
- Limitation majeure : aucun endpoint CRUD exposants/stands/réservations.
- Tests exécutés : aucun (audit seul).

### Lot 1 — Socle partagé

- Shell applicatif (sidebar filtrée par capacité, header, changement d'organisation), `PageHeader`, pages 403/404.
- Composants UI : boutons, champs, select, cartes, tableaux, dialogues/confirmation, badges, états (chargement, erreur, vide), pagination curseur, toasts.
- Permissions frontend alignées sur le backend (`config/permissions.ts`), garde `RequireCapability`, labels français, formatage dates/fuseaux/montants.
- Routes lazy avec `Suspense` dans le shell.

### Lot 2 — 5.5 Événements

- Liste : recherche (≥ 2 caractères), filtres statut/type/période, tri, pagination curseur, URL synchronisée, assainissement des valeurs inconnues et dates impossibles.
- Création/édition : validation locale, conversion fuseau → ISO, erreurs de champs API, verrouillage des champs de planification selon le statut.
- Détail : informations, transitions de cycle de vie autorisées uniquement, suppression réservée aux admins et aux statuts autorisés, affectation du responsable (admins), billets (lecture/écriture O/A/EM, suppression O/A).
- Contrats et utilitaires testés.

### Lot 3 — 5.6 Participants & inscriptions

- Participants : liste (recherche ≥ 2, pays/region/ville, période, tri, curseur), fiche, création/édition, fusion, anonymisation, effacement, suppression, historique d'inscriptions (eventId requis pour EM).
- Inscriptions : liste (statut, source, période, tri, eventId/participantId), création manuelle (participant recherché côté serveur, tarif de l'événement), détail, confirmation, liste d'attente, annulation, changement de tarif, suppression admin.
- Transitions de statut limitées à la matrice backend ; messages métier et erreurs affichés ; opérations sensibles confirmées.
- Routes protégées par capacités (`participants.*`, `registrations.*`).
- Tests ajoutés : contrats API participants/inscriptions, filtres URL, validation participant, matrice de transitions.

### Validation exécutée après le lot 3

- `npm run typecheck` : succès.
- `npm test -- --run` : 26 fichiers, 169 tests réussis.
- `npm run lint` : 0 erreur, 1 avertissement préexistant (`button.tsx`, react-refresh).
- `npm run build` : succès (avertissement de taille de chunk préexistant).

### Lot 4 — 5.7 Paiements & remboursements

- Transactions : liste filtrée par type/statut/période, tri, curseur, eventId, détail, transitions manuelles limitées aux transactions en attente (payée/échouée/annulée) confirmées par le backend.
- Remboursements : liste filtrée, détail en lecture seule, création depuis une transaction payée ou partiellement remboursée, avertissement d'irréversibilité, montant saisi sans recalcul local du restant remboursable.
- Aucune création de transaction : le backend exige une inscription ou une réservation de stand ; les stands n'ont pas de CRUD exposé.
- Onglets transactions/remboursements, paramètres URL isolés (`tx*`, `rf*`), portée événement pour les responsables événement.
- Tests ajoutés : contrats API transactions/remboursements, filtres URL, validation de remboursement, transitions manuelles.

### Lot 5 — 5.8 Check-ins

- Liste opérationnelle : filtres statut/motif/source/période, tri, curseur, événement, participant, table détaillée (participant, événement, inscription, motif, source, horodatage).
- Création manuelle : événement, participant recherché côté serveur, inscription de ce participant pour cet événement, heure optionnelle interprétée dans le fuseau de l'événement, source `MANUAL`.
- Fenêtre de check-in affichée à titre informatif ; le backend reste seul juge de l'éligibilité (fenêtre, statut d'inscription, unicité).
- Détail : statut valide/refusé, motif et explication, liens participant/événement/inscription, fenêtre de l'événement, immuabilité documentée.
- Les refus d'éligibilité sont enregistrés comme check-ins invalides ; un doublon de check-in valide est rejeté par le backend avec erreur affichée.
- Lien depuis le détail d'une inscription vers les check-ins filtrés (événement + participant).
- Tests ajoutés : contrats API check-ins, filtres URL, projection de fenêtre de check-in.

### Validation exécutée après le lot 5

- `npm run typecheck` : succès.
- `npm test -- --run` : 34 fichiers, 202 tests réussis.
- `npm run lint` : 0 erreur, 1 avertissement préexistant (`button.tsx`, react-refresh).
- `npm run build` : succès (avertissement de taille de chunk préexistant).

### Lot 6 — 5.9 Exposants & stands

- Backend vérifié : aucune route CRUD exposants/stands/réservations n'est montée (modules `apps/api/src/modules` sans `exhibitors` ni `booths`).
- Conséquence : listes, fiches, création/modification, affectation, occupation et statuts ne peuvent pas être implémentés.
- Décision : aucune interface ni endpoint factice. L'écosystème exposants reste consultable uniquement via les KPI agrégés exposés par Analytics (lot 5.10) lorsque le backend les fournit.
- Documenté dans `IMPLEMENTATION_PLAN.md` (section limitations) et ici.

### Lot 7 — 5.10 Analytics

- Écrans : événement, revenus, audience, exposants, avancées ; routes protégées par `analytics.view` et `analytics.advanced` (OWNER/ANALYST).
- Filtres : événement, type, mode, niveau géographique (audience), période et comparaison (`compare=previous`) synchronisés dans l'URL ; valeurs inconnues assainies.
- KPI : uniquement les résultats agrégés renvoyés par l'API ; aucune formule ni recalcul côté frontend. N/A et zéro restent distincts, motifs N/A affichés.
- Répartitions : cartes Recharts avec tableau accessible ; pourcentages et comptages affichés tels que fournis, colonne `N/A` si pourcentage absent.
- Avancé : sélection de codes KPI issue du catalogue backend `/analytics/kpis`, sélection URL (`kpis`), avertissement sur codes inconnus, dernier code non désélectionnable.
- Réutilisation des composants overview (KpiGrid, KpiCard, filtres de période, états, formatage) pour éviter toute duplication de calcul ou de format.
- Limitation exposants documentée (pas de CRUD backend) ; seuls les KPI exposants fournis par l'API sont affichés.
- Tests ajoutés : contrats API analytics (chemins, filtres, tableau KPI avancé, dépliage catalogue), filtres de portée/URL, rendu des répartitions avec valeurs API et état N/A.

### Validation exécutée après le lot 7

- `npm run typecheck` : succès.
- `npm test -- --run` : 37 fichiers, 214 tests réussis.
- `npm run lint` : 0 erreur, 1 avertissement préexistant (`button.tsx`, react-refresh).
- `npm run build` : succès (avertissement de taille de chunk préexistant).

### Lot 8 — 5.11 Rapports & exports

- Catalogue : chargement de `/reports/catalog` et affichage des rapports, descriptions et formats réellement supportés.
- Génération : type de rapport, format, événements (multi-sélection, maximum 50), type d’événement, statuts, mode analytique et période optionnelle ; validation locale alignée sur le schéma backend (période complète, comparaison inter-événements ≥ 2 événements).
- Déclenchement : POST `/exports` avec clé `Idempotency-Key` générée par soumission ; réponse 200/202 traitée de la même façon.
- Suivi asynchrone : historique paginé avec filtres rapport/statut synchronisés dans l’URL, polling automatique des exports `PENDING`/`PROCESSING`, détail avec polling et actualisation manuelle.
- Téléchargement : `GET /exports/:id/download` via le client API authentifié (redirect signé suivi, réponse blob), nom de fichier fourni par le backend, URL objet révoquée après usage ; erreurs `EXP_NOT_READY`, `EXP_EXPIRED`, `EXP_FAILED`, `EXP_LINK_INVALID`, `EXP_FILE_MISSING`, `EXP_SCOPE_INVALID`, `EXP_QUEUE_UNAVAILABLE`, `EXP_NOT_FOUND` traduites.
- Détail : statut, dates, taille, pseudonymisation, périmètre demandé (événements nommés, période, filtres), expiration et immuabilité.
- Rôles : accès réservé à `reports.view` ; le backend limite l’historique aux demandes propres des rôles EVENT_MANAGER/ANALYST et pseudonymise leurs exports.
- Tests ajoutés : contrat API (catalogue, liste, création avec idempotence, détail, téléchargement), filtres URL, validation de payload, comportement du formulaire (comparaison, période incomplète, payload complet).

### Validation exécutée après le lot 8

- `npm run typecheck` : succès.
- `npm test -- --run` : 41 fichiers, 231 tests réussis.
- `npm run lint` : 0 erreur, 1 avertissement préexistant (`button.tsx`, react-refresh).
- `npm run build` : succès (avertissement de taille de chunk préexistant).

### Lot 9 — 5.12 Imports & ingestion

- Route `/ingestion` (`imports.view`) et fiche `/ingestion/:importId` ; formulaire d’envoi affiché uniquement avec `imports.write`.
- Envoi : multipart `file`, `type`, `eventId` optionnel, `duplicateStrategy` ; validation locale limitée au format `.csv`, fichier non vide et événement requis (types inscriptions/check-ins/paiements et rôle EVENT_MANAGER). La taille, l’UTF-8, les colonnes et les lignes restent validés par le serveur.
- Aperçu réel via `POST /imports/preview` : compteurs, délimiteur, erreurs d’en-tête, erreurs de lignes (limite backend), exemples de lignes valides et avertissement de détection de doublons limitée. Aucun parsage CSV ni recalcul côté navigateur.
- Création via `POST /imports` après confirmation ; import asynchrone, redirection vers la fiche, polling `PENDING`/`PROCESSING`.
- Historique paginé (`GET /imports`) avec filtres type/statut/événement synchronisés dans l’URL. Pour un EVENT_MANAGER, un événement est obligatoire et l’historique reste désactivé tant qu’il n’est pas sélectionné.
- Fiche : statut, compteurs serveur, métadonnées d’analyse, code/message d’échec, stratégie de doublons, événement nommé et rapport d’erreurs.
- Rapport d’erreurs : `GET /imports/:id/errors` via le client API authentifié (redirection signée suivie, blob), nom de fichier backend, URL objet révoquée. Erreurs `IMP_*` et erreurs de traitement `IMPORT_*` traduites.
- Limites respectées : aucun modèle CSV à télécharger, aucun XLSX, aucune progression en pourcentage inventée.
- Tests ajoutés : contrats API multipart/liste/détail/téléchargement, filtres URL, validation de sélection, formulaire (aperçu, événement requis, confirmation) et panneau d’aperçu (valeurs API, en-tête invalide).

### Validation exécutée après le lot 9

- `npm run typecheck` : succès.
- `npm test -- --run` : 46 fichiers, 250 tests réussis.
- `npm run lint` : 0 erreur, 1 avertissement préexistant (`button.tsx`, react-refresh).
- `npm run build` : succès (avertissement de taille de chunk préexistant, chunk principal 848,87 kB).

### Lot 10 — 5.13 Administration

- Routes `/admin/members` (`admin.members`), `/admin/settings` (`admin.settings`), `/admin/api-keys` (`admin.apiKeys`), `/admin/audit` et `/admin/audit/:auditLogId` (`admin.audit`), toutes réservées OWNER/ADMIN par `RequireCapability`.
- Membres : liste chargée par `GET /organizations/current/members`, recherche locale (pas de pagination serveur), édition du rôle/statut et retrait (désactivation) confirmés. Garde-fous reproduits côté UI sans remplacer le serveur : ADMIN ne peut pas cibler un OWNER, plafond de rôle, dernier OWNER actif protégé, avertissement de révocation des sessions et d’auto-modification.
- Invitations : création (email + rôle) et révocation des invitations PENDING. Un ADMIN ne peut pas inviter un OWNER ; absence de renvoi explicitée dans l’interface.
- Paramètres : nom, fuseau IANA, rétention 1–365 jours et devise EUR en lecture seule. Le slug n’est modifiable que par un OWNER ; un ADMIN le voit en lecture seule et ne le transmet jamais. Seuls les champs modifiés sont envoyés ; le nom/slug sont resynchronisés dans l’en-tête de session.
- Clés d’API : liste, création avec portée `ingestion:write` et expiration future optionnelle, révocation et rotation. Le secret n’est affiché qu’une fois, en état local, avec copie et avertissement ; jamais persisté.
- Audit : filtres URL (catégorie, résultat, type d’action/ressource, ressource, acteur, période), conversion des jours UTC vers les bornes backend `gte`/`lt`, pagination curseur, fiche avec métadonnées affichées telles que reçues (`[REDACTED]` non modifié).
- Permissions : aucun écran ni lien administratif rendu sans capacité ; les erreurs 403/404 backend restent affichées sans contournement.
- Limites documentées : membres non paginés côté serveur, pas de renvoi d’invitation, audit en lecture seule sans export.
- Tests ajoutés : contrats API organisations/audit, filtres d’audit (UTC, validation, URL), permissions et dernier OWNER, validation des paramètres/invitations/clés, formulaires paramètres et membre, dialogue de secret (copie sans stockage), garde d’accès administrateur.

### Validation exécutée après le lot 10

- `npm run typecheck` : succès.
- `npm test -- --run` : 55 fichiers, 291 tests réussis.
- `npm run lint` : 0 erreur, 1 avertissement préexistant (`button.tsx`, react-refresh).
- `npm run build` : succès (avertissement de taille de chunk préexistant, chunk principal 851,60 kB).
- `npm run format:check` : échec préexistant sur 175 fichiers du dépôt (fins de ligne/format historique), non introduit par ce lot ; les fichiers créés ou modifiés en 5.13 passent Prettier.

### Lot 11 — 5.14 Finalisation et qualité

#### Vérifications finales

- Revue de la structure frontend et des fonctionnalités implémentées.
- Vérification des routes, permissions, états de chargement, erreurs et états vides.
- Vérification de la cohérence entre les contrats API utilisés par le frontend et les endpoints backend disponibles.
- Vérification des limitations backend : aucune fonctionnalité fictive ajoutée pour compenser les endpoints absents.
- Lazy loading des routes et séparation des bundles frontend.
- Aucun changement fonctionnel supplémentaire requis après les validations finales.

#### Résultats des validations finales

| Vérification | Résultat |
|---|---|
| Tests API | 644 tests réussis — 69 fichiers |
| Tests frontend | 297 tests réussis — 57 fichiers |
| TypeScript — API et frontend | Succès |
| ESLint — API et frontend | 0 erreur, 1 avertissement |
| Prettier — format:check | Succès |
| Build — API et frontend | Succès |
| git diff --check | Succès |

#### Observations qualité

- Un avertissement ESLint `react-refresh/only-export-components` subsiste dans `apps/web/src/components/ui/button.tsx`.
- Aucun échec de test ou erreur TypeScript n'a été constaté lors des validations finales.
- Le build frontend utilise le lazy loading et la séparation des bundles. Le chunk principal est d'environ 401 kB (125 kB gzip) et le chunk Recharts d'environ 414 kB (118 kB gzip).
- Une vérification HTTP de base de l'application Vite a retourné un statut 200.
- Aucun parcours E2E Playwright complet ni audit visuel manuel exhaustif n'a été exécuté. Ces vérifications restent hors du périmètre des validations réalisées.

#### Limitations backend conservées

Les limitations suivantes sont connues et documentées :

1. Le CRUD exposants, stands et réservations est implémenté mais reste à couvrir par une phase de tests dédiée.
2. Membres sans pagination ni recherche serveur.
3. Invitations sans fonctionnalité explicite de renvoi.
4. Audit en lecture seule, sans export.
5. Imports CSV uniquement, sans modèle téléchargeable ni prise en charge XLSX.
6. Rapports asynchrones sans progression en pourcentage.
7. Création de transactions non disponible indépendamment d'une inscription ou réservation.
8. Liste des événements sans total count ni KPI par ligne.

Aucune interface factice ni donnée simulée n'a été ajoutée pour contourner ces limitations.

#### Conclusion

La Phase 5 frontend est considérée comme terminée.

Les fonctionnalités prévues et compatibles avec les capacités réelles du backend ont été implémentées. Les tests API et frontend, le contrôle TypeScript, ESLint, Prettier et les builds ont été validés.

Les limitations restantes sont documentées et ne constituent pas des blocages pour clôturer cette phase.

**Statut final : TERMINÉ — prêt pour revue Git et intégration dans `develop`.**&