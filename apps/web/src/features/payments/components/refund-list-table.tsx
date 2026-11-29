import { Link } from 'react-router-dom';
import { Table, TableShell, TBody, Td, Th, THead, Tr } from '@/components/ui/table';
import { formatDateTime } from '@/lib/format/dates';
import { formatCurrency } from '@/lib/format/money';
import { TRANSACTION_TYPE_LABELS } from '@/lib/labels';
import type { RefundView } from '../refunds.types';

export function RefundListTable({ refunds }: { refunds: RefundView[] }) {
  return (
    <TableShell>
      <Table className="min-w-[860px]">
        <THead>
          <tr>
            <Th>Remboursé le</Th>
            <Th>Événement</Th>
            <Th>Transaction</Th>
            <Th>Montant</Th>
            <Th>Motif</Th>
            <Th className="text-right">Actions</Th>
          </tr>
        </THead>
        <TBody>
          {refunds.map((refund) => (
            <Tr key={refund.id}>
              <Td className="text-xs text-muted-foreground">{formatDateTime(refund.refundedAt)}</Td>
              <Td>
                <Link
                  to={`/events/${refund.transaction.event.id}`}
                  className="font-medium text-foreground underline-offset-4 hover:text-brand-700 hover:underline"
                >
                  {refund.transaction.event.name}
                </Link>
              </Td>
              <Td>
                <Link
                  to={`/payments/${refund.transaction.id}`}
                  className="font-medium text-brand-700 underline-offset-4 hover:underline"
                >
                  {TRANSACTION_TYPE_LABELS[refund.transaction.type]}
                </Link>
                <div className="text-xs text-muted-foreground">
                  {formatCurrency(refund.transaction.amount)}
                </div>
              </Td>
              <Td className="font-medium">{formatCurrency(refund.amount)}</Td>
              <Td
                className="max-w-56 truncate text-xs text-muted-foreground"
                title={refund.reason ?? undefined}
              >
                {refund.reason ?? '—'}
              </Td>
              <Td>
                <div className="flex justify-end">
                  <Link
                    to={`/payments/refunds/${refund.id}`}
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
