# Guide de démonstration — EventPulse Analytics

## Accès à l'application

**Application :** https://eventpulseweb-production.up.railway.app

Connectez-vous avec le compte de démonstration **OWNER**. Les identifiants sont communiqués séparément et ne sont pas stockés dans ce dépôt.

Le compte OWNER permet de découvrir les principales fonctionnalités de l'application avec les permissions les plus étendues.

## Parcours conseillé

1. **Tableau de bord** — consulter les indicateurs et les statistiques de l'organisation.
2. **Événements** — consulter les événements et explorer leur gestion.
3. **Participants** — consulter et gérer les fiches des participants.
4. **Inscriptions** — parcourir les inscriptions et les informations associées.
5. **Billetterie et paiements** — consulter les transactions et les remboursements.
6. **Check-in** — explorer le suivi des présences.
7. **Exposants et stands** — consulter les exposants, les stands et les réservations.
8. **Imports et exports** — découvrir les opérations d'import CSV et les exports disponibles.
9. **Analytics** — consulter les indicateurs et les analyses.
10. **Administration** — explorer les fonctionnalités de gestion des membres, des invitations et d'audit accessibles au rôle OWNER.

Depuis la gestion des membres, le compte OWNER peut créer une invitation, consulter son état, la renvoyer lorsqu'elle a échoué ou la révoquer tant qu'elle est en attente. Le destinataire peut accepter l'invitation depuis le lien reçu par email.

Les données présentes dans l'environnement de démonstration sont synthétiques. Vous pouvez explorer les fonctionnalités et effectuer des opérations sans utiliser de données réelles.

## Limites de la démonstration

- L'application est hébergée sur une infrastructure de démonstration Railway.
- Les fichiers générés sont stockés temporairement dans l'environnement du service API.
- Les emails d'invitation sont envoyés via Resend lorsque le fournisseur est configuré. Sur la configuration de démonstration utilisant `onboarding@resend.dev`, Resend limite les destinataires autorisés à l'adresse associée au compte Resend ; l'envoi à des destinataires quelconques nécessite un domaine vérifié.
- Les emails de réinitialisation du mot de passe ne sont pas activés en V1.
- Les données ne sont pas réinitialisées automatiquement à intervalles réguliers.
- Cet environnement présente le projet dans un cadre de portfolio ; il ne constitue pas une installation de production.

## Documentation complémentaire

Pour les détails techniques du déploiement, consultez [Déploiement Railway — Démonstration](deployment/RAILWAY_FREE_DEMO.md).

Pour connaître le périmètre fonctionnel de la V1, consultez [Périmètre V1](V1_SCOPE.md).
