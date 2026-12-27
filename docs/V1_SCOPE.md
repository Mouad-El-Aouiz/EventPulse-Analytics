# Périmètre V1 — EventPulse Analytics

Ce document définit le périmètre fonctionnel de la V1 et distingue les fonctionnalités livrées, les fonctionnalités reportées en V2 et les améliorations futures.

La V1 privilégie un socle métier cohérent, fonctionnel et démontrable. Une fonctionnalité partiellement implémentée ou dépendante d'un service externe non disponible ne doit pas être présentée comme une fonctionnalité V1 opérationnelle.

## 1. Fonctionnalités V1

### Authentification et sécurité
- Authentification des utilisateurs et gestion des sessions.
- Gestion des rôles et permissions (RBAC).
- Isolement des données par organisation.
- Contrôle d'accès aux ressources et protection des données.
- Gestion des organisations et de leurs utilisateurs dans les limites réellement implémentées.
- Gestion des membres et des invitations : création, consultation, renvoi, révocation et acceptation d’une invitation.

### Gestion événementielle
- Gestion des événements.
- Gestion des participants.
- Gestion des inscriptions.
- Gestion des billets.
- Gestion des transactions et remboursements.
- Gestion des check-ins.
- Gestion des exposants, stands et réservations de stands.
- Fusion contrôlée des participants avec protections contre les conflits financiers, les check-ins et les inscriptions.

### Importation et exportation
- Importation de fichiers CSV.
- Aperçu et validation des données importées.
- Traitement asynchrone des imports avec BullMQ.
- Gestion de l'idempotence lorsque prise en charge.
- Exports CSV, XLSX et PDF.
- Historique des opérations d'importation et d'exportation.

### Analytics et administration
- Tableaux de bord et indicateurs KPI existants.
- Rapports et analytics.
- Journal d'audit des opérations.
- Administration des organisations selon les permissions disponibles.

## 2. Fonctionnalités reportées en V2

| Fonctionnalité | État / décision | Périmètre prévu pour V2 |
|---|---|---|
| Gestion administrative des API Keys | Non exposée dans les routes V1 | Création, consultation, rotation et révocation des clés administratives |
| Authentification machine `X-API-Key` | Non active | Authentification des clients et systèmes externes |
| Machine Ingestion API | Aucun endpoint actif | Réception de données depuis des systèmes externes |
| Workers dédiés à l'ingestion machine | Absents | Traitement asynchrone des données ingérées |
| Livraison des emails de réinitialisation du mot de passe | Désactivée en V1 ; `sendPasswordReset()` renvoie une erreur de livraison indisponible | Livraison du lien de réinitialisation et gestion complète du parcours email |
| Détection automatique des participants dupliqués | Absente | Détection et proposition de rapprochement automatique |
| Socket.IO et mises à jour temps réel | Non implémentés | Notifications et mises à jour en temps réel |
| Imports Excel/XLSX | Absents | Importation de fichiers Excel |
| Template CSV téléchargeable | Absent | Téléchargement de modèles adaptés aux imports |

La livraison des invitations est une capacité V1 distincte : elle utilise Resend lorsque `RESEND_API_KEY`, `MAIL_FROM` et `WEB_APP_URL` sont tous configurés. La livraison des emails de réinitialisation du mot de passe reste désactivée, même avec cette configuration. Les éléments reportés en V2 ne doivent pas être considérés comme des fonctionnalités V1 actives. Les composants techniques encore utilisés par la V1 ne doivent toutefois pas être supprimés sans analyse de leurs dépendances.

## 3. Améliorations futures — hors périmètre fonctionnel V1

| Élément | État actuel | Orientation |
|---|---|---|
| OpenAPI / Swagger exécutable | Absent | Définir un contrat API exécutable |
| CI/CD automatisé | Absent | Automatiser les contrôles et déploiements |
| Images Docker applicatives et déploiement géré | Absents | Améliorer l'industrialisation du déploiement |
| Suite Playwright E2E complète | Absente | Étendre les tests de bout en bout |
| Couverture automatisée complète des règles métier | Absente | Étendre progressivement les tests des règles métier |
| Couverture automatisée complète des KPI | Absente | Étendre les tests des calculs analytiques |
| Audit visuel et axe complet | Absent | Renforcer les contrôles d'accessibilité |
| Sentry | Absent | Ajouter une plateforme de suivi des erreurs |
| Base de test pleinement éphémère | Absente | Isoler et automatiser les environnements de test |
| Politique de rétention des fichiers sources d'import | Non définie complètement | Définir et valider une politique de conservation |

Le report de ces améliorations ne justifie pas la suppression des tests existants, des logs structurés ou des mécanismes de sécurité déjà utilisés.

## 4. Démonstration recruteur — conservée dans le dépôt

La préparation de la démonstration recruteur reste maintenue dans le dépôt V1. Elle constitue un dispositif de démonstration et non une fonctionnalité métier supplémentaire.

Les éléments concernés comprennent notamment :
- Les scripts de création et de préparation du compte de démonstration.
- Les scripts de génération de données synthétiques.
- Les données de démonstration nécessaires aux principaux parcours métier.
- La documentation de préparation et d'utilisation de la démonstration.

La présence de ces scripts dans le dépôt ne signifie pas que toutes les opérations de maintenance sont automatisées.

Les éléments suivants restent des objectifs opérationnels à vérifier ou à compléter :
- Isolation de l'environnement de démonstration.
- Réinitialisation reproductible des données.
- Vérification périodique des parcours métier.
- Protection de l'environnement contre les abus.

Les identifiants de démonstration et les secrets ne doivent jamais être publiés dans le dépôt ou dans la documentation publique.

## 5. Principes de maintenance du périmètre

1. Une fonctionnalité V1 doit être réellement utilisable et cohérente de bout en bout.
2. Une fonctionnalité reportée en V2 ne doit pas rester présentée comme active dans l'interface ou la documentation V1.
3. Un composant partagé ne doit pas être supprimé uniquement parce qu'une fonctionnalité V2 en dépend également.
4. Les migrations, données historiques, enums et contraintes de base de données doivent être analysés avant toute suppression.
5. Les tests existants qui protègent les fonctionnalités V1 doivent être conservés.
6. Toute suppression de code doit être justifiée par l'absence d'utilisation, de dépendance et de responsabilité dans le périmètre retenu.
7. La documentation technique doit rester cohérente avec le comportement réellement implémenté.

En cas de contradiction entre un document historique et ce document, le présent périmètre fait référence pour la classification V1, V2 et améliorations futures.

