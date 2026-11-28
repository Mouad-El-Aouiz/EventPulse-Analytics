import { AppError } from '../../errors/app-error.js';
import type { AnalyticsPeriod } from './analytics.types.js';

export function analyticsEventNotFoundError(): AppError {
  return new AppError('Analytics event not found', {
    statusCode: 404,
    code: 'ANALYTICS_EVENT_NOT_FOUND',
    publicDetail: 'The requested resource was not found.',
  });
}

export function analyticsEventForbiddenError(): AppError {
  return new AppError('Analytics event is outside the authorized scope', {
    statusCode: 403,
    code: 'ANALYTICS_EVENT_FORBIDDEN',
    publicDetail: 'Access is forbidden.',
  });
}

export function analyticsPeriodInvalidError(): AppError {
  return new AppError('Invalid analytics period', {
    statusCode: 400,
    code: 'ANALYTICS_PERIOD_INVALID',
    publicDetail: 'Both "from" and "to" must be provided, with "from" strictly before "to".',
  });
}

export function analyticsScopeInvalidError(detail: string): AppError {
  return new AppError('Invalid analytics scope', {
    statusCode: 400,
    code: 'ANALYTICS_SCOPE_INVALID',
    publicDetail: detail,
  });
}

export function analyticsComparisonUnavailableError(): AppError {
  return new AppError('Comparison requires a period', {
    statusCode: 400,
    code: 'ANALYTICS_COMPARISON_UNAVAILABLE',
    publicDetail: 'A comparison can only be computed when an explicit period is provided.',
  });
}

export function analyticsKpiInvalidError(code: string): AppError {
  return new AppError('Unknown KPI code', {
    statusCode: 400,
    code: 'ANALYTICS_KPI_INVALID',
    publicDetail: `Unknown KPI code: ${code}.`,
  });
}

export function resolvePeriod(
  from: Date | undefined,
  to: Date | undefined,
): AnalyticsPeriod | null {
  if (from === undefined && to === undefined) {
    return null;
  }

  if (from === undefined || to === undefined) {
    throw analyticsPeriodInvalidError();
  }

  if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime()) || from >= to) {
    throw analyticsPeriodInvalidError();
  }

  return { from, to };
}

export function previousPeriod(period: AnalyticsPeriod): AnalyticsPeriod {
  const duration = period.to.getTime() - period.from.getTime();

  return {
    from: new Date(period.from.getTime() - duration),
    to: new Date(period.from.getTime()),
  };
}
