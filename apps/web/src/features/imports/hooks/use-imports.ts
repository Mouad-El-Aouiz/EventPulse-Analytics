import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { importsApi, type ImportsApi } from '../imports.api';
import type {
  ImportListQuery,
  ImportPreviewResult,
  ImportUploadFields,
  ImportView,
} from '../imports.types';
import { isActiveImportStatus } from '../imports.types';
import { importKeys } from '../imports.keys';

const PAGE_SIZE = 20;
const DETAIL_POLL_MS = 3_000;
const LIST_POLL_MS = 5_000;

export interface ImportPreviewInput {
  file: File;
  fields: ImportUploadFields;
}

export function useImportsQuery(
  organizationId: string,
  query: Omit<ImportListQuery, 'limit' | 'cursor'>,
  enabled: boolean,
  api: ImportsApi = importsApi,
) {
  const request: ImportListQuery = { ...query, limit: PAGE_SIZE };

  return useInfiniteQuery({
    queryKey: importKeys.list(organizationId, request),
    queryFn: ({ pageParam, signal }) =>
      api.listImports({ ...request, cursor: pageParam ?? undefined }, signal),
    initialPageParam: null as string | null,
    getNextPageParam: (lastPage) => lastPage.meta.nextCursor ?? undefined,
    enabled: organizationId.length > 0 && enabled,
    refetchInterval: (query) => {
      const hasActive = query.state.data?.pages.some((page) =>
        page.data.some((record) => isActiveImportStatus(record.status)),
      );

      return hasActive === true ? LIST_POLL_MS : false;
    },
  });
}

export function useImportQuery(
  organizationId: string,
  importId: string,
  enabled: boolean,
  api: ImportsApi = importsApi,
) {
  return useQuery({
    queryKey: importKeys.detail(organizationId, importId),
    queryFn: ({ signal }) => api.getImport(importId, signal),
    enabled: organizationId.length > 0 && enabled && importId.length > 0,
    refetchInterval: (query) =>
      query.state.data !== undefined && isActiveImportStatus(query.state.data.status)
        ? DETAIL_POLL_MS
        : false,
  });
}

export function usePreviewImportMutation(api: ImportsApi = importsApi) {
  return useMutation<ImportPreviewResult, unknown, ImportPreviewInput>({
    mutationFn: ({ file, fields }) => api.previewImport(file, fields),
  });
}

export function useCreateImportMutation(organizationId: string, api: ImportsApi = importsApi) {
  const queryClient = useQueryClient();

  return useMutation<ImportView, unknown, ImportPreviewInput>({
    mutationFn: ({ file, fields }) => api.createImport(file, fields),
    onSuccess: async (created) => {
      queryClient.setQueryData(importKeys.detail(organizationId, created.id), created);
      await queryClient.invalidateQueries({ queryKey: importKeys.lists(organizationId) });
    },
  });
}

export function useDownloadImportReportMutation(api: ImportsApi = importsApi) {
  return useMutation({
    mutationFn: (importId: string) => api.downloadErrorReport(importId),
  });
}

export { PAGE_SIZE };
