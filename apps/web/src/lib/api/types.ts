export interface ApiResponse<T> {
  data: T;
}

export interface ApiCollectionResponse<T> {
  data: T[];
}

export interface ApiPaginationMeta {
  limit: number;
  hasMore: boolean;
  nextCursor: string | null;
}

export interface ApiPaginatedResponse<T> extends ApiCollectionResponse<T> {
  meta: ApiPaginationMeta;
}

export interface ApiValidationIssue {
  path: string;
  code: string;
  message: string;
}

export interface ApiProblemDetails {
  type: string;
  title: string;
  status: number;
  detail?: string;
  instance?: string;
  code: string;
  requestId?: string;
  errors?: ApiValidationIssue[];
  extensions?: Readonly<Record<string, unknown>>;
}
