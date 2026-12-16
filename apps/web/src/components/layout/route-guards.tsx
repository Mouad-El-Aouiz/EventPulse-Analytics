import type { ReactNode } from 'react';
import { type Capability } from '@/config/permissions';
import { usePermissions } from '@/hooks/use-permissions';
import { ForbiddenPage } from './status-pages';

const CAPABILITY_LABELS: Record<Capability, string> = {
  'events.view': 'aux événements',
  'events.manage': 'à la gestion des événements',
  'events.delete': 'à la suppression des événements',
  'events.assignManager': 'à l’affectation d’un responsable',
  'participants.view': 'aux participants',
  'participants.write': 'à la gestion des participants',
  'participants.admin': 'aux opérations sensibles sur les participants',
  'registrations.view': 'aux inscriptions',
  'registrations.write': 'à la gestion des inscriptions',
  'registrations.delete': 'à la suppression des inscriptions',
  'payments.view': 'aux paiements',
  'payments.write': 'à la gestion des paiements et remboursements',
  'checkins.view': 'aux check-ins',
  'checkins.write': 'à la création de check-ins',
  'imports.view': 'aux imports',
  'imports.write': 'à la réalisation d’imports',
  'exhibitors.view': 'aux exposants et stands',
  'exhibitors.manage': 'à la gestion des exposants et stands',
  'analytics.view': 'aux analytics',
  'analytics.advanced': 'aux analytics avancées',
  'reports.view': 'aux rapports et exports',
  'admin.members': 'à la gestion des membres',
  'admin.settings': 'aux paramètres de l’organisation',
  'admin.audit': 'au journal d’audit',
  'admin.apiKeys': 'aux clés d’API',
};

export function RequireCapability({
  capability,
  children,
}: {
  capability: Capability;
  children: ReactNode;
}) {
  const { can } = usePermissions();

  if (!can(capability)) {
    return <ForbiddenPage capabilityLabel={CAPABILITY_LABELS[capability]} />;
  }

  return children;
}
