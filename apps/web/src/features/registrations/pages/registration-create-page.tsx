import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus } from 'lucide-react';
import { PageHeader } from '@/components/layout/page-header';
import { ErrorState, PanelSkeleton } from '@/components/feedback/states';
import { EventScopeRequired } from '@/components/domain/event-scope-required';
import { EventSelect } from '@/components/domain/event-select';
import { FormErrorSummary, FormField } from '@/components/forms/form-field';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { LinkButton } from '@/components/ui/link-button';
import { Select } from '@/components/ui/select';
import { getApiErrorMessage, getFieldErrors } from '@/lib/api/messages';
import { formatCurrency } from '@/lib/format/money';
import { useEventScope } from '@/hooks/use-event-scope';
import { useSessionStore } from '@/stores/session.store';
import { notifySuccess } from '@/stores/notification.store';
import { useEventTicketsQuery } from '@/features/events/hooks/use-events';
import { ParticipantPicker, type ParticipantSelection } from '../components/participant-picker';
import { useCreateRegistrationMutation } from '../hooks/use-registrations';

interface FormErrors {
  eventId?: string;
  participantId?: string;
  ticketId?: string;
}

export function RegistrationCreatePage() {
  const organizationId = useSessionStore((state) => state.activeOrganization?.id ?? '');
  const role = useSessionStore((state) => state.activeOrganization?.role ?? null);
  const isEventManager = role === 'EVENT_MANAGER';
  const { eventId, requiresEventSelection, setEventId } = useEventScope();

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Organisation / Inscriptions"
        title="Nouvelle inscription"
        description="Inscrivez manuellement un participant existant à un événement, sur un tarif de cet événement."
        backTo={{ to: '/registrations', label: 'Retour aux inscriptions' }}
      />

      {requiresEventSelection ? (
        <EventScopeRequired
          description="Votre rôle de responsable événement impose de sélectionner un événement pour créer une inscription."
          onSelect={setEventId}
        />
      ) : (
        <RegistrationCreateForm
          organizationId={organizationId}
          eventId={eventId}
          isEventManager={isEventManager}
          onEventChange={setEventId}
        />
      )}
    </div>
  );
}

function RegistrationCreateForm({
  organizationId,
  eventId,
  isEventManager,
  onEventChange,
}: {
  organizationId: string;
  eventId: string;
  isEventManager: boolean;
  onEventChange: (eventId: string) => void;
}) {
  const navigate = useNavigate();
  const [participant, setParticipant] = useState<ParticipantSelection | null>(null);
  const [ticketId, setTicketId] = useState('');
  const [errors, setErrors] = useState<FormErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);

  const ticketsQuery = useEventTicketsQuery(organizationId, eventId, eventId.length > 0);
  const tickets = useMemo(
    () => ticketsQuery.data?.pages.flatMap((page) => page.data) ?? [],
    [ticketsQuery.data],
  );
  const createMutation = useCreateRegistrationMutation(organizationId);

  useEffect(() => {
    setTicketId('');
  }, [eventId]);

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

    if (ticketId.length === 0) {
      nextErrors.ticketId = 'Sélectionnez un tarif.';
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    try {
      const registration = await createMutation.mutateAsync({
        eventId,
        participantId: participant?.id ?? '',
        ticketId,
        source: 'MANUAL',
      });
      notifySuccess('L’inscription a été créée.');
      navigate(`/registrations/${registration.id}`);
    } catch (error) {
      const fieldErrors = getFieldErrors(error);
      setErrors({
        eventId: fieldErrors.eventId,
        participantId: fieldErrors.participantId,
        ticketId: fieldErrors.ticketId,
      });
      setSubmitError(getApiErrorMessage(error, 'L’inscription n’a pas pu être créée.'));
    }
  }

  return (
    <div className="space-y-6">
      {submitError === null ? null : (
        <ErrorState title="Création impossible" message={submitError} compact />
      )}
      <FormErrorSummary errors={validationMessages} />

      <form onSubmit={(formEvent) => void handleSubmit(formEvent)} noValidate className="space-y-6">
        <Card>
          <div className="border-b border-border px-5 py-4">
            <h2 className="text-sm font-semibold text-foreground">Événement et tarif</h2>
            <p className="mt-1 text-xs leading-5 text-muted-foreground">
              Le tarif doit appartenir à l’événement sélectionné. C’est une règle contrôlée par le
              backend.
            </p>
          </div>
          <div className="grid grid-cols-1 gap-4 px-5 py-5 md:grid-cols-2">
            <EventSelect
              id="registration-form-event"
              label="Événement"
              value={eventId}
              allowAll={!isEventManager}
              allLabel="Sélectionner un événement"
              onChange={(nextEventId) => {
                onEventChange(nextEventId);
                setErrors((current) => ({ ...current, eventId: undefined, ticketId: undefined }));
              }}
              className="md:col-span-2"
            />
            {errors.eventId === undefined ? null : (
              <p className="text-xs text-danger md:col-span-2" role="alert">
                {errors.eventId}
              </p>
            )}

            <FormField
              label="Tarif"
              htmlFor="registration-form-ticket"
              required
              error={errors.ticketId}
              className="md:col-span-2"
            >
              <Select
                id="registration-form-ticket"
                value={ticketId}
                disabled={eventId.length === 0 || ticketsQuery.isPending}
                aria-invalid={errors.ticketId !== undefined}
                onChange={(selectEvent) => {
                  setTicketId(selectEvent.target.value);
                  setErrors((current) => ({ ...current, ticketId: undefined }));
                }}
              >
                <option value="">
                  {eventId.length === 0
                    ? 'Sélectionnez d’abord un événement'
                    : ticketsQuery.isPending
                      ? 'Chargement des tarifs…'
                      : 'Sélectionner un tarif'}
                </option>
                {tickets.map((ticket) => (
                  <option key={ticket.id} value={ticket.id}>
                    {ticket.name} — {formatCurrency(ticket.priceAmount)}
                  </option>
                ))}
              </Select>
            </FormField>

            {eventId.length > 0 && ticketsQuery.isPending ? (
              <div className="md:col-span-2">
                <PanelSkeleton rows={2} label="Chargement des tarifs" />
              </div>
            ) : null}

            {eventId.length > 0 && ticketsQuery.isError ? (
              <div className="md:col-span-2">
                <ErrorState
                  title="Tarifs indisponibles"
                  message={getApiErrorMessage(
                    ticketsQuery.error,
                    'Les tarifs de cet événement n’ont pas pu être chargés.',
                  )}
                  onRetry={() => {
                    void ticketsQuery.refetch();
                  }}
                  retrying={ticketsQuery.isFetching}
                  compact
                />
              </div>
            ) : null}

            {eventId.length > 0 && ticketsQuery.isSuccess && tickets.length === 0 ? (
              <p
                className="rounded-md border border-warning-border bg-warning-soft px-3 py-2 text-sm text-warning md:col-span-2"
                role="status"
              >
                Aucun tarif n’est défini pour cet événement. Créez un tarif depuis la fiche de
                l’événement avant d’inscrire un participant.
              </p>
            ) : null}
          </div>
        </Card>

        <Card>
          <div className="border-b border-border px-5 py-4">
            <h2 className="text-sm font-semibold text-foreground">Participant</h2>
            <p className="mt-1 text-xs leading-5 text-muted-foreground">
              L’inscription est créée avec la source « Manuelle ». Aucune donnée personnelle n’est
              affichée hors de votre périmètre.
            </p>
          </div>
          <div className="px-5 py-5">
            <ParticipantPicker
              organizationId={organizationId}
              eventId={eventId}
              value={participant}
              error={errors.participantId}
              onChange={(selection) => {
                setParticipant(selection);
                setErrors((current) => ({ ...current, participantId: undefined }));
              }}
            />
          </div>
        </Card>

        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <LinkButton to="/registrations" variant="secondary">
            Annuler
          </LinkButton>
          <Button
            type="submit"
            loading={createMutation.isPending}
            disabled={tickets.length === 0}
            icon={<Plus className="size-4" />}
          >
            Créer l’inscription
          </Button>
        </div>
      </form>
    </div>
  );
}
