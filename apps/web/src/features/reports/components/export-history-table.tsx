import { Loader2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { ExportStatusBadge } from '@/components/domain/status-badges';
import { Table, TableShell, TBody, Td, Th, THead, Tr } from '@/components/ui/table';
import { formatDateTime, formatFileSize } from '@/lib/format/dates';
import { EXPORT_FORMAT_LABELS, REPORT_TYPE_LABELS } from '@/lib/labels';
import type { ExportView } from '../reports.types';
import { isActiveExportStatus } from '../reports.types';

export function ExportHistoryTable({ exports }: { exports: ExportView[] }) {
  return (
    <TableShell>
      <Table>
        <caption className="sr-only">Historique des exports demandés</caption>
        <THead>
          <Tr>
            <Th>Rapport</Th>
            <Th>Format</Th>
            <Th>Statut</Th>
            <Th>Demandé le</Th>
            <Th>Taille</Th>
            <Th>Expire le</Th>
            <Th className="text-right">Action</Th>
          </Tr>
        </THead>
        <TBody>
          {exports.map((record) => (
            <Tr key={record.id}>
              <Td>
                <span className="font-medium">{REPORT_TYPE_LABELS[record.reportType]}</span>
                {record.pseudonymized ? (
                  <span className="block text-xs text-muted-foreground">
                    Données pseudonymisées
                  </span>
                ) : null}
              </Td>
              <Td>{EXPORT_FORMAT_LABELS[record.format]}</Td>
              <Td>
                <span className="inline-flex items-center gap-2">
                  <ExportStatusBadge status={record.status} />
                  {isActiveExportStatus(record.status) ? (
                    <Loader2
                      aria-label="Génération en cours"
                      className="size-3.5 animate-spin text-muted-foreground motion-reduce:animate-none"
                    />
                  ) : null}
                </span>
              </Td>
              <Td className="whitespace-nowrap">{formatDateTime(record.createdAt)}</Td>
              <Td className="whitespace-nowrap">{formatFileSize(record.fileSizeBytes)}</Td>
              <Td className="whitespace-nowrap">
                {record.expiresAt === null ? '—' : formatDateTime(record.expiresAt)}
              </Td>
              <Td className="text-right">
                <Link
                  to={`/reports/${record.id}`}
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
