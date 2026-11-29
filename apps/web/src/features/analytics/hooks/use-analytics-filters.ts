import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  buildOverviewSearchParams,
  readOverviewFilters,
  type PresetDays,
} from '@/features/overview/utils/overview-filters';
import {
  readAnalyticsScope,
  toAnalyticsQuery,
  writeAnalyticsScope,
} from '../utils/analytics-filters';
import type { AnalyticsScope } from '../analytics.types';

export function useAnalyticsFilters() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [anchor] = useState(() => new Date());

  const filters = useMemo(() => readOverviewFilters(searchParams, anchor), [searchParams, anchor]);
  const scope = useMemo(() => readAnalyticsScope(searchParams), [searchParams]);
  const query = useMemo(() => toAnalyticsQuery(filters, scope), [filters, scope]);

  function setPreset(days: PresetDays): void {
    setSearchParams(
      buildOverviewSearchParams(searchParams, { kind: 'preset', days }, filters.comparePrevious),
    );
  }

  function setCustomRange(from: string, to: string): void {
    setSearchParams(
      buildOverviewSearchParams(
        searchParams,
        { kind: 'custom', from, to },
        filters.comparePrevious,
      ),
    );
  }

  function setComparePrevious(checked: boolean): void {
    setSearchParams(buildOverviewSearchParams(searchParams, filters.selection, checked));
  }

  function setScope(next: Partial<AnalyticsScope>): void {
    setSearchParams(writeAnalyticsScope(next, searchParams));
  }

  return {
    searchParams,
    setSearchParams,
    filters,
    scope,
    query,
    setPreset,
    setCustomRange,
    setComparePrevious,
    setScope,
  };
}
