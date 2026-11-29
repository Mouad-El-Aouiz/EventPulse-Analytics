import { useSearchParams } from 'react-router-dom';
import { PageHeader } from '@/components/layout/page-header';
import { EventScopeRequired } from '@/components/domain/event-scope-required';
import { EventSelect } from '@/components/domain/event-select';
import { Tabs } from '@/components/ui/tabs';
import { useEventScope } from '@/hooks/use-event-scope';
import { useSessionStore } from '@/stores/session.store';
import { RefundsPanel } from '../components/refunds-panel';
import { TransactionsPanel } from '../components/transactions-panel';

type PaymentsTab = 'transactions' | 'refunds';

export function PaymentsPage() {
  const organizationId = useSessionStore((state) => state.activeOrganization?.id ?? '');
  const role = useSessionStore((state) => state.activeOrganization?.role ?? null);
  const isEventManager = role === 'EVENT_MANAGER';
  const [searchParams, setSearchParams] = useSearchParams();
  const { eventId, requiresEventSelection, setEventId } = useEventScope();
  const tab: PaymentsTab = searchParams.get('tab') === 'refunds' ? 'refunds' : 'transactions';

  function changeTab(next: string): void {
    const params = new URLSearchParams(searchParams);

    if (next === 'refunds') {
      params.set('tab', 'refunds');
    } else {
      params.delete('tab');
    }

    setSearchParams(params);
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Organisation / Finance"
        title="Paiements & remboursements"
        description="Consultez les transactions, mettez à jour les statuts manuels autorisés et enregistrez des remboursements sur les transactions payées."
      />

      {requiresEventSelection ? (
        <EventScopeRequired
          description="Votre rôle de responsable événement impose de sélectionner un événement pour consulter les paiements et remboursements."
          onSelect={setEventId}
        />
      ) : (
        <>
          <div className="rounded-xl border border-border bg-card p-4 shadow-sm">
            <EventSelect
              id="payments-event"
              label="Événement"
              value={eventId}
              allowAll={!isEventManager}
              allLabel="Tous les événements"
              onChange={setEventId}
              className="w-full sm:max-w-sm"
            />
          </div>

          <Tabs
            items={[
              { id: 'transactions', label: 'Transactions' },
              { id: 'refunds', label: 'Remboursements' },
            ]}
            value={tab}
            onChange={changeTab}
            label="Paiements et remboursements"
          >
            {tab === 'transactions' ? (
              <TransactionsPanel organizationId={organizationId} eventId={eventId} />
            ) : (
              <RefundsPanel organizationId={organizationId} eventId={eventId} />
            )}
          </Tabs>
        </>
      )}
    </div>
  );
}
