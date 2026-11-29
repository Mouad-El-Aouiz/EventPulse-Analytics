import type { EventStatus, Role } from '@prisma/client';
import { forbiddenError } from '../../shared/http/authorization.js';
import type { AnalyticsMode } from './analytics.types.js';

const CURRENT_STATUSES: readonly EventStatus[] = ['PUBLISHED', 'ONGOING', 'COMPLETED'];
const HISTORICAL_STATUSES: readonly EventStatus[] = [...CURRENT_STATUSES, 'ARCHIVED'];
const READER_STATUSES: ReadonlySet<EventStatus> = new Set([
  'PUBLISHED',
  'ONGOING',
  'COMPLETED',
  'ARCHIVED',
]);
const ALL_STATUSES: readonly EventStatus[] = [
  'DRAFT',
  'PUBLISHED',
  'ONGOING',
  'COMPLETED',
  'ARCHIVED',
  'CANCELLED',
];

// ANALYTICS_ARCHITECTURE.md §6 and KPI_DEFINITIONS.md §0.2: CURRENT excludes
// ARCHIVED, HISTORICAL adds it, DEDICATED exposes explicitly requested statuses.
// Readers, including EVENT_MANAGER, may never reach DRAFT or CANCELLED.
export function allowedEventStatuses(
  role: Role,
  mode: AnalyticsMode,
  dedicatedStatuses: readonly EventStatus[] | undefined,
): readonly EventStatus[] {
  if (role === 'ANALYST' || role === 'VIEWER' || role === 'EVENT_MANAGER') {
    if (mode === 'dedicated') {
      const requested = dedicatedStatuses ?? HISTORICAL_STATUSES;

      if (requested.some((status) => !READER_STATUSES.has(status))) {
        throw forbiddenError();
      }

      return requested;
    }

    return mode === 'historical' ? HISTORICAL_STATUSES : CURRENT_STATUSES;
  }

  if (mode === 'dedicated') {
    return dedicatedStatuses ?? ALL_STATUSES;
  }

  return mode === 'historical' ? HISTORICAL_STATUSES : CURRENT_STATUSES;
}
