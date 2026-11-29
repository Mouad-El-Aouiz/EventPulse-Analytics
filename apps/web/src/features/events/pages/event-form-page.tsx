import { useMemo, useState, type FormEvent } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Save } from 'lucide-react';
import { PageHeader } from '@/components/layout/page-header';
import { FormErrorSummary, FormField } from '@/components/forms/form-field';
import { ErrorState, PanelSkeleton } from '@/components/feedback/states';
import { Button } from '@/components/ui/button';
import { Input, Textarea } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { LinkButton } from '@/components/ui/link-button';
import { getApiErrorMessage, getFieldErrors } from '@/lib/api/messages';
import { toDateInputValue, toDateTimeLocalValue } from '@/lib/format/dates';
import { EVENT_STATUS_LABELS, EVENT_TYPE_LABELS } from '@/lib/labels';
import { notifySuccess } from '@/stores/notification.store';
import { useSessionStore } from '@/stores/session.store';
import { usePermissions } from '@/hooks/use-permissions';
import type { EventType } from '@/types/domain';
import type { EventView } from '../events.types';
import { useCreateEventMutation, useEventQuery, useUpdateEventMutation } from '../hooks/use-events';
import {
  buildEventCreatePayload,
  buildEventUpdatePayload,
  mapEventFieldErrors,
  statusFreezesScheduling,
  statusFreezesType,
  validateEventForm,
  type EventFormErrors,
  type EventFormValues,
} from '../utils/events-validation';

const TIMEZONE_OPTIONS = [
  'Europe/Paris',
  'Europe/London',
  'Europe/Brussels',
  'Europe/Zurich',
  'America/New_York',
  'America/Los_Angeles',
  'Africa/Casablanca',
  'Asia/Dubai',
  'UTC',
];

function defaultTimeZone(): string {
  const resolved = Intl.DateTimeFormat().resolvedOptions().timeZone;

  return resolved.length > 0 ? resolved : 'Europe/Paris';
}

function defaultLocalValues(): { startLocal: string; endLocal: string } {
  const start = new Date();
  start.setDate(start.getDate() + 1);
  start.setHours(9, 0, 0, 0);
  const end = new Date(start);
  end.setHours(18, 0, 0, 0);

  return {
    startLocal: `${toDateInputValue(start.toISOString())}T09:00`,
    endLocal: `${toDateInputValue(end.toISOString())}T18:00`,
  };
}

function emptyFormValues(): EventFormValues {
  const local = defaultLocalValues();

  return {
    name: '',
    type: 'CONFERENCE',
    timezone: defaultTimeZone(),
    startLocal: local.startLocal,
    endLocal: local.endLocal,
    location: '',
    description: '',
    checkInOpensOffsetMinutes: '-120',
    checkInClosesOffsetMinutes: '120',
  };
}

function eventToFormValues(event: EventView): EventFormValues {
  return {
    name: event.name,
    type: event.type,
    timezone: event.timezone,
    startLocal: toDateTimeLocalValue(event.startAt, event.timezone),
    endLocal: toDateTimeLocalValue(event.endAt, event.timezone),
    location: event.location ?? '',
    description: event.description ?? '',
    checkInOpensOffsetMinutes: String(event.checkInOpensOffsetMinutes),
    checkInClosesOffsetMinutes: String(event.checkInClosesOffsetMinutes),
  };
}

export function EventFormPage() {
  const { eventId } = useParams<{ eventId: string }>();
  const organizationId = useSessionStore((state) => state.activeOrganization?.id ?? '');
  const isEdit = eventId !== undefined;

  const eventQuery = useEventQuery(organizationId, eventId ?? '');

  if (!isEdit) {
    return (
      <EventForm
        key="new"
        organizationId={organizationId}
        title="Créer un événement"
        description="Renseignez les informations de base. L’événement sera créé au statut brouillon."
      />
    );
  }

  if (eventQuery.isPending) {
    return (
      <div className="space-y-6">
        <PageHeader
          eyebrow="Organisation / Événements"
          title="Modifier l’événement"
          backTo={{ to: '/events', label: 'Retour aux événements' }}
        />
        <div className="rounded-xl border border-border bg-card p-5">
          <PanelSkeleton label="Chargement de l’événement" />
        </div>
      </div>
    );
  }

  if (eventQuery.isError || eventQuery.data === undefined) {
    return (
      <div className="space-y-6">
        <PageHeader
          eyebrow="Organisation / Événements"
          title="Modifier l’événement"
          backTo={{ to: '/events', label: 'Retour aux événements' }}
        />
        <ErrorState
          message={getApiErrorMessage(eventQuery.error, 'L’événement n’a pas pu être chargé.')}
          onRetry={() => {
            void eventQuery.refetch();
          }}
          retrying={eventQuery.isFetching}
        />
      </div>
    );
  }

  return (
    <EventForm
      key={eventQuery.data.id}
      organizationId={organizationId}
      event={eventQuery.data}
      title="Modifier l’événement"
      description="Les champs grisés sont figés par le statut actuel de l’événement."
    />
  );
}

function EventForm({
  organizationId,
  event,
  title,
  description,
}: {
  organizationId: string;
  event?: EventView;
  title: string;
  description: string;
}) {
  const navigate = useNavigate();
  const { can } = usePermissions();
  const [values, setValues] = useState<EventFormValues>(() =>
    event === undefined ? emptyFormValues() : eventToFormValues(event),
  );
  const [errors, setErrors] = useState<EventFormErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);

  const schedulingFrozen = event !== undefined && statusFreezesScheduling(event.status);
  const typeFrozen = event !== undefined && statusFreezesType(event.status);
  const createMutation = useCreateEventMutation(organizationId);
  const updateMutation = useUpdateEventMutation(organizationId, event?.id ?? '');
  const mutation = event === undefined ? createMutation : updateMutation;

  const validationMessages = useMemo(
    () => Object.values(errors).filter((message): message is string => message !== undefined),
    [errors],
  );

  function update<K extends keyof EventFormValues>(field: K, value: EventFormValues[K]): void {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
  }

  async function handleSubmit(formEvent: FormEvent<HTMLFormElement>): Promise<void> {
    formEvent.preventDefault();
    setSubmitError(null);

    const result = validateEventForm(values, { schedulingFrozen, typeFrozen });

    if (Object.keys(result.errors).length > 0) {
      setErrors(result.errors);
      return;
    }

    setErrors({});

    try {
      if (event === undefined) {
        if (
          result.startAt === undefined ||
          result.endAt === undefined ||
          result.opens === undefined ||
          result.closes === undefined
        ) {
          setSubmitError('Les dates et la fenêtre de check-in sont incomplètes.');
          return;
        }

        const created = await createMutation.mutateAsync(
          buildEventCreatePayload(values, {
            startAt: result.startAt,
            endAt: result.endAt,
            opens: result.opens,
            closes: result.closes,
          }),
        );
        notifySuccess('L’événement a été créé.');
        navigate(`/events/${created.id}`);
        return;
      }

      const updated = await updateMutation.mutateAsync(
        buildEventUpdatePayload(values, result, { schedulingFrozen, typeFrozen }),
      );
      notifySuccess('L’événement a été mis à jour.');
      navigate(`/events/${updated.id}`);
    } catch (error) {
      setErrors(mapEventFieldErrors(getFieldErrors(error)));
      setSubmitError(getApiErrorMessage(error, 'L’événement n’a pas pu être enregistré.'));
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Organisation / Événements"
        title={title}
        description={description}
        backTo={{
          to: event === undefined ? '/events' : `/events/${event.id}`,
          label: event === undefined ? 'Retour aux événements' : 'Retour à l’événement',
        }}
      />

      {schedulingFrozen || typeFrozen ? (
        <div
          className="rounded-lg border border-warning-border bg-warning-soft px-4 py-3 text-sm text-warning"
          role="status"
        >
          Le statut « {event === undefined ? '' : EVENT_STATUS_LABELS[event.status]} » fige certains
          champs.
          {schedulingFrozen
            ? ' Les dates, le fuseau et la fenêtre de check-in ne sont plus modifiables.'
            : ''}
          {typeFrozen ? ' Le type ne peut plus être modifié.' : ''}
        </div>
      ) : null}

      {submitError === null ? null : (
        <ErrorState title="Enregistrement impossible" message={submitError} compact />
      )}
      <FormErrorSummary errors={validationMessages} />

      <form onSubmit={(formEvent) => void handleSubmit(formEvent)} className="space-y-6" noValidate>
        <div className="rounded-xl border border-border bg-card p-5 shadow-sm">
          <h2 className="text-sm font-semibold text-foreground">Informations générales</h2>
          <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
            <FormField
              label="Nom de l’événement"
              htmlFor="event-name"
              required
              error={errors.name}
              className="md:col-span-2"
            >
              <Input
                id="event-name"
                value={values.name}
                maxLength={200}
                onChange={(inputEvent) => update('name', inputEvent.target.value)}
                aria-invalid={errors.name !== undefined}
              />
            </FormField>

            <FormField
              label="Type"
              htmlFor="event-type"
              required
              error={errors.type}
              hint={typeFrozen ? 'Figé par le statut actuel.' : undefined}
            >
              <Select
                id="event-type"
                value={values.type}
                disabled={typeFrozen}
                onChange={(selectEvent) => update('type', selectEvent.target.value as EventType)}
                aria-invalid={errors.type !== undefined}
              >
                {Object.entries(EVENT_TYPE_LABELS).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </Select>
            </FormField>

            <FormField
              label="Fuseau horaire (IANA)"
              htmlFor="event-timezone"
              required
              error={errors.timezone}
              hint="Exemple : Europe/Paris."
            >
              <Input
                id="event-timezone"
                list="event-timezone-options"
                value={values.timezone}
                disabled={schedulingFrozen}
                onChange={(inputEvent) => update('timezone', inputEvent.target.value)}
                aria-invalid={errors.timezone !== undefined}
              />
              <datalist id="event-timezone-options">
                {TIMEZONE_OPTIONS.map((timezone) => (
                  <option key={timezone} value={timezone} />
                ))}
              </datalist>
            </FormField>

            <FormField
              label="Début (heure locale)"
              htmlFor="event-start"
              required
              error={errors.startLocal}
            >
              <Input
                id="event-start"
                type="datetime-local"
                value={values.startLocal}
                disabled={schedulingFrozen}
                onChange={(inputEvent) => update('startLocal', inputEvent.target.value)}
                aria-invalid={errors.startLocal !== undefined}
              />
            </FormField>

            <FormField
              label="Fin (heure locale)"
              htmlFor="event-end"
              required
              error={errors.endLocal}
            >
              <Input
                id="event-end"
                type="datetime-local"
                value={values.endLocal}
                disabled={schedulingFrozen}
                onChange={(inputEvent) => update('endLocal', inputEvent.target.value)}
                aria-invalid={errors.endLocal !== undefined}
              />
            </FormField>

            <FormField label="Lieu" htmlFor="event-location" error={errors.location}>
              <Input
                id="event-location"
                value={values.location}
                maxLength={255}
                onChange={(inputEvent) => update('location', inputEvent.target.value)}
                aria-invalid={errors.location !== undefined}
              />
            </FormField>

            <FormField
              label="Description"
              htmlFor="event-description"
              error={errors.description}
              className="md:col-span-2"
            >
              <Textarea
                id="event-description"
                value={values.description}
                rows={5}
                maxLength={10_000}
                onChange={(inputEvent) => update('description', inputEvent.target.value)}
                aria-invalid={errors.description !== undefined}
              />
            </FormField>
          </div>
        </div>

        <div className="rounded-xl border border-border bg-card p-5 shadow-sm">
          <h2 className="text-sm font-semibold text-foreground">Fenêtre de check-in</h2>
          <p className="mt-1 text-xs leading-5 text-muted-foreground">
            Les décalages sont exprimés en minutes par rapport au début et à la fin de l’événement.
          </p>
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField
              label="Ouverture (minutes)"
              htmlFor="event-checkin-opens"
              required
              error={errors.checkInOpensOffsetMinutes}
            >
              <Input
                id="event-checkin-opens"
                type="number"
                inputMode="numeric"
                min={-525_600}
                max={525_600}
                value={values.checkInOpensOffsetMinutes}
                disabled={schedulingFrozen}
                onChange={(inputEvent) =>
                  update('checkInOpensOffsetMinutes', inputEvent.target.value)
                }
                aria-invalid={errors.checkInOpensOffsetMinutes !== undefined}
              />
            </FormField>
            <FormField
              label="Fermeture (minutes)"
              htmlFor="event-checkin-closes"
              required
              error={errors.checkInClosesOffsetMinutes}
            >
              <Input
                id="event-checkin-closes"
                type="number"
                inputMode="numeric"
                min={-525_600}
                max={525_600}
                value={values.checkInClosesOffsetMinutes}
                disabled={schedulingFrozen}
                onChange={(inputEvent) =>
                  update('checkInClosesOffsetMinutes', inputEvent.target.value)
                }
                aria-invalid={errors.checkInClosesOffsetMinutes !== undefined}
              />
            </FormField>
          </div>
        </div>

        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <LinkButton
            to={event === undefined ? '/events' : `/events/${event.id}`}
            variant="secondary"
          >
            Annuler
          </LinkButton>
          <Button type="submit" loading={mutation.isPending} icon={<Save className="size-4" />}>
            {event === undefined ? 'Créer l’événement' : 'Enregistrer'}
          </Button>
        </div>

        {!can('events.manage') ? (
          <p className="text-sm text-danger" role="alert">
            Votre rôle ne permet pas de modifier les événements.
          </p>
        ) : null}
      </form>
    </div>
  );
}
