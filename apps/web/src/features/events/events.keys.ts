import type { EventListQuery } from './events.types';

const ROOT = 'events';

export const eventKeys = {
  root: (organizationId: string) => [ROOT, organizationId] as const,
  lists: (organizationId: string) => [...eventKeys.root(organizationId), 'list'] as const,
  list: (organizationId: string, query: EventListQuery) =>
    [...eventKeys.lists(organizationId), query] as const,
  options: (organizationId: string) => [...eventKeys.root(organizationId), 'options'] as const,
  details: (organizationId: string) => [...eventKeys.root(organizationId), 'detail'] as const,
  detail: (organizationId: string, eventId: string) =>
    [...eventKeys.details(organizationId), eventId] as const,
  tickets: (organizationId: string, eventId: string) =>
    [...eventKeys.root(organizationId), 'tickets', eventId] as const,
};
