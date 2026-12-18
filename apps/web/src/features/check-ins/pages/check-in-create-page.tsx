import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { ClipboardCheck, Clock } from 'lucide-react';
import { PageHeader } from '@/components/layout/page-header';
import { ErrorState, PanelSkeleton } from '@/components/feedback/states';
import { EventScopeRequired } from '@/components/domain/event-scope-required';
import { EventSelect } from '@/components/domain/event-select';
import { FormErrorSummary, FormField } from '@/components/forms/form-field';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { LinkButton } from '@/components/ui/link-button';
import { Select } from '@/components/ui/select';
import { getApiErrorMessage, getFieldErrors } from '@/lib/api/messages';
import { formatDateTime, zonedDateTimeToIso } from '@/lib/format/dates';
import { EVENT_STATUS_LABELS, REGISTRATION_STATUS_LABELS } from '@/lib/labels';
import { useEventScope } from '@/hooks/use-event-scope';
import { useSessionStore } from '@/stores/session.store';
import { notifyInfo, notifySuccess } from '@/stores/notification.store';
import { useEventQuery } from '@/features/events/hooks/use-events';
import { useParticipantRegistrationsQuery } from '@/features/participants/hooks/use-participants';
import {
  ParticipantPicker,
  type ParticipantSelection,
} from '@/features/registrations/components/participant-picker';
import { useCreateCheckInMutation } from '../hooks/use-check-ins';
import { getCheckInWindow } from '../utils/check-in-window';

interface FormErrors {
  eventId?: string;
  participantId?: string;
  registrationId?: string;
  checkedInAt?: string;
}

export function CheckInCreatePage() {
  const organizationId = useSessionStore((state) => state.activeOrganization?.id ?? '');
  const { eventId, requiresEventSelection, setEventId } = useEventScope();

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Organisation / Opérations"
        title="Nouveau check-in"
        description="Enregistrez un check-in manuel pour une inscription existante. Le backend applique la fenêtre horaire, le statut de l’inscription et l’unicité du check-in valide."
        backTo={{ to: '/check-ins', label: 'Retour aux check-ins' }}
      />

      {requiresEventSelection ? (
        <EventScopeRequired
          description="Votre rôle de responsable événement impose de sélectionner un événement pour enregistrer un check-in."
          onSelect={setEventId}
        />
      ) : (
        <CheckInCreateForm
          organizationId={organizationId}
          eventId={eventId}
          onEventChange={setEventId}
        />
      )}
    </div>
  );
}

function CheckInCreateForm({
  organizationId,
  eventId,
  onEventChange,
}: {
  organizationId: string;
  eventId: string;
  onEventChange: (eventId: string) => void;
}) {
  const navigate = useNavigate();
  const [participant, setParticipant] = useState<ParticipantSelection | null>(null);
  const [registrationId, setRegistrationId] = useState('');
  const [checkedInAt, setCheckedInAt] = useState('');
  const [errors, setErrors] = useState<FormErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);

  const eventQuery = useEventQuery(organizationId, eventId);
  const registrationsQuery = useParticipantRegistrationsQuery(
    organizationId,
    participant?.id ?? '',
    { eventId: eventId.length > 0 ? eventId : undefined },
    participant !== null && eventId.length > 0,
  );
  const registrations = useMemo(
    () => registrationsQuery.data?.pages.flatMap((page) => page.data) ?? [],
    [registrationsQuery.data],
  );
  const selectedRegistration = registrations.find(
    (registration) => registration.id === registrationId,
  );
  const createMutation = useCreateCheckInMutation(organizationId);

  useEffect(() => {
    setRegistrationId('');
    setErrors((current) => ({ ...current, registrationId: undefined }));
  }, [eventId, participant?.id]);

  const window = eventQuery.data === undefined ? null : getCheckInWindow(eventQuery.data);
  const validationMessages = Object.values(errors).filter(
    (message): message is string => message !== undefined,
  );

  async function handleSubmit(formEvent: FormEvent<HTMLFormElement>): Promise<void> {
    formEvent.preventDefault();
    setSubmitError(null);

    const nextErrors: FormErrors = {};

    if (eventId.length === 0) {
      nextErrors.eventId = 'Sélectionnez un événement.';
    }

    if (participant === null) {
      nextErrors.participantId = 'Sélectionnez un participant.';
    }

    if (registrationId.length === 0) {
      nextErrors.registrationId = 'Sélectionnez une inscription.';
    }

    let checkedInAtIso: string | undefined;

    if (checkedInAt.length > 0) {
      if (eventQuery.data === undefined) {
        nextErrors.checkedInAt =
          'Sélectionnez un événement chargé pour interpréter l’heure saisie.';
      } else {
        const iso = zonedDateTimeToIso(checkedInAt, eventQuery.data.timezone);

        if (iso === null) {
          nextErrors.checkedInAt = 'Saisissez une date et une heure valides.';
        } else {
          checkedInAtIso = iso;
        }
      }
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    try {
      const checkIn = await createMutation.mutateAsync({
        eventId,
        participantId: participant?.id ?? '',
        registrationId,
        source: 'MANUAL',
        ...(checkedInAtIso === undefined ? {} : { checkedInAt: checkedInAtIso }),
      });

      if (checkIn.status === 'VALID') {
        notifySuccess('Le check-in a été enregistré.');
      } else if (checkIn.reason === 'DUPLICATE') {
        notifyInfo(
          'Tentative de doublon enregistrée comme invalide. La présence existante reste inchangée.',
        );
      } else {
        notifyInfo('Le check-in a été enregistré mais refusé par les règles d’éligibilité.');
      }
      navigate(`/check-ins/${checkIn.id}`);
    } catch (error) {
      const fieldErrors = getFieldErrors(error);
      setErrors({
        eventId: fieldErrors.eventId,
        participantId: fieldErrors.participantId,
        registrationId: fieldErrors.registrationId,
        checkedInAt: fieldErrors.checkedInAt,
      });
      setSubmitError(getApiErrorMessage(error, 'Le check-in n’a pas pu être enregistré.'));
    }
  }

  return (
    <div className="space-y-6">
      {submitError === null ? null : (
        <ErrorState title="Check-in impossible" message={submitError} compact />
      )}
      <FormErrorSummary errors={validationMessages} />

      <form onSubmit={(formEvent) => void handleSubmit(formEvent)} noValidate className="space-y-6">
        <Card>
          <div className="border-b border-border px-5 py-4">
            <h2 className="text-sm font-semibold text-foreground">Événement</h2>
            <p className="mt-1 text-xs leading-5 text-muted-foreground">
              La fenêtre de check-in affichée est informative. Le backend reste seul juge de
              l’éligibilité.
            </p>
          </div>
          <div className="space-y-4 px-5 py-5">
            <EventSelect
              id="check-in-form-event"
              label="Événement"
              value={eventId}
              allowAll={false}
              onChange={(nextEventId) => {
                onEventChange(nextEventId);
                setErrors((current) => ({ ...current, eventId: undefined }));
              }}
              className="w-full sm:max-w-sm"
            />
            {errors.eventId === undefined ? null : (
              <p className="text-xs text-danger" role="alert">
                {errors.eventId}
              </p>
            )}

            {eventId.length > 0 && eventQuery.isPending ? (
              <PanelSkeleton rows={2} label="Chargement de l’événement" />
            ) : null}

            {eventId.length > 0 && eventQuery.isError ? (
              <ErrorState
                title="Événement indisponible"
                message={getApiErrorMessage(
                  eventQuery.error,
                  'L’événement n’a pas pu être chargé.',
                )}
                onRetry={() => {
                  void eventQuery.refetch();
                }}
                retrying={eventQuery.isFetching}
                compact
              />
            ) : null}

            {eventQuery.data === undefined ? null : (
              <div className="rounded-md border border-border bg-muted px-3 py-2 text-xs leading-5 text-muted-foreground">
                <p>
                  Statut de l’événement :{' '}
                  <span className="font-medium text-foreground">
                    {EVENT_STATUS_LABELS[eventQuery.data.status]}
                  </span>
                </p>
                <p>
                  Fenêtre de check-in :{' '}
                  {window?.opensAt === null || window === null
                    ? '—'
                    : formatDateTime(window.opensAt, eventQuery.data.timezone)}{' '}
                  →{' '}
                  {window?.closesAt === null || window === null
                    ? '—'
                    : formatDateTime(window.closesAt, eventQuery.data.timezone)}
                </p>
              </div>
            )}

            {eventQuery.data?.status === 'CANCELLED' ? (
              <p
                className="rounded-md border border-danger-border bg-danger-soft px-3 py-2 text-sm text-danger"
                role="status"
              >
                Cet événement est annulé : toute tentative sera enregistrée comme invalide.
              </p>
            ) : null}
          </div>
        </Card>

        <Card>
          <div className="border-b border-border px-5 py-4">
            <h2 className="text-sm font-semibold text-foreground">Participant et inscription</h2>
            <p className="mt-1 text-xs leading-5 text-muted-foreground">
              Seule une inscription confirmée permet un check-in valide. Les autres statuts restent
              sélectionnables mais produiront un check-in invalide avec le motif correspondant.
            </p>
          </div>
          <div className="space-y-4 px-5 py-5">
            <ParticipantPicker
              organizationId={organizationId}
              eventId={eventId}
<<<<<<< HEAD
=======
              searchMode="event-participants"
>>>>>>> f2ab480211dc01388db27d9ec28fb6440c53e51d
              value={participant}
              error={errors.participantId}
              onChange={(selection) => {
                setParticipant(selection);
                setErrors((current) => ({ ...current, participantId: undefined }));
              }}
            />

            <FormField
              label="Inscription"
              htmlFor="check-in-form-registration"
              required
              error={errors.registrationId}
              hint={
                participant === null || eventId.length === 0
                  ? 'Sélectionnez un événement puis un participant pour charger ses inscriptions.'
                  : undefined
              }
            >
              <Select
                id="check-in-form-registration"
                value={registrationId}
                disabled={
                  participant === null ||
                  eventId.length === 0 ||
                  registrationsQuery.isPending ||
                  registrations.length === 0
                }
                aria-invalid={errors.registrationId !== undefined}
                onChange={(selectEvent) => {
                  setRegistrationId(selectEvent.target.value);
                  setErrors((current) => ({ ...current, registrationId: undefined }));
                }}
              >
                <option value="">
                  {participant === null || eventId.length === 0
                    ? 'Sélectionnez d’abord un événement et un participant'
                    : registrationsQuery.isPending
                      ? 'Chargement des inscriptions…'
                      : registrations.length === 0
                        ? 'Aucune inscription pour cet événement'
                        : 'Sélectionner une inscription'}
                </option>
                {registrations.map((registration) => (
                  <option key={registration.id} value={registration.id}>
                    {registration.ticketName} — {REGISTRATION_STATUS_LABELS[registration.status]}
                  </option>
                ))}
              </Select>
            </FormField>

            {registrationsQuery.hasNextPage ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                loading={registrationsQuery.isFetchingNextPage}
                onClick={() => {
                  void registrationsQuery.fetchNextPage();
                }}
              >
                Charger plus d’inscriptions
              </Button>
            ) : null}

            {registrationsQuery.isError ? (
              <ErrorState
                title="Inscriptions indisponibles"
                message={getApiErrorMessage(
                  registrationsQuery.error,
                  'Les inscriptions du participant n’ont pas pu être chargées.',
                )}
                onRetry={() => {
                  void registrationsQuery.refetch();
                }}
                retrying={registrationsQuery.isFetching}
                compact
              />
            ) : null}

            {selectedRegistration !== undefined && selectedRegistration.status !== 'CONFIRMED' ? (
              <p
                className="rounded-md border border-warning-border bg-warning-soft px-3 py-2 text-sm text-warning"
                role="status"
              >
                Cette inscription est « {REGISTRATION_STATUS_LABELS[selectedRegistration.status]} ».
                Le backend enregistrera un check-in invalide si elle n’est pas confirmée.
              </p>
            ) : null}
          </div>
        </Card>

        <Card>
          <div className="border-b border-border px-5 py-4">
            <h2 className="text-sm font-semibold text-foreground">Horodatage</h2>
            <p className="mt-1 text-xs leading-5 text-muted-foreground">
              Laissez vide pour utiliser l’heure actuelle du serveur. Une heure explicite est
              interprétée dans le fuseau horaire de l’événement.
            </p>
          </div>
          <div className="px-5 py-5">
            <FormField
              label="Heure du check-in (optionnel)"
              htmlFor="check-in-form-time"
              error={errors.checkedInAt}
            >
              <Input
                id="check-in-form-time"
                type="datetime-local"
                value={checkedInAt}
                disabled={eventId.length === 0}
                aria-invalid={errors.checkedInAt !== undefined}
                onChange={(inputEvent) => {
                  setCheckedInAt(inputEvent.target.value);
                  setErrors((current) => ({ ...current, checkedInAt: undefined }));
                }}
              />
            </FormField>
          </div>
        </Card>

        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <LinkButton to="/check-ins" variant="secondary">
            Annuler
          </LinkButton>
          <Button
            type="submit"
            loading={createMutation.isPending}
            icon={<ClipboardCheck className="size-4" />}
          >
            Enregistrer le check-in
          </Button>
        </div>
      </form>

      <p className="flex items-start gap-2 text-xs leading-5 text-muted-foreground">
        <Clock aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
        Un participant ne peut avoir qu’un seul check-in valide par événement. Les tentatives
        successives sans éligibilité sont conservées à des fins d’audit.
      </p>
    </div>
  );
}
