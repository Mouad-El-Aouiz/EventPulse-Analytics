import type { EventStatus, EventType, PrismaClient } from '@prisma/client';
import type {
  AnalyticsMode,
  AnalyticsPrincipal,
  AnalyticsRequest,
  ResolvedScope,
  ScopeEvent,
} from './analytics.types.js';
import {
  analyticsEventForbiddenError,
  analyticsEventNotFoundError,
  analyticsScopeInvalidError,
} from './analytics.errors.js';
import { allowedEventStatuses } from './event-inclusion-policy.js';

interface ScopeResolverOptions {
  mode?: AnalyticsMode;
  eventType?: EventType;
  eventStatuses?: readonly EventStatus[];
  eventIds?: readonly string[];
}

export class ScopeResolver {
  constructor(private readonly client: PrismaClient) {}

  async resolve(
    principal: AnalyticsPrincipal,
    options: ScopeResolverOptions,
  ): Promise<ResolvedScope> {
    const [organization, events] = await Promise.all([
      this.client.organization.findUnique({
        where: { id: principal.organizationId },
        select: { timezone: true },
      }),
      this.client.event.findMany({
        where: { organizationId: principal.organizationId, deletedAt: null },
        select: {
          id: true,
          name: true,
          status: true,
          startAt: true,
          timezone: true,
          type: true,
          managerMembershipId: true,
        },
      }),
    ]);

    if (organization === null) {
      throw analyticsEventForbiddenError();
    }

    const mode = options.mode ?? 'current';
    const allowedStatuses = new Set(
      allowedEventStatuses(principal.role, mode, options.eventStatuses),
    );
    const eventsById = new Map(events.map((event) => [event.id, event]));
    const requestedIds = options.eventIds === undefined ? null : [...new Set(options.eventIds)];

    if (requestedIds !== null) {
      for (const eventId of requestedIds) {
        const event = eventsById.get(eventId);

        if (event === undefined) {
          throw analyticsEventNotFoundError();
        }

        this.assertEventAccess(principal, event, allowedStatuses);
      }
    }

    const candidates = (
      requestedIds === null ? events : requestedIds.map((id) => eventsById.get(id))
    )
      .filter((event): event is ScopeEvent => event !== undefined)
      .filter((event) => this.isCandidate(principal, event, allowedStatuses))
      .filter((event) => options.eventType === undefined || event.type === options.eventType);

    if (requestedIds !== null && options.eventType !== undefined) {
      for (const eventId of requestedIds) {
        const event = eventsById.get(eventId);

        if (event !== undefined && event.type !== options.eventType) {
          throw analyticsScopeInvalidError(
            'Requested events must match the "eventType" filter when both are provided.',
          );
        }
      }
    }

    const timezone =
      candidates.length === 1
        ? (candidates[0]?.timezone ?? organization.timezone)
        : organization.timezone;

    return {
      principal,
      mode,
      events: candidates,
      eventIds: candidates.map((event) => event.id),
      eventType: options.eventType ?? null,
      timezone,
    };
  }

  private assertEventAccess(
    principal: AnalyticsPrincipal,
    event: ScopeEvent,
    allowedStatuses: ReadonlySet<EventStatus>,
  ): void {
    if (
      principal.role === 'EVENT_MANAGER' &&
      event.managerMembershipId !== principal.membershipId
    ) {
      throw analyticsEventForbiddenError();
    }

    if (!this.isStatusAllowed(event.status, allowedStatuses)) {
      throw analyticsEventForbiddenError();
    }
  }

  private isCandidate(
    principal: AnalyticsPrincipal,
    event: ScopeEvent,
    allowedStatuses: ReadonlySet<EventStatus>,
  ): boolean {
    if (
      principal.role === 'EVENT_MANAGER' &&
      event.managerMembershipId !== principal.membershipId
    ) {
      return false;
    }

    return this.isStatusAllowed(event.status, allowedStatuses);
  }

  private isStatusAllowed(status: EventStatus, allowedStatuses: ReadonlySet<EventStatus>): boolean {
    return allowedStatuses.has(status);
  }
}

export function scopeOptionsFromRequest(request: AnalyticsRequest): ScopeResolverOptions {
  return {
    mode: request.mode,
    eventType: request.eventType,
    eventStatuses: request.eventStatuses,
    eventIds: request.eventIds,
  };
}
