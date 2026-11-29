import { Link } from 'react-router-dom';
import { TransactionStatusBadge } from '@/components/domain/status-badges';
import { Table, TableShell, TBody, Td, Th, THead, Tr } from '@/components/ui/table';
import { formatDateTime } from '@/lib/format/dates';
import { formatCurrency } from '@/lib/format/money';
import { TRANSACTION_TYPE_LABELS } from '@/lib/labels';
import type { TransactionView } from '../transactions.types';

export function TransactionListTable({ transactions }: { transactions: TransactionView[] }) {
  return (
    <TableShell>
      <Table className="min-w-[980px]">
        <THead>
          <tr>
            <Th>Créée le</Th>
            <Th>Événement</Th>
            <Th>Type</Th>
            <Th>Montant</Th>
            <Th>Statut</Th>
            <Th>Référence</Th>
            <Th className="text-right">Actions</Th>
          </tr>
        </THead>
        <TBody>
          {transactions.map((transaction) => (
            <Tr key={transaction.id}>
              <Td className="text-xs text-muted-foreground">
                <div>{formatDateTime(transaction.createdAt)}</div>
                {transaction.paidAt === null ? null : (
                  <div>Payée le {formatDateTime(transaction.paidAt)}</div>
                )}
              </Td>
              <Td>
                <Link
                  to={`/events/${transaction.event.id}`}
                  className="font-medium text-foreground underline-offset-4 hover:text-brand-700 hover:underline"
                >
                  {transaction.event.name}
                </Link>
              </Td>
              <Td>{TRANSACTION_TYPE_LABELS[transaction.type]}</Td>
              <Td className="font-medium">{formatCurrency(transaction.amount)}</Td>
              <Td>
                <TransactionStatusBadge status={transaction.status} />
              </Td>
              <Td className="text-xs text-muted-foreground">
                {transaction.registration === null ? null : (
                  <Link
                    to={`/registrations/${transaction.registration.id}`}
                    className="font-medium text-brand-700 underline-offset-4 hover:underline"
                  >
                    Inscription
                  </Link>
                )}
                {transaction.boothReservation === null ? null : (
                  <span title={transaction.boothReservation.id}>Réservation stand</span>
                )}
                {transaction.registration === null && transaction.boothReservation === null
                  ? '—'
                  : null}
              </Td>
              <Td>
                <div className="flex justify-end">
                  <Link
                    to={`/payments/${transaction.id}`}
                    className="text-sm font-medium text-brand-700 underline-offset-4 hover:underline"
                  >
                    Consulter
                  </Link>
                </div>
              </Td>
            </Tr>
          ))}
        </TBody>
      </Table>
    </TableShell>
  );
}
