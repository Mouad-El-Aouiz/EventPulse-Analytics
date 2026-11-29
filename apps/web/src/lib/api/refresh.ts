export interface AccessTokenStore {
  getAccessToken(): string | null;
  setAccessToken(token: string | null): void;
}

export type RefreshSessionResult =
  | { status: 'refreshed'; accessToken: string }
  | { status: 'unauthenticated' }
  | { status: 'unavailable'; error: unknown };

export function createMemoryAccessTokenStore(): AccessTokenStore {
  let accessToken: string | null = null;

  return {
    getAccessToken() {
      return accessToken;
    },
    setAccessToken(token) {
      accessToken = token;
    },
  };
}

export const accessTokenStore = createMemoryAccessTokenStore();

export function createSingleFlight<T>(operation: () => Promise<T>): () => Promise<T> {
  let inFlight: Promise<T> | null = null;

  return () => {
    inFlight ??= operation().finally(() => {
      inFlight = null;
    });

    return inFlight;
  };
}
