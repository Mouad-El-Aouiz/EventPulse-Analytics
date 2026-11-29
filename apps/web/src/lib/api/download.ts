import { apiClient } from './client';

export function saveBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.rel = 'noopener';
  document.body.append(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export async function downloadFile(path: string, fallbackFilename: string): Promise<string> {
  const result = await apiClient.download(path);
  const filename = result.filename ?? fallbackFilename;
  saveBlob(result.blob, filename);

  return filename;
}

export function filenameFromDisposition(value: string | null): string | null {
  if (value === null) {
    return null;
  }

  return /filename="([^"]+)"/i.exec(value)?.[1] ?? null;
}
