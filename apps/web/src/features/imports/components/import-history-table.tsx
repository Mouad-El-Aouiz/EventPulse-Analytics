import { Loader2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { ImportStatusBadge } from '@/components/domain/status-badges';
import { Table, TableShell, TBody, Td, Th, THead, Tr } from '@/components/ui/table';
import { formatDateTime } from '@/lib/format/dates';
import { DUPLICATE_STRATEGY_LABELS, IMPORT_TYPE_LABELS } from '@/lib/labels';
import type { ImportView } from '../imports.types';
import { isActiveImportStatus } from '../imports.types';

export function ImportHistoryTable({
  imports,
  eventNames,
}: {
  imports: ImportView[];
  eventNames: ReadonlyMap<string, string>;
}) {
  return (
    <TableShell>
      <Table>
        <caption className="sr-only">Historique des imports</caption>
        <THead>
          <Tr>
            <Th>Fichier</Th>
            <Th>Type</Th>
            <Th>Événement</Th>
            <Th>Statut</Th>
            <Th>Lignes</Th>
            <Th>Résultat</Th>
            <Th>Créé le</Th>
            <Th className="text-right">Action</Th>
          </Tr>
        </THead>
        <TBody>
          {imports.map((record) => (
            <Tr key={record.id}>
              <Td>
                <span className="font-medium">{record.originalFilename}</span>
                <span className="block text-xs text-muted-foreground">
                  {DUPLICATE_STRATEGY_LABELS[record.duplicateStrategy]}
                </span>
              </Td>
              <Td>{IMPORT_TYPE_LABELS[record.type]}</Td>
              <Td>
                {record.eventId === null
                  ? 'Global'
                  : (eventNames.get(record.eventId) ?? record.eventId)}
              </Td>
              <Td>
                <span className="inline-flex items-center gap-2">
                  <ImportStatusBadge status={record.status} />
                  {isActiveImportStatus(record.status) ? (
                    <Loader2
                      aria-label="Traitement en cours"
                      className="size-3.5 animate-spin text-muted-foreground motion-reduce:animate-none"
                    />
                  ) : null}
                </span>
              </Td>
              <Td className="whitespace-nowrap">
                {record.totalRows === 0 ? '—' : record.totalRows}
              </Td>
              <Td className="whitespace-nowrap">
                {record.status === 'COMPLETED'
                  ? `${record.successRows} réussies · ${record.errorRows} erreurs`
                  : '—'}
              </Td>
              <Td className="whitespace-nowrap">{formatDateTime(record.createdAt)}</Td>
              <Td className="text-right">
                <Link
                  to={`/ingestion/${record.id}`}
                  className="text-sm font-medium text-brand-700 underline-offset-4 hover:underline"
                >
                  Consulter
                </Link>
              </Td>
            </Tr>
          ))}
        </TBody>
      </Table>
    </TableShell>
  );
}
