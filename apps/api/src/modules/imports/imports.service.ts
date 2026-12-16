import { createHash, randomUUID } from 'node:crypto';
import type { Event, Import } from '@prisma/client';
import { z } from 'zod';
import { ValidationError, type ValidationIssue } from '../../errors/validation-error.js';
import { recordAuditBestEffort } from '../../shared/audit/best-effort-audit.js';
import type { PrivateStorage } from '../../shared/storage/private-storage.js';
import { StorageObjectNotFoundError } from '../../shared/storage/private-storage.js';
import { buildSignedQuery, verifySignedUrlToken } from '../../shared/storage/signed-url.js';
import { cursorInvalidError, decodeCursor, encodeCursor } from '../../shared/http/cursor.js';
import { forbiddenError } from '../../shared/http/authorization.js';
import type { RequestMetadata } from '../../shared/http/request-context.js';
import type { AuditPort } from '../../shared/ports/audit.port.js';
import type { Clock } from '../../shared/ports/clock.port.js';
import type { Logger } from 'pino';
import type { ActorContext } from '../../shared/types/actor-context.js';
import { eventNotFoundError } from '../events/events.errors.js';
import type { Page } from '../events/events.service.js';
import { normalizeCsvText } from './csv.js';
import { decodeUtf8Csv, type ImportUpload } from './import-upload.js';
import { parseImportFile, type ParsedRow, type ParsedRows } from './import-parser.js';
import {
  importDuplicateError,
  importEventForbiddenError,
  importEventRequiredError,
  importFileInvalidError,
  importHeaderInvalidError,
  importNotFoundError,
  importQueueUnavailableError,
  importReportLinkInvalidError,
  importReportNotReadyError,
  importRowsLimitError,
} from './imports.errors.js';
import type { ImportsRepository } from './imports.repository.js';
import {
  importUploadFieldsSchema,
  type ImportListQuery,
  type SignedContentQuery,
} from './imports.schemas.js';
import {
  toImportView,
  type ImportPreviewError,
  type ImportPreviewResult,
  type ImportView,
} from './imports.types.js';

const EVENT_REQUIRED_TYPES = new Set(['REGISTRATIONS', 'CHECKINS', 'PAYMENTS']);
const PREVIEW_DUPLICATE_SAMPLE = 50;
const PREVIEW_ERROR_LIMIT = 100;
const PREVIEW_SAMPLE_ROWS = 5;
const PREVIEW_CELL_LIMIT = 200;
const ERROR_REPORT_RESOURCE = 'import-errors';

type ImportFields = z.infer<typeof importUploadFieldsSchema>;

export interface ImportsServiceOptions {
  repository: ImportsRepository;
  storage: PrivateStorage;
  audit: AuditPort;
  clock: Clock;
  logger: Logger;
  enqueueImport: (importId: string, organizationId: string) => Promise<void>;
  maxFileBytes: number;
  maxRows: number;
  schemaVersion: string;
}

function entityManagerScopeError(): never {
  throw forbiddenError();
}

function fieldsValidationError(error: z.ZodError): ValidationError {
  const issues: ValidationIssue[] = error.issues.map((issue) => ({
    path: ['body', ...issue.path.map(String)].join('.'),
    code: issue.code,
    message: 'Invalid value.',
  }));

  return new ValidationError(issues);
}

function isUniqueConstraintError(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code?: unknown }).code === 'P2002'
  );
}

export function importIdempotencyKey(
  type: string,
  organizationId: string,
  schemaVersion: string,
  normalizedContent: string,
): string {
  return createHash('sha256')
    .update(`${schemaVersion}\n${type}\n${organizationId}\n${normalizedContent}`)
    .digest('hex');
}

export class ImportsService {
  constructor(private readonly options: ImportsServiceOptions) { }

  async preview(actor: ActorContext, upload: ImportUpload): Promise<ImportPreviewResult> {
    const fields = this.parseFields(upload.fields);
    await this.authorize(actor, fields.type, fields.eventId);
    const text = decodeUtf8Csv(upload.data);
    const parsed = parseImportFile(
      fields.type,
      text,
      this.options.maxRows,
      this.options.clock.now(),
    );

    if (parsed.tooManyRows) {
      throw importRowsLimitError();
    }

    const duplicates = await this.detectDuplicates(
      actor.organizationId,
      fields.eventId ?? null,
      parsed.rows,
    );
    const errors: ImportPreviewError[] = [
      ...parsed.headerErrors.map((error) => ({ rowNumber: 0, ...error })),
    ];
    const validRows: number[] = [];

    for (const row of parsed.rows.rows) {
      if (row.result.ok) {
        validRows.push(row.rowNumber);
      } else {
        for (const error of row.result.errors) {
          errors.push({ rowNumber: row.rowNumber, ...error });
        }
      }
    }

    const sampleRows = parsed.rows.rows
      .filter((row) => row.result.ok)
      .slice(0, PREVIEW_SAMPLE_ROWS)
      .map((row) => ({
        rowNumber: row.rowNumber,
        values: Object.fromEntries(
          parsed.columns.map((column, index) => [
            column,
            (row.values[index] ?? '').slice(0, PREVIEW_CELL_LIMIT),
          ]),
        ),
      }));

    return {
      type: fields.type,
      delimiter: parsed.delimiter,
      columns: parsed.columns,
      totalRows: parsed.totalRows,
      validRows: validRows.length,
      invalidRows: parsed.totalRows - validRows.length,
      duplicateRows: validRows.filter((rowNumber) => duplicates.rows.has(rowNumber)).length,
      duplicateCheckLimited: duplicates.limited,
      headerErrors: parsed.headerErrors,
      errors: errors.slice(0, PREVIEW_ERROR_LIMIT),
      truncated: errors.length > PREVIEW_ERROR_LIMIT,
      sampleRows,
    };
  }

  async upload(
    actor: ActorContext,
    upload: ImportUpload,
    metadata: RequestMetadata,
  ): Promise<
    { created: true; import: ImportView } | { created: false; preview: ImportPreviewResult }
  > {
    const fields = this.parseFields(upload.fields);

    if (fields.dryRun === true) {
      return { created: false, preview: await this.preview(actor, upload) };
    }

    const event = await this.authorize(actor, fields.type, fields.eventId);
    const text = decodeUtf8Csv(upload.data);

    const parsed = parseImportFile(
      fields.type,
      text,
      this.options.maxRows,
      this.options.clock.now(),
    );

    if (parsed.headerErrors.length > 0) {
      throw importHeaderInvalidError();
    }

    if (parsed.tooManyRows) {
      throw importRowsLimitError();
    }

    if (text.trim().length === 0) {
      throw importFileInvalidError();
    }

    const normalized = normalizeCsvText(text);
    const idempotencyKey = importIdempotencyKey(
      fields.type,
      actor.organizationId,
      this.options.schemaVersion,
      normalized,
    );
    const existing = await this.options.repository.findByIdempotencyKey(
      actor.organizationId,
      idempotencyKey,
    );

    if (existing !== null) {
      throw importDuplicateError(existing.id);
    }

    const importId = randomUUID();
    const storageKey = `imports/${actor.organizationId}/${importId}/source`;

    await this.options.storage.put(storageKey, upload.data);

    let created: Import;

    try {
      created = await this.options.repository.create({
        organizationId: actor.organizationId,
        eventId: event?.id ?? null,
        type: fields.type,
        format: 'CSV',
        idempotencyKey,
        duplicateStrategy: fields.duplicateStrategy,
        originalFilename: upload.filename,
        storageKey,
        previewMetadata: {
          delimiter: parsed.delimiter,
          columns: parsed.columns,
          totalRows: parsed.totalRows,
        },
        createdByUserId: actor.userId,
      });
    } catch (error) {
      await this.options.storage.delete(storageKey).catch(() => undefined);

      if (isUniqueConstraintError(error)) {
        const duplicate = await this.options.repository.findByIdempotencyKey(
          actor.organizationId,
          idempotencyKey,
        );
        throw importDuplicateError(duplicate?.id ?? 'unknown');
      }

      throw error;
    }

    try {
      await this.options.enqueueImport(created.id, created.organizationId);
    } catch (error) {
      await this.options.storage.delete(storageKey).catch(() => undefined);
      await this.options.repository.delete(actor.organizationId, created.id).catch(() => undefined);
      await this.audit(actor, metadata, 'IMPORT_CREATION_FAILED', created.id, 'FAILURE', {
        type: fields.type,
      });
      this.options.logger.error(
        { importId: created.id, organizationId: actor.organizationId },
        'Failed to enqueue import job',
      );
      void error;
      throw importQueueUnavailableError();
    }

    await this.audit(actor, metadata, 'IMPORT_CREATED', created.id, 'SUCCESS', {
      type: created.type,
      eventId: created.eventId,
      duplicateStrategy: created.duplicateStrategy,
    });

    return { created: true, import: toImportView(created) };
  }

  async list(actor: ActorContext, query: ImportListQuery): Promise<Page<ImportView>> {
    if (actor.role === 'EVENT_MANAGER') {
      if (query.eventId === undefined) {
        throw importEventRequiredError();
      }

      await this.assertManagedEvent(actor, query.eventId);
    }

    const cursor = query.cursor === undefined ? null : decodeCursor(query.cursor);

    if (cursor !== null && Number.isNaN(new Date(cursor.value).getTime())) {
      throw cursorInvalidError();
    }

    const rows = await this.options.repository.list(actor.organizationId, {
      filters: {
        type: query.type,
        status: query.status,
        eventId: query.eventId,
      },
      limit: query.limit,
      cursor: cursor === null ? null : { value: new Date(cursor.value), id: cursor.id },
    });

    const hasMore = rows.length > query.limit;
    const page = hasMore ? rows.slice(0, query.limit) : rows;
    const last = page.at(-1);

    return {
      items: page.map(toImportView),
      nextCursor:
        hasMore && last !== undefined ? encodeCursor(last.createdAt.toISOString(), last.id) : null,
    };
  }

  async get(actor: ActorContext, importId: string): Promise<ImportView> {
    return toImportView(await this.getScopedImport(actor, importId));
  }

  async getErrorReportLocation(
    actor: ActorContext,
    importId: string,
    metadata: RequestMetadata,
  ): Promise<string> {
    const record = await this.getScopedImport(actor, importId);

    if (record.errorReportKey === null) {
      throw importReportNotReadyError();
    }

    await this.audit(actor, metadata, 'IMPORT_ERROR_REPORT_DOWNLOADED', record.id, 'SUCCESS', {
      type: record.type,
    });

    const query = buildSignedQuery(
      ERROR_REPORT_RESOURCE,
      record.id,
      this.options.clock.now(),
    );
    return `/api/v1/imports/${record.id}/errors/content?${query}`;
  }

  async readErrorReportContent(
    importId: string,
    query: SignedContentQuery,
    now: Date = this.options.clock.now(),
  ): Promise<{ buffer: Buffer; filename: string }> {
    const valid = verifySignedUrlToken(
      { resource: ERROR_REPORT_RESOURCE, id: importId, expiresAt: query.expires },
      query.signature,
      now,
    );

    if (!valid) {
      throw importReportLinkInvalidError();
    }

    const record = await this.options.repository.findByIdUnscoped(importId);

    if (record === null || record.errorReportKey === null) {
      throw importNotFoundError();
    }

    try {
      const buffer = await this.options.storage.getBuffer(record.errorReportKey);
      return { buffer, filename: `import-${record.id}-errors.csv` };
    } catch (error) {
      if (error instanceof StorageObjectNotFoundError) {
        throw importNotFoundError();
      }

      throw error;
    }
  }

  private parseFields(raw: Record<string, string>): ImportFields {
    const result = importUploadFieldsSchema.safeParse(raw);

    if (!result.success) {
      throw fieldsValidationError(result.error);
    }

    return result.data;
  }

  private async authorize(
    actor: ActorContext,
    type: ImportFields['type'],
    eventId: string | undefined,
  ): Promise<Event | null> {
    if (EVENT_REQUIRED_TYPES.has(type) && eventId === undefined) {
      throw importEventRequiredError();
    }

    if (eventId === undefined) {
      if (actor.role === 'EVENT_MANAGER') {
        throw importEventRequiredError();
      }

      return null;
    }

    const event = await this.options.repository.findEvent(actor.organizationId, eventId);

    if (event === null) {
      throw eventNotFoundError();
    }

    if (actor.role === 'EVENT_MANAGER') {
      if (event.managerMembershipId !== actor.membershipId) {
        throw importEventForbiddenError();
      }
    }

    return event;
  }

  private async assertManagedEvent(actor: ActorContext, eventId: string): Promise<void> {
    const event = await this.options.repository.findEvent(actor.organizationId, eventId);

    if (event === null) {
      throw eventNotFoundError();
    }

    if (event.managerMembershipId !== actor.membershipId) {
      throw importEventForbiddenError();
    }
  }

  private async getScopedImport(actor: ActorContext, importId: string): Promise<Import> {
    const record = await this.options.repository.findById(actor.organizationId, importId);

    if (record === null) {
      throw importNotFoundError();
    }

    if (actor.role === 'EVENT_MANAGER') {
      if (record.eventId === null) {
        entityManagerScopeError();
      }

      const event = await this.options.repository.findEvent(actor.organizationId, record.eventId);

      if (event === null || event.managerMembershipId !== actor.membershipId) {
        entityManagerScopeError();
      }
    }

    return record;
  }

  private async detectDuplicates(
    organizationId: string,
    eventId: string | null,
    parsed: ParsedRows,
  ): Promise<{ rows: Set<number>; limited: boolean }> {
    const duplicates = new Set<number>();
    const validCount = parsed.rows.reduce((count, row) => count + (row.result.ok ? 1 : 0), 0);
    const limited = validCount > PREVIEW_DUPLICATE_SAMPLE;
    const takeSample = <T>(rows: ParsedRow<T>[]): ParsedRow<T>[] =>
      rows.filter((row) => row.result.ok).slice(0, PREVIEW_DUPLICATE_SAMPLE);
    const seen = new Set<string>();

    if (parsed.type === 'PARTICIPANTS') {
      const sample = takeSample(parsed.rows);
      const emails = sample.flatMap((row) => (row.result.ok ? [row.result.value.email] : []));
      const existing = await this.options.repository.findParticipantsByEmails(
        organizationId,
        emails,
      );
      const existingEmails = new Set(existing.map((item) => item.email.toLowerCase()));

      for (const row of sample) {
        if (!row.result.ok) {
          continue;
        }

        const email = row.result.value.email;

        if (existingEmails.has(email) || seen.has(email)) {
          duplicates.add(row.rowNumber);
        }

        seen.add(email);
      }

      return { rows: duplicates, limited };
    }

    if (parsed.type === 'PAYMENTS') {
      const sample = takeSample(parsed.rows);
      const registrationIds = sample.flatMap((row) =>
        row.result.ok && row.result.value.type === 'TICKET' && row.result.value.registrationId
          ? [row.result.value.registrationId]
          : [],
      );
      const emails = sample.flatMap((row) =>
        row.result.ok && row.result.value.email !== undefined ? [row.result.value.email] : [],
      );
      const boothIds = sample.flatMap((row) =>
        row.result.ok && row.result.value.boothReservationId !== undefined
          ? [row.result.value.boothReservationId]
          : [],
      );
      const participants = await this.options.repository.findParticipantsByEmails(
        organizationId,
        emails,
      );
      const registrationsByEmail = new Map<string, string[]>();

      if (eventId !== null) {
        const registrations = await this.options.repository.findRegistrationsByEmails(
          organizationId,
          eventId,
          emails,
        );

        for (const registration of registrations) {
          const key = registration.participant.email.toLowerCase();
          const current = registrationsByEmail.get(key) ?? [];
          current.push(registration.participantId);
          registrationsByEmail.set(key, current);
        }
      }

      const participantIdByEmail = new Map(
        participants.map((item) => [item.email.toLowerCase(), item.id]),
      );
      const ticketTransactions =
        await this.options.repository.findTicketTransactionsForRegistrations(
          organizationId,
          registrationIds,
        );
      const paidRegistrationIds = new Set(
        ticketTransactions.flatMap((item) =>
          item.registrationId === null ? [] : [item.registrationId],
        ),
      );
      const boothTransactions = await this.options.repository.findBoothTransactionsForReservations(
        organizationId,
        boothIds,
      );
      const paidBoothIds = new Set(
        boothTransactions.flatMap((item) =>
          item.boothReservationId === null ? [] : [item.boothReservationId],
        ),
      );

      for (const row of sample) {
        if (!row.result.ok) {
          continue;
        }

        const value = row.result.value;
        const reference =
          value.registrationId ?? `${value.email ?? ''}:${value.boothReservationId ?? ''}`;

        if (value.boothReservationId !== undefined && paidBoothIds.has(value.boothReservationId)) {
          duplicates.add(row.rowNumber);
          continue;
        }

        if (value.registrationId !== undefined && paidRegistrationIds.has(value.registrationId)) {
          duplicates.add(row.rowNumber);
          continue;
        }

        if (value.registrationId === undefined && value.email !== undefined) {
          const participantId = participantIdByEmail.get(value.email);
          const registrationIdsForEmail =
            participantId === undefined ? [] : (registrationsByEmail.get(value.email) ?? []);
          const relevant = registrationIdsForEmail.filter((id) => id === participantId);

          if (relevant.length === 1 && paidRegistrationIds.has(relevant[0] as string)) {
            duplicates.add(row.rowNumber);
            continue;
          }
        }

        if (seen.has(reference)) {
          duplicates.add(row.rowNumber);
        }

        seen.add(reference);
      }

      return { rows: duplicates, limited };
    }

    if (parsed.type === 'REGISTRATIONS') {
      const sample = takeSample(parsed.rows);
      const emails = sample.flatMap((row) => (row.result.ok ? [row.result.value.email] : []));
      const registrations =
        eventId === null
          ? []
          : await this.options.repository.findRegistrationsByEmails(
            organizationId,
            eventId,
            emails,
          );
      const registeredEmails = new Set(
        registrations.map((item) => item.participant.email.toLowerCase()),
      );

      for (const row of sample) {
        if (!row.result.ok) {
          continue;
        }

        const email = row.result.value.email;

        if (registeredEmails.has(email) || seen.has(email)) {
          duplicates.add(row.rowNumber);
        }

        seen.add(email);
      }

      return { rows: duplicates, limited };
    }

    if (eventId === null) {
      return { rows: duplicates, limited };
    }

    const sample = takeSample(parsed.rows);
    const emails = sample.flatMap((row) => (row.result.ok ? [row.result.value.email] : []));
    const participants = await this.options.repository.findParticipantsByEmails(
      organizationId,
      emails,
    );
    const participantIdByEmail = new Map(
      participants.map((item) => [item.email.toLowerCase(), item.id]),
    );
    const participantIds: string[] = [];

    for (const row of sample) {
      if (!row.result.ok) {
        continue;
      }

      const participantId = participantIdByEmail.get(row.result.value.email);

      if (participantId !== undefined) {
        participantIds.push(participantId);
      }
    }

    const checkedParticipantIds = new Set(
      await this.options.repository.findValidCheckInParticipantIds(
        organizationId,
        eventId,
        participantIds,
      ),
    );

    for (const row of sample) {
      if (!row.result.ok) {
        continue;
      }

      const email = row.result.value.email;
      const participantId = participantIdByEmail.get(email);

      if (
        (participantId !== undefined && checkedParticipantIds.has(participantId)) ||
        seen.has(email)
      ) {
        duplicates.add(row.rowNumber);
      }

      seen.add(email);
    }

    return { rows: duplicates, limited };
  }

  private async audit(
    actor: ActorContext,
    metadata: RequestMetadata,
    actionType: string,
    resourceId: string,
    result: 'SUCCESS' | 'FAILURE',
    extra: Record<string, unknown>,
  ): Promise<void> {
    await recordAuditBestEffort(this.options.audit, this.options.logger, {
      organizationId: actor.organizationId,
      actorUserId: actor.userId,
      category: 'INGESTION',
      actionType,
      resourceType: 'import',
      resourceId,
      result,
      metadata: extra,
      ipAddress: metadata.ipAddress,
      userAgent: metadata.userAgent,
    });
  }
}
