import { AlertTriangle, CheckCircle2, FileSpreadsheet, Upload } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Table, TableShell, TBody, Td, Th, THead, Tr } from '@/components/ui/table';
import { IMPORT_TYPE_LABELS } from '@/lib/labels';
import type { ImportPreviewResult } from '../imports.types';
import { DELIMITER_LABELS } from '../utils/import-values';

function SummaryValue({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-lg border border-border bg-background px-3 py-2">
      <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</dt>
      <dd className="mt-1 text-lg font-semibold text-foreground">{value}</dd>
    </div>
  );
}

export function ImportPreviewPanel({
  preview,
  onConfirm,
  isSubmitting = false,
}: {
  preview: ImportPreviewResult;
  onConfirm?: () => void;
  isSubmitting?: boolean;
}) {
  const hasHeaderErrors = preview.headerErrors.length > 0;

  return (
    <section
      aria-labelledby="import-preview-title"
      className="rounded-xl border border-border bg-card p-5 shadow-sm"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-brand-100 text-brand-700">
            <FileSpreadsheet aria-hidden="true" className="size-4" />
          </span>
          <div>
            <h2 id="import-preview-title" className="text-base font-semibold text-foreground">
              Aperçu de l’import {IMPORT_TYPE_LABELS[preview.type]}
            </h2>
            <p className="mt-1 text-sm leading-5 text-muted-foreground">
              Analyse réalisée par le serveur sur le fichier envoyé. Aucun enregistrement n’a encore
              été créé.
            </p>
          </div>
        </div>
        <p className="text-xs text-muted-foreground">
          Délimiteur détecté : {DELIMITER_LABELS[preview.delimiter]}
        </p>
      </div>

      <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <SummaryValue label="Lignes" value={preview.totalRows} />
        <SummaryValue label="Valides" value={preview.validRows} />
        <SummaryValue label="Invalides" value={preview.invalidRows} />
        <SummaryValue label="Doublons" value={preview.duplicateRows} />
      </dl>

      {preview.duplicateCheckLimited ? (
        <p className="mt-3 rounded-md border border-warning-border bg-warning-soft px-3 py-2 text-xs leading-5 text-warning">
          La détection de doublons est limitée aux 50 premières lignes valides. Le traitement
          définitif appliquera la stratégie de doublons choisie à toutes les lignes.
        </p>
      ) : null}

      {hasHeaderErrors ? (
        <div className="mt-4 rounded-md border border-danger-border bg-danger-soft p-3">
          <p className="flex items-center gap-2 text-sm font-medium text-danger">
            <AlertTriangle aria-hidden="true" className="size-4 shrink-0" />
            En-tête invalide : l’import ne peut pas être lancé en l’état.
          </p>
          <ul className="mt-2 space-y-1 text-xs leading-5 text-danger">
            {preview.headerErrors.map((error, index) => (
              <li key={`${error.column}-${error.code}-${index}`}>
                <span className="font-mono">{error.column}</span> — {error.code}
                {error.message.length === 0 ? '' : ` : ${error.message}`}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {preview.errors.length > 0 ? (
        <div className="mt-4">
          <h3 className="text-sm font-semibold text-foreground">Erreurs détectées</h3>
          <p className="mt-1 text-xs text-muted-foreground">
            {preview.truncated
              ? 'Liste limitée aux 100 premières erreurs retournées par le serveur.'
              : `${preview.errors.length} erreur${preview.errors.length > 1 ? 's' : ''} retournée${preview.errors.length > 1 ? 's' : ''} par le serveur.`}
          </p>
          <TableShell className="mt-2 rounded-lg border border-border">
            <Table className="min-w-[560px]">
              <caption className="sr-only">Erreurs de validation détectées dans l’aperçu</caption>
              <THead>
                <Tr>
                  <Th>Ligne</Th>
                  <Th>Colonne</Th>
                  <Th>Code</Th>
                  <Th>Message</Th>
                </Tr>
              </THead>
              <TBody>
                {preview.errors.map((error, index) => (
                  <Tr key={`${error.rowNumber}-${error.column}-${error.code}-${index}`}>
                    <Td className="font-mono">{error.rowNumber}</Td>
                    <Td className="font-mono">{error.column}</Td>
                    <Td className="font-mono text-xs">{error.code}</Td>
                    <Td>{error.message}</Td>
                  </Tr>
                ))}
              </TBody>
            </Table>
          </TableShell>
        </div>
      ) : preview.headerErrors.length === 0 ? (
        <p className="mt-4 flex items-center gap-2 text-sm text-success">
          <CheckCircle2 aria-hidden="true" className="size-4" />
          Aucune erreur de ligne détectée dans cet aperçu.
        </p>
      ) : null}

      {preview.sampleRows.length > 0 ? (
        <div className="mt-4">
          <h3 className="text-sm font-semibold text-foreground">Exemples de lignes valides</h3>
          <TableShell className="mt-2 rounded-lg border border-border">
            <Table className="min-w-[640px]">
              <caption className="sr-only">Exemples de lignes valides du fichier</caption>
              <THead>
                <Tr>
                  <Th>Ligne</Th>
                  {preview.columns.map((column) => (
                    <Th key={column} className="font-mono">
                      {column}
                    </Th>
                  ))}
                </Tr>
              </THead>
              <TBody>
                {preview.sampleRows.map((row) => (
                  <Tr key={row.rowNumber}>
                    <Td className="font-mono">{row.rowNumber}</Td>
                    {preview.columns.map((column) => (
                      <Td key={column}>{row.values[column] ?? ''}</Td>
                    ))}
                  </Tr>
                ))}
              </TBody>
            </Table>
          </TableShell>
        </div>
      ) : null}

      {onConfirm === undefined ? null : (
        <div className="mt-5 flex flex-col gap-3 border-t border-border pt-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs leading-5 text-muted-foreground">
            La confirmation crée un import asynchrone. Vous pourrez suivre son avancement et
            télécharger le rapport d’erreurs depuis sa fiche.
          </p>
          <Button
            type="button"
            onClick={onConfirm}
            loading={isSubmitting}
            disabled={preview.headerErrors.length > 0 || preview.totalRows === 0}
            icon={<Upload className="size-4" />}
          >
            Confirmer l’import
          </Button>
        </div>
      )}
    </section>
  );
}
