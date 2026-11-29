import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { reportsApi, type ReportsApi } from '../reports.api';
import type { CreateExportPayload, ExportListQuery, ExportView } from '../reports.types';
import { isActiveExportStatus } from '../reports.types';
import { reportKeys } from '../reports.keys';

const PAGE_SIZE = 20;
const DETAIL_POLL_MS = 3_000;
const LIST_POLL_MS = 5_000;

export function useReportCatalogQuery(
  organizationId: string,
  enabled: boolean,
  api: ReportsApi = reportsApi,
) {
  return useQuery({
    queryKey: reportKeys.catalog(organizationId),
    queryFn: ({ signal }) => api.fetchCatalog(signal),
    enabled: organizationId.length > 0 && enabled,
    staleTime: 5 * 60_000,
  });
}

export function useExportsQuery(
  organizationId: string,
  query: Omit<ExportListQuery, 'limit' | 'cursor'>,
  enabled: boolean,
  api: ReportsApi = reportsApi,
) {
  const request: ExportListQuery = { ...query, limit: PAGE_SIZE };

  return useInfiniteQuery({
    queryKey: reportKeys.list(organizationId, request),
    queryFn: ({ pageParam, signal }) =>
      api.listExports({ ...request, cursor: pageParam ?? undefined }, signal),
    initialPageParam: null as string | null,
    getNextPageParam: (lastPage) => lastPage.meta.nextCursor ?? undefined,
    enabled: organizationId.length > 0 && enabled,
    refetchInterval: (query) => {
      const hasActive = query.state.data?.pages.some((page) =>
        page.data.some((record) => isActiveExportStatus(record.status)),
      );

      return hasActive === true ? LIST_POLL_MS : false;
    },
  });
}

export function useExportQuery(
  organizationId: string,
  exportId: string,
  enabled: boolean,
  api: ReportsApi = reportsApi,
) {
  return useQuery({
    queryKey: reportKeys.detail(organizationId, exportId),
    queryFn: ({ signal }) => api.getExport(exportId, signal),
    enabled: organizationId.length > 0 && enabled && exportId.length > 0,
    refetchInterval: (query) =>
      query.state.data !== undefined && isActiveExportStatus(query.state.data.status)
        ? DETAIL_POLL_MS
        : false,
  });
}

export function useCreateExportMutation(organizationId: string, api: ReportsApi = reportsApi) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      payload,
      idempotencyKey,
    }: {
      payload: CreateExportPayload;
      idempotencyKey: string | undefined;
    }) => api.createExport(payload, idempotencyKey),
    onSuccess: async (created: ExportView) => {
      queryClient.setQueryData(reportKeys.detail(organizationId, created.id), created);
      await queryClient.invalidateQueries({ queryKey: reportKeys.lists(organizationId) });
    },
  });
}

export function useDownloadExportMutation(
  organizationId: string,
  exportId: string,
  api: ReportsApi = reportsApi,
) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () => api.downloadExport(exportId),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: reportKeys.detail(organizationId, exportId),
        }),
        queryClient.invalidateQueries({ queryKey: reportKeys.lists(organizationId) }),
      ]);
    },
  });
}

export { PAGE_SIZE };
