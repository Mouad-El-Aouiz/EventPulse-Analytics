import { useMemo, useState } from 'react';
import { Building2, Pencil, Plus, Trash2, Unlock } from 'lucide-react';
import { PageHeader } from '@/components/layout/page-header';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ConfirmDialog, Dialog } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Table, TableShell, TBody, Td, Th, THead, Tr } from '@/components/ui/table';
import { EmptyState, ErrorState, PanelSkeleton } from '@/components/feedback/states';
import { useEventOptionsQuery } from '@/features/events/hooks/use-events';
import { useSessionStore } from '@/stores/session.store';
import { getApiErrorMessage } from '@/lib/api/messages';
import {
  useBoothsQuery,
  useCreateBoothMutation,
  useCreateExhibitorMutation,
  useCreateReservationMutation,
  useDeleteBoothMutation,
  useDeleteExhibitorMutation,
  useExhibitorCandidatesQuery,
  useExhibitorsQuery,
  useReleaseReservationMutation,
  useReservationsQuery,
  useUpdateBoothMutation,
  useUpdateExhibitorMutation,
} from '../hooks/use-exhibitors';
import type {
  BoothView,
  BoothWritePayload,
  BoothReservationView,
  ExhibitorView,
  ExhibitorWritePayload,
} from '../exhibitors.types';

type Tab = 'exhibitors' | 'booths' | 'reservations';

export function ExhibitorsPage() {
  const organizationId = useSessionStore((state) => state.activeOrganization?.id ?? '');
  const role = useSessionStore((state) => state.activeOrganization?.role);
  const canManage = role === 'OWNER' || role === 'ADMIN' || role === 'EVENT_MANAGER';
  const [tab, setTab] = useState<Tab>('exhibitors');
  const [eventId, setEventId] = useState('');
  const [search, setSearch] = useState('');
  const eventsQuery = useEventOptionsQuery(organizationId, organizationId.length > 0);
  const events = useMemo(() => eventsQuery.data ?? [], [eventsQuery.data]);

  const exhibitorsQuery = useExhibitorsQuery(organizationId, {
    eventId: eventId.length > 0 ? eventId : undefined,
    q: search.trim().length > 0 ? search.trim() : undefined,
  });
  const exhibitorCandidatesQuery = useExhibitorCandidatesQuery(organizationId, eventId);
  const boothsQuery = useBoothsQuery(organizationId, eventId);
  const reservationsQuery = useReservationsQuery(organizationId, eventId);

  const [exhibitorDialog, setExhibitorDialog] = useState<ExhibitorView | 'new' | null>(null);
  const [boothDialog, setBoothDialog] = useState<BoothView | 'new' | null>(null);
  const [reservationDialog, setReservationDialog] = useState(false);
  const [deleteExhibitor, setDeleteExhibitor] = useState<ExhibitorView | null>(null);
  const [deleteBooth, setDeleteBooth] = useState<BoothView | null>(null);

  const createExhibitor = useCreateExhibitorMutation(organizationId);
  const updateExhibitor = useUpdateExhibitorMutation(
    organizationId,
    exhibitorDialog && exhibitorDialog !== 'new' ? exhibitorDialog.id : '',
  );
  const deleteExhibitorMutation = useDeleteExhibitorMutation(organizationId);
  const createBooth = useCreateBoothMutation(organizationId, eventId);
  const updateBooth = useUpdateBoothMutation(
    organizationId,
    eventId,
    boothDialog && boothDialog !== 'new' ? boothDialog.id : '',
  );
  const deleteBoothMutation = useDeleteBoothMutation(organizationId, eventId);
  const createReservation = useCreateReservationMutation(organizationId, eventId);
  const releaseReservation = useReleaseReservationMutation(organizationId, eventId);

  const exhibitors = exhibitorsQuery.data?.pages.flatMap((page) => page.data) ?? [];
  const exhibitorCandidates =
    exhibitorCandidatesQuery.data?.pages.flatMap((page) => page.data) ?? [];
  const booths = boothsQuery.data?.pages.flatMap((page) => page.data) ?? [];
  const reservations = reservationsQuery.data?.pages.flatMap((page) => page.data) ?? [];

  async function submitExhibitor(payload: ExhibitorWritePayload): Promise<void> {
    if (exhibitorDialog === 'new') {
      await createExhibitor.mutateAsync(payload);
      setEventId('');
    } else if (exhibitorDialog !== null) {
      await updateExhibitor.mutateAsync(payload);
    }
    setExhibitorDialog(null);
  }

  async function submitBooth(payload: BoothWritePayload): Promise<void> {
    if (boothDialog === 'new') {
      await createBooth.mutateAsync(payload);
    } else if (boothDialog !== null) {
      await updateBooth.mutateAsync(payload);
    }
    setBoothDialog(null);
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Opérations"
        title="Exposants & stands"
        description="Gérez les exposants, les stands et les réservations persistés pour chaque événement."
      />

      <Card className="p-4">
        <label className="text-sm font-medium" htmlFor="exhibitor-event">
          Filtre de consultation par événement
        </label>
        <Select
          id="exhibitor-event"
          className="mt-1.5"
          value={eventId}
          onChange={(event) => setEventId(event.target.value)}
        >
          <option value="">Tous les événements</option>
          {events.map((event) => (
            <option key={event.id} value={event.id}>
              {event.name}
            </option>
          ))}
        </Select>
        <p className="mt-1 text-xs text-muted-foreground">
          Ce filtre n’associe pas automatiquement un exposant à un événement.
        </p>
      </Card>

      <div
        role="tablist"
        aria-label="Exposants et stands"
        className="flex gap-1 border-b border-border"
      >
        {(
          [
            ['exhibitors', 'Exposants'],
            ['booths', 'Stands'],
            ['reservations', 'Réservations'],
          ] as const
        ).map(([value, label]) => (
          <button
            key={value}
            type="button"
            role="tab"
            aria-selected={tab === value}
            className="-mb-px border-b-2 px-3 py-2 text-sm font-medium"
            style={{ borderColor: tab === value ? 'var(--color-primary)' : 'transparent' }}
            onClick={() => setTab(value)}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'exhibitors' ? (
        <ExhibitorsTab
          exhibitors={exhibitors}
          isPending={exhibitorsQuery.isPending}
          isError={exhibitorsQuery.isError}
          canManage={canManage}
          search={search}
          onSearch={setSearch}
          onCreate={() => setExhibitorDialog('new')}
          onEdit={setExhibitorDialog}
          onDelete={setDeleteExhibitor}
        />
      ) : null}

      {tab === 'booths' ? (
        <BoothsTab
          booths={booths}
          eventId={eventId}
          isPending={boothsQuery.isPending}
          isError={boothsQuery.isError}
          canManage={canManage}
          onCreate={() => setBoothDialog('new')}
          onEdit={setBoothDialog}
          onDelete={setDeleteBooth}
        />
      ) : null}

      {tab === 'reservations' ? (
        <ReservationsTab
          reservations={reservations}
          exhibitors={exhibitorCandidates}
          booths={booths}
          eventId={eventId}
          isPending={reservationsQuery.isPending}
          isError={reservationsQuery.isError}
          canManage={canManage}
          onCreate={() => setReservationDialog(true)}
          onRelease={(reservation) => void releaseReservation.mutateAsync(reservation.id)}
        />
      ) : null}

      {exhibitorDialog !== null ? (
        <ExhibitorDialog
          exhibitor={exhibitorDialog === 'new' ? null : exhibitorDialog}
          isPending={createExhibitor.isPending || updateExhibitor.isPending}
          error={
            (createExhibitor.error ?? updateExhibitor.error)
              ? getApiErrorMessage(
                  createExhibitor.error ?? updateExhibitor.error,
                  'L’exposant n’a pas pu être enregistré.',
                )
              : null
          }
          onSubmit={(payload) => void submitExhibitor(payload)}
          onClose={() => setExhibitorDialog(null)}
        />
      ) : null}

      {boothDialog !== null ? (
        <BoothDialog
          booth={boothDialog === 'new' ? null : boothDialog}
          isPending={createBooth.isPending || updateBooth.isPending}
          error={
            (createBooth.error ?? updateBooth.error)
              ? getApiErrorMessage(
                  createBooth.error ?? updateBooth.error,
                  'Le stand n’a pas pu être enregistré.',
                )
              : null
          }
          onSubmit={(payload) => void submitBooth(payload)}
          onClose={() => setBoothDialog(null)}
        />
      ) : null}

      {reservationDialog ? (
        <ReservationDialog
          key={eventId}
          booths={booths}
          exhibitors={exhibitorCandidates}
          exhibitorsPending={exhibitorCandidatesQuery.isPending}
          exhibitorsError={exhibitorCandidatesQuery.isError}
          hasMoreExhibitors={exhibitorCandidatesQuery.hasNextPage}
          isFetchingMoreExhibitors={exhibitorCandidatesQuery.isFetchingNextPage}
          onLoadMoreExhibitors={() => void exhibitorCandidatesQuery.fetchNextPage()}
          isPending={createReservation.isPending}
          error={
            createReservation.error
              ? getApiErrorMessage(createReservation.error, 'La réservation n’a pas pu être créée.')
              : null
          }
          onSubmit={(payload) => {
            void createReservation.mutateAsync(payload).then(() => setReservationDialog(false));
          }}
          onClose={() => setReservationDialog(false)}
        />
      ) : null}

      {deleteExhibitor ? (
        <ConfirmDialog
          open
          title="Supprimer l’exposant"
          description={`L’exposant « ${deleteExhibitor.name} » sera désactivé.`}
          confirmLabel="Supprimer"
          tone="danger"
          loading={deleteExhibitorMutation.isPending}
          onClose={() => setDeleteExhibitor(null)}
          onConfirm={() => {
            void deleteExhibitorMutation
              .mutateAsync(deleteExhibitor.id)
              .then(() => setDeleteExhibitor(null));
          }}
        />
      ) : null}

      {deleteBooth ? (
        <ConfirmDialog
          open
          title="Supprimer le stand"
          description={`Le stand « ${deleteBooth.code} » sera désactivé.`}
          confirmLabel="Supprimer"
          tone="danger"
          loading={deleteBoothMutation.isPending}
          onClose={() => setDeleteBooth(null)}
          onConfirm={() => {
            void deleteBoothMutation.mutateAsync(deleteBooth.id).then(() => setDeleteBooth(null));
          }}
        />
      ) : null}
    </div>
  );
}

function ExhibitorsTab({
  exhibitors,
  isPending,
  isError,
  canManage,
  search,
  onSearch,
  onCreate,
  onEdit,
  onDelete,
}: {
  exhibitors: ExhibitorView[];
  isPending: boolean;
  isError: boolean;
  canManage: boolean;
  search: string;
  onSearch: (value: string) => void;
  onCreate: () => void;
  onEdit: (item: ExhibitorView) => void;
  onDelete: (item: ExhibitorView) => void;
}) {
  return (
    <Card className="p-5">
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="w-full max-w-sm">
          <label className="text-sm font-medium" htmlFor="exhibitor-search">
            Recherche
          </label>
          <Input
            id="exhibitor-search"
            value={search}
            onChange={(event) => onSearch(event.target.value)}
            placeholder="Nom de l’exposant"
          />
        </div>
        {canManage ? (
          <Button icon={<Plus className="size-4" />} onClick={onCreate}>
            Créer un exposant
          </Button>
        ) : null}
      </div>
      {isPending ? <PanelSkeleton label="Chargement des exposants" /> : null}
      {isError ? (
        <ErrorState
          title="Exposants indisponibles"
          message="Impossible de charger les exposants."
        />
      ) : null}
      {!isPending && !isError && exhibitors.length === 0 ? (
        <EmptyState
          title="Aucun exposant"
          description="Créez un premier exposant pour organiser les stands."
          icon={<Building2 className="size-5" />}
        />
      ) : null}
      {!isPending && !isError && exhibitors.length > 0 ? (
        <TableShell>
          <Table>
            <THead>
              <Tr>
                <Th>Exposant</Th>
                <Th>Contact</Th>
                <Th>Email</Th>
                <Th className="text-right">Actions</Th>
              </Tr>
            </THead>
            <TBody>
              {exhibitors.map((item) => (
                <Tr key={item.id}>
                  <Td>
                    <p className="font-medium">{item.name}</p>
                    {item.description ? (
                      <p className="text-xs text-muted-foreground">{item.description}</p>
                    ) : null}
                  </Td>
                  <Td>
                    {item.contactName ?? '—'}
                    <br />
                    <span className="text-xs text-muted-foreground">{item.phone ?? ''}</span>
                  </Td>
                  <Td>{item.email ?? '—'}</Td>
                  <Td>
                    {canManage ? (
                      <div className="flex justify-end gap-2">
                        <Button
                          size="sm"
                          variant="secondary"
                          icon={<Pencil className="size-3.5" />}
                          onClick={() => onEdit(item)}
                        >
                          Modifier
                        </Button>
                        <Button
                          size="sm"
                          variant="danger-outline"
                          icon={<Trash2 className="size-3.5" />}
                          onClick={() => onDelete(item)}
                        >
                          Supprimer
                        </Button>
                      </div>
                    ) : null}
                  </Td>
                </Tr>
              ))}
            </TBody>
          </Table>
        </TableShell>
      ) : null}
    </Card>
  );
}

function ExhibitorDialog({
  exhibitor,
  isPending,
  error,
  onSubmit,
  onClose,
}: {
  exhibitor: ExhibitorView | null;
  isPending: boolean;
  error: string | null;
  onSubmit: (payload: ExhibitorWritePayload) => void;
  onClose: () => void;
}) {
  const [name, setName] = useState(exhibitor?.name ?? '');
  const [contactName, setContactName] = useState(exhibitor?.contactName ?? '');
  const [email, setEmail] = useState(exhibitor?.email ?? '');
  const [phone, setPhone] = useState(exhibitor?.phone ?? '');
  const [website, setWebsite] = useState(exhibitor?.website ?? '');
  const [description, setDescription] = useState(exhibitor?.description ?? '');

  return (
    <Dialog
      open
      title={exhibitor === null ? 'Créer un exposant' : 'Modifier l’exposant'}
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Annuler
          </Button>
          <Button type="submit" form="exhibitor-form" loading={isPending}>
            Enregistrer
          </Button>
        </>
      }
    >
      <form
        id="exhibitor-form"
        className="space-y-3"
        onSubmit={(event) => {
          event.preventDefault();
          onSubmit({
            name,
            contactName: contactName || null,
            email: email || null,
            phone: phone || null,
            website: website || null,
            description: description || null,
          });
        }}
      >
        {error ? (
          <p role="alert" className="text-sm text-danger">
            {error}
          </p>
        ) : null}
        <label className="block text-sm font-medium" htmlFor="exhibitor-name">
          Nom
        </label>
        <Input
          id="exhibitor-name"
          value={name}
          onChange={(event) => setName(event.target.value)}
          required
        />
        <label className="block text-sm font-medium" htmlFor="exhibitor-contact">
          Contact
        </label>
        <Input
          id="exhibitor-contact"
          value={contactName}
          onChange={(event) => setContactName(event.target.value)}
        />
        <label className="block text-sm font-medium" htmlFor="exhibitor-email">
          Email
        </label>
        <Input
          id="exhibitor-email"
          type="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
        />
        <label className="block text-sm font-medium" htmlFor="exhibitor-phone">
          Téléphone
        </label>
        <Input
          id="exhibitor-phone"
          value={phone}
          onChange={(event) => setPhone(event.target.value)}
        />
        <label className="block text-sm font-medium" htmlFor="exhibitor-website">
          Site web
        </label>
        <Input
          id="exhibitor-website"
          type="url"
          value={website}
          onChange={(event) => setWebsite(event.target.value)}
        />
        <label className="block text-sm font-medium" htmlFor="exhibitor-description">
          Description
        </label>
        <textarea
          id="exhibitor-description"
          className="min-h-24 w-full rounded-md border border-input px-3 py-2"
          value={description}
          onChange={(event) => setDescription(event.target.value)}
        />
      </form>
    </Dialog>
  );
}

function BoothDialog({
  booth,
  isPending,
  error,
  onSubmit,
  onClose,
}: {
  booth: BoothView | null;
  isPending: boolean;
  error: string | null;
  onSubmit: (payload: BoothWritePayload) => void;
  onClose: () => void;
}) {
  const [code, setCode] = useState(booth?.code ?? '');
  const [zone, setZone] = useState(booth?.zone ?? '');
  const [areaSqm, setAreaSqm] = useState(booth?.areaSqm ?? '');
  const [priceAmount, setPriceAmount] = useState(booth?.priceAmount ?? '');
  const [status, setStatus] = useState<BoothView['status']>(booth?.status ?? 'AVAILABLE');

  return (
    <Dialog
      open
      title={booth === null ? 'Créer un stand' : 'Modifier le stand'}
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Annuler
          </Button>
          <Button type="submit" form="booth-form" loading={isPending}>
            Enregistrer
          </Button>
        </>
      }
    >
      <form
        id="booth-form"
        className="space-y-3"
        onSubmit={(event) => {
          event.preventDefault();
          onSubmit({
            code,
            zone: zone || null,
            areaSqm: areaSqm || null,
            priceAmount: priceAmount || null,
            status: status === 'RESERVED' ? undefined : status,
          });
        }}
      >
        {error ? (
          <p role="alert" className="text-sm text-danger">
            {error}
          </p>
        ) : null}
        <label className="block text-sm font-medium" htmlFor="booth-code">
          Code / numéro
        </label>
        <Input
          id="booth-code"
          value={code}
          onChange={(event) => setCode(event.target.value)}
          required
        />
        <label className="block text-sm font-medium" htmlFor="booth-zone">
          Zone
        </label>
        <Input id="booth-zone" value={zone} onChange={(event) => setZone(event.target.value)} />
        <label className="block text-sm font-medium" htmlFor="booth-area">
          Surface (m²)
        </label>
        <Input
          id="booth-area"
          value={areaSqm}
          onChange={(event) => setAreaSqm(event.target.value)}
        />
        <label className="block text-sm font-medium" htmlFor="booth-price">
          Prix EUR
        </label>
        <Input
          id="booth-price"
          value={priceAmount}
          onChange={(event) => setPriceAmount(event.target.value)}
        />
        <label className="block text-sm font-medium" htmlFor="booth-status">
          Statut
        </label>
        <Select
          id="booth-status"
          value={status}
          onChange={(event) => setStatus(event.target.value as BoothView['status'])}
        >
          <option value="AVAILABLE">Disponible</option>
          <option value="UNAVAILABLE">Indisponible</option>
          {status === 'RESERVED' ? <option value="RESERVED">Réservé</option> : null}
        </Select>
      </form>
    </Dialog>
  );
}

function ReservationDialog({
  booths,
  exhibitors,
  exhibitorsPending,
  exhibitorsError,
  hasMoreExhibitors,
  isFetchingMoreExhibitors,
  onLoadMoreExhibitors,
  isPending,
  error,
  onSubmit,
  onClose,
}: {
  booths: BoothView[];
  exhibitors: ExhibitorView[];
  exhibitorsPending: boolean;
  exhibitorsError: boolean;
  hasMoreExhibitors: boolean;
  isFetchingMoreExhibitors: boolean;
  onLoadMoreExhibitors: () => void;
  isPending: boolean;
  error: string | null;
  onSubmit: (payload: import('../exhibitors.types').ReservationWritePayload) => void;
  onClose: () => void;
}) {
  const [boothId, setBoothId] = useState('');
  const [exhibitorId, setExhibitorId] = useState('');
  const [priceAmount, setPriceAmount] = useState('');
  const availableBooths = booths.filter((item) => item.status === 'AVAILABLE');

  return (
    <Dialog
      open
      title="Créer une réservation"
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Annuler
          </Button>
          <Button
            type="submit"
            form="reservation-form"
            loading={isPending}
            disabled={
              isPending ||
              exhibitorsPending ||
              exhibitorsError ||
              exhibitors.length === 0 ||
              boothId.length === 0 ||
              exhibitorId.length === 0
            }
          >
            Réserver
          </Button>
        </>
      }
    >
      <form
        id="reservation-form"
        className="space-y-3"
        onSubmit={(event) => {
          event.preventDefault();
          onSubmit({ boothId, exhibitorId, priceAmount: priceAmount || null });
        }}
      >
        {error ? (
          <p role="alert" className="text-sm text-danger">
            {error}
          </p>
        ) : null}
        <label className="block text-sm font-medium" htmlFor="reservation-exhibitor">
          Exposant
        </label>
        {exhibitorsPending ? <PanelSkeleton label="Chargement des exposants" /> : null}
        {exhibitorsError ? (
          <ErrorState
            title="Exposants indisponibles"
            message="Impossible de charger les exposants pour cet événement."
          />
        ) : null}
        {!exhibitorsPending && !exhibitorsError && exhibitors.length === 0 ? (
          <p className="text-sm text-muted-foreground" role="status">
            Aucun exposant actif n’est disponible. Créez d’abord un exposant dans l’onglet
            Exposants.
          </p>
        ) : null}
        <Select
          id="reservation-exhibitor"
          value={exhibitorId}
          disabled={exhibitorsPending || exhibitorsError || exhibitors.length === 0}
          onChange={(event) => setExhibitorId(event.target.value)}
        >
          <option value="">Sélectionner</option>
          {exhibitors.map((item) => (
            <option key={item.id} value={item.id}>
              {item.name}
            </option>
          ))}
        </Select>
        {hasMoreExhibitors ? (
          <Button
            type="button"
            variant="secondary"
            loading={isFetchingMoreExhibitors}
            disabled={isFetchingMoreExhibitors}
            onClick={onLoadMoreExhibitors}
          >
            Charger plus d’exposants
          </Button>
        ) : null}
        <label className="block text-sm font-medium" htmlFor="reservation-booth">
          Stand disponible
        </label>
        <Select
          id="reservation-booth"
          value={boothId}
          onChange={(event) => setBoothId(event.target.value)}
        >
          <option value="">Sélectionner</option>
          {availableBooths.map((item) => (
            <option key={item.id} value={item.id}>
              {item.code}
              {item.zone ? ` — ${item.zone}` : ''}
            </option>
          ))}
        </Select>
        <label className="block text-sm font-medium" htmlFor="reservation-price">
          Valeur EUR (optionnelle)
        </label>
        <Input
          id="reservation-price"
          value={priceAmount}
          onChange={(event) => setPriceAmount(event.target.value)}
        />
      </form>
    </Dialog>
  );
}

function BoothsTab({
  booths,
  eventId,
  isPending,
  isError,
  canManage,
  onCreate,
  onEdit,
  onDelete,
}: {
  booths: BoothView[];
  eventId: string;
  isPending: boolean;
  isError: boolean;
  canManage: boolean;
  onCreate: () => void;
  onEdit: (item: BoothView) => void;
  onDelete: (item: BoothView) => void;
}) {
  if (eventId.length === 0) {
    return (
      <Card className="p-5">
        <EmptyState
          title="Sélectionnez un événement"
          description="Les stands sont associés à un événement."
          icon={<Building2 className="size-5" />}
        />
      </Card>
    );
  }
  return (
    <Card className="p-5">
      <div className="mb-4 flex justify-end">
        {canManage ? (
          <Button icon={<Plus className="size-4" />} onClick={onCreate}>
            Créer un stand
          </Button>
        ) : null}
      </div>
      {isPending ? <PanelSkeleton label="Chargement des stands" /> : null}
      {isError ? (
        <ErrorState title="Stands indisponibles" message="Impossible de charger les stands." />
      ) : null}
      {!isPending && !isError && booths.length === 0 ? (
        <EmptyState
          title="Aucun stand"
          description="Aucun stand n’est enregistré pour cet événement."
          icon={<Building2 className="size-5" />}
        />
      ) : null}
      {!isPending && !isError && booths.length > 0 ? (
        <TableShell>
          <Table>
            <THead>
              <Tr>
                <Th>Code</Th>
                <Th>Zone</Th>
                <Th>Surface</Th>
                <Th>Statut</Th>
                <Th>Prix</Th>
                <Th className="text-right">Actions</Th>
              </Tr>
            </THead>
            <TBody>
              {booths.map((item) => (
                <Tr key={item.id}>
                  <Td className="font-medium">{item.code}</Td>
                  <Td>{item.zone ?? '—'}</Td>
                  <Td>{item.areaSqm === null ? '—' : `${item.areaSqm} m²`}</Td>
                  <Td>{item.status}</Td>
                  <Td>
                    {item.priceAmount === null ? 'N/A' : `${item.priceAmount} ${item.currency}`}
                  </Td>
                  <Td>
                    {canManage ? (
                      <div className="flex justify-end gap-2">
                        <Button
                          size="sm"
                          variant="secondary"
                          icon={<Pencil className="size-3.5" />}
                          onClick={() => onEdit(item)}
                        >
                          Modifier
                        </Button>
                        {item.status !== 'RESERVED' ? (
                          <Button
                            size="sm"
                            variant="danger-outline"
                            icon={<Trash2 className="size-3.5" />}
                            onClick={() => onDelete(item)}
                          >
                            Supprimer
                          </Button>
                        ) : null}
                      </div>
                    ) : null}
                  </Td>
                </Tr>
              ))}
            </TBody>
          </Table>
        </TableShell>
      ) : null}
    </Card>
  );
}

function ReservationsTab({
  reservations,
  exhibitors,
  booths,
  eventId,
  isPending,
  isError,
  canManage,
  onCreate,
  onRelease,
}: {
  reservations: BoothReservationView[];
  exhibitors: ExhibitorView[];
  booths: BoothView[];
  eventId: string;
  isPending: boolean;
  isError: boolean;
  canManage: boolean;
  onCreate: () => void;
  onRelease: (item: BoothReservationView) => void;
}) {
  const boothById = new Map(booths.map((item) => [item.id, item]));
  const exhibitorById = new Map(exhibitors.map((item) => [item.id, item]));
  if (eventId.length === 0) {
    return (
      <Card className="p-5">
        <EmptyState
          title="Sélectionnez un événement"
          description="Les réservations sont associées à un événement."
          icon={<Building2 className="size-5" />}
        />
      </Card>
    );
  }
  return (
    <Card className="p-5">
      <div className="mb-4 flex justify-end">
        {canManage ? (
          <Button icon={<Plus className="size-4" />} onClick={onCreate}>
            Créer une réservation
          </Button>
        ) : null}
      </div>
      {isPending ? <PanelSkeleton label="Chargement des réservations" /> : null}
      {isError ? (
        <ErrorState
          title="Réservations indisponibles"
          message="Impossible de charger les réservations."
        />
      ) : null}
      {!isPending && !isError && reservations.length === 0 ? (
        <EmptyState
          title="Aucune réservation"
          description="Aucune réservation n’est enregistrée pour cet événement."
        />
      ) : null}
      {!isPending && !isError && reservations.length > 0 ? (
        <TableShell>
          <Table>
            <THead>
              <Tr>
                <Th>Exposant</Th>
                <Th>Stand</Th>
                <Th>Statut</Th>
                <Th>Valeur</Th>
                <Th className="text-right">Actions</Th>
              </Tr>
            </THead>
            <TBody>
              {reservations.map((item) => (
                <Tr key={item.id}>
                  <Td>{exhibitorById.get(item.exhibitorId)?.name ?? item.exhibitorId}</Td>
                  <Td>{boothById.get(item.boothId)?.code ?? item.boothId}</Td>
                  <Td>{item.status}</Td>
                  <Td>
                    {item.priceAmount === null ? 'N/A' : `${item.priceAmount} ${item.currency}`}
                  </Td>
                  <Td>
                    {canManage && item.status === 'ACTIVE' ? (
                      <div className="flex justify-end">
                        <Button
                          size="sm"
                          variant="secondary"
                          icon={<Unlock className="size-3.5" />}
                          onClick={() => onRelease(item)}
                        >
                          Libérer
                        </Button>
                      </div>
                    ) : null}
                  </Td>
                </Tr>
              ))}
            </TBody>
          </Table>
        </TableShell>
      ) : null}
    </Card>
  );
}
