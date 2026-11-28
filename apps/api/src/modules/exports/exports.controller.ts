import type { RequestHandler } from 'express';
import { ValidationError } from '../../errors/validation-error.js';
import { paginatedResponse, singleResponse } from '../../http/responses.js';
import { requestMetadata, requireActor } from '../../shared/http/request-context.js';
import type { ExportsService } from './exports.service.js';
import {
  idempotencyKeySchema,
  type CreateExportBody,
  type ExportListQuery,
  type ExportParams,
  type ExportSignedQuery,
} from './exports.schemas.js';
import { REPORT_CATALOG } from './exports.types.js';

function parseIdempotencyKey(value: string | undefined): string | undefined {
  if (value === undefined || value.trim().length === 0) {
    return undefined;
  }

  const result = idempotencyKeySchema.safeParse(value.trim());

  if (!result.success) {
    throw new ValidationError([
      {
        path: 'header.Idempotency-Key',
        code: 'custom',
        message: 'Invalid value.',
      },
    ]);
  }

  return result.data;
}

export class ExportsController {
  constructor(private readonly service: ExportsService) {}

  readonly catalog: RequestHandler = (_req, res) => {
    res.status(200).json(singleResponse(REPORT_CATALOG));
  };

  readonly createExport: RequestHandler = async (req, res) => {
    const body = req.body as CreateExportBody;
    const result = await this.service.create(
      requireActor(req),
      body,
      parseIdempotencyKey(req.get('Idempotency-Key')),
      requestMetadata(req),
    );

    if (!result.created) {
      res.status(200).json(singleResponse(result.export));
      return;
    }

    res
      .status(202)
      .location(`/api/v1/exports/${result.export.id}`)
      .json(singleResponse(result.export));
  };

  readonly listExports: RequestHandler = async (req, res) => {
    const query = req.query as unknown as ExportListQuery;
    const page = await this.service.list(requireActor(req), query);

    res
      .status(200)
      .json(paginatedResponse(page.items, { limit: query.limit, nextCursor: page.nextCursor }));
  };

  readonly getExport: RequestHandler = async (req, res) => {
    const { exportId } = req.params as ExportParams;
    const record = await this.service.get(requireActor(req), exportId);

    res.status(200).json(singleResponse(record));
  };

  readonly downloadExport: RequestHandler = async (req, res) => {
    const { exportId } = req.params as ExportParams;
    const location = await this.service.getDownloadLocation(
      requireActor(req),
      exportId,
      requestMetadata(req),
    );

    res.redirect(302, location);
  };

  readonly readExportContent: RequestHandler = async (req, res) => {
    const { exportId } = req.params as ExportParams;
    const query = req.query as unknown as ExportSignedQuery;
    const { buffer, contentType, filename } = await this.service.readContent(exportId, query);

    res.setHeader('Content-Type', contentType);
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).send(buffer);
  };
}
