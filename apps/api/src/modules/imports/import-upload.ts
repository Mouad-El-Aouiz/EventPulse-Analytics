import { basename } from 'node:path';
import Busboy from 'busboy';
import type { Request } from 'express';
import {
  importFieldMissingError,
  importFileInvalidError,
  importFileTooLargeError,
  importUnsupportedFormatError,
  importUnsupportedMediaTypeError,
} from './imports.errors.js';

export interface ImportUpload {
  fields: Record<string, string>;
  filename: string;
  contentType: string;
  data: Buffer;
}

const ACCEPTED_MIME_TYPES = new Set([
  'text/csv',
  'application/csv',
  'text/plain',
  'application/octet-stream',
  'application/vnd.ms-excel',
]);

const REJECTED_EXTENSIONS = new Set(['.xlsx', '.xls', '.xlsm']);
const MAX_FILENAME_LENGTH = 255;
const MAX_FIELD_COUNT = 10;
const MAX_FIELD_SIZE = 1024;
const MAX_PARTS = 12;

function isMultipart(req: Request): boolean {
  return (req.headers['content-type'] ?? '').toLowerCase().startsWith('multipart/form-data');
}

function extensionOf(filename: string): string {
  const index = filename.lastIndexOf('.');
  return index === -1 ? '' : filename.slice(index).toLowerCase();
}

function sanitizeFilename(value: string): string {
  const base = basename(value.replace(/\\/g, '/')).trim();
  return base.length === 0 ? 'upload.csv' : base.slice(0, MAX_FILENAME_LENGTH);
}

// Reads a single CSV part into a bounded in-memory buffer. The body is never
// written to a shared temp directory and never forwarded to the queue.
export async function readImportUpload(req: Request, maxBytes: number): Promise<ImportUpload> {
  if (!isMultipart(req)) {
    throw importUnsupportedMediaTypeError();
  }

  let busboy: Busboy.Busboy;

  try {
    busboy = Busboy({
      headers: req.headers,
      limits: {
        fileSize: maxBytes,
        files: 1,
        fields: MAX_FIELD_COUNT,
        fieldSize: MAX_FIELD_SIZE,
        parts: MAX_PARTS,
      },
    });
  } catch {
    throw importUnsupportedMediaTypeError();
  }

  return new Promise<ImportUpload>((resolve, reject) => {
    const fields: Record<string, string> = {};
    const chunks: Buffer[] = [];
    let filename: string | null = null;
    let contentType: string | null = null;
    let failure: Error | null = null;
    let tooLarge = false;
    let sawFile = false;

    const fail = (error: Error): void => {
      failure ??= error;
    };

    busboy.on('field', (name, value) => {
      if (failure === null && Object.keys(fields).length < MAX_FIELD_COUNT) {
        fields[name] = value;
      }
    });

    busboy.on('file', (name, stream, info) => {
      if (name !== 'file' || sawFile) {
        failure ??= importFieldMissingError();
        stream.resume();
        return;
      }

      sawFile = true;
      filename = sanitizeFilename(info.filename ?? 'upload.csv');
      contentType = (info.mimeType ?? '').toLowerCase();

      if (REJECTED_EXTENSIONS.has(extensionOf(filename))) {
        fail(importUnsupportedFormatError());
      } else if (extensionOf(filename) !== '.csv') {
        fail(importUnsupportedFormatError());
      } else if (!ACCEPTED_MIME_TYPES.has(contentType)) {
        fail(importUnsupportedMediaTypeError());
      }

      stream.on('limit', () => {
        tooLarge = true;
      });

      stream.on('data', (chunk: Buffer) => {
        if (!tooLarge && failure === null) {
          chunks.push(chunk);
        }
      });
    });

    busboy.on('filesLimit', () => {
      fail(importFieldMissingError());
    });

    busboy.on('partsLimit', () => {
      fail(importFieldMissingError());
    });

    busboy.on('fieldsLimit', () => {
      fail(importFieldMissingError());
    });

    busboy.on('error', () => {
      fail(importFileInvalidError());
    });

    req.on('aborted', () => {
      fail(importFileInvalidError());
    });

    busboy.on('close', () => {
      if (tooLarge) {
        reject(importFileTooLargeError());
        return;
      }

      if (failure !== null) {
        reject(failure);
        return;
      }

      if (!sawFile || filename === null || contentType === null) {
        reject(importFieldMissingError());
        return;
      }

      const data = Buffer.concat(chunks);

      if (data.length === 0) {
        reject(importFileInvalidError());
        return;
      }

      resolve({ fields, filename, contentType, data });
    });

    req.pipe(busboy);
  });
}

export function decodeUtf8Csv(data: Buffer): string {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(data);
  } catch {
    throw importFileInvalidError();
  }
}
