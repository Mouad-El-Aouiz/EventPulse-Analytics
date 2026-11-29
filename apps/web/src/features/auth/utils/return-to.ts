export const DEFAULT_AUTH_DESTINATION = '/';

function hasControlCharacters(value: string): boolean {
  for (const character of value) {
    const codePoint = character.codePointAt(0);

    if (codePoint !== undefined && (codePoint <= 0x1f || codePoint === 0x7f)) {
      return true;
    }
  }

  return false;
}

function isSafePath(value: string): boolean {
  if (
    !value.startsWith('/') ||
    value.startsWith('//') ||
    value.includes('\\') ||
    hasControlCharacters(value)
  ) {
    return false;
  }

  try {
    const url = new URL(value, 'https://eventpulse.invalid');

    return (
      url.origin === 'https://eventpulse.invalid' &&
      url.protocol === 'https:' &&
      url.username === '' &&
      url.password === '' &&
      url.pathname !== '/login' &&
      !url.pathname.startsWith('/login/')
    );
  } catch {
    return false;
  }
}

export function getSafeReturnTo(
  candidate: string | null | undefined,
  fallback: string = DEFAULT_AUTH_DESTINATION,
): string {
  const safeFallback = isSafePath(fallback) ? fallback : DEFAULT_AUTH_DESTINATION;

  if (candidate === null || candidate === undefined || !isSafePath(candidate)) {
    return safeFallback;
  }

  const url = new URL(candidate, 'https://eventpulse.invalid');

  return `${url.pathname}${url.search}${url.hash}`;
}
