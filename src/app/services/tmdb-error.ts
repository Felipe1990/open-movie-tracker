import { HttpErrorResponse } from '@angular/common/http';
import { TimeoutError } from 'rxjs';

/**
 * One way to turn any TMDB request failure into something a screen can show.
 * Every page and service that reports a TMDB failure to the user goes through
 * `describeTmdbError`, so the wording stays consistent.
 */
export type TmdbErrorKind =
  | 'offline'
  | 'timeout'
  | 'invalid-key'
  | 'not-found'
  | 'rate-limited'
  | 'server'
  | 'unknown';

export interface TmdbErrorInfo {
  kind: TmdbErrorKind;
  /** Short, user-facing sentence. */
  message: string;
  /** Whether trying again later can help (false for a bad key or a missing title). */
  retryable: boolean;
}

const INFO: Readonly<Record<TmdbErrorKind, TmdbErrorInfo>> = {
  offline: {
    kind: 'offline',
    message: 'You\'re offline. Connect to the internet and try again.',
    retryable: true,
  },
  timeout: {
    kind: 'timeout',
    message: 'TMDB is taking too long to answer. Try again.',
    retryable: true,
  },
  'invalid-key': {
    kind: 'invalid-key',
    message: 'TMDB rejected the API key. Check it in Settings.',
    retryable: false,
  },
  'not-found': {
    kind: 'not-found',
    message: 'This title isn\'t on TMDB.',
    retryable: false,
  },
  'rate-limited': {
    kind: 'rate-limited',
    message: 'Too many requests to TMDB. Wait a moment and try again.',
    retryable: true,
  },
  server: {
    kind: 'server',
    message: 'TMDB is having problems. Try again later.',
    retryable: true,
  },
  unknown: {
    kind: 'unknown',
    message: 'Couldn\'t load this from TMDB. Try again.',
    retryable: true,
  },
};

export function describeTmdbError(
  err: unknown,
  isOnline: boolean = typeof navigator === 'undefined' ? true : navigator.onLine,
): TmdbErrorInfo {
  if (err instanceof TimeoutError || (err as { name?: string } | null)?.name === 'TimeoutError') {
    return INFO.timeout;
  }
  if (err instanceof HttpErrorResponse) {
    if (err.status === 0) {
      return isOnline ? INFO.unknown : INFO.offline;
    }
    if (err.status === 401) {
      return INFO['invalid-key'];
    }
    if (err.status === 404) {
      return INFO['not-found'];
    }
    if (err.status === 429) {
      return INFO['rate-limited'];
    }
    if (err.status >= 500) {
      return INFO.server;
    }
  }
  return isOnline ? INFO.unknown : INFO.offline;
}

/** True for failures worth retrying automatically (rate limit, 5xx, dropped connection). */
export function isTransientTmdbError(err: unknown): boolean {
  if (err instanceof HttpErrorResponse) {
    return err.status === 0 || err.status === 429 || err.status >= 500;
  }
  return false;
}
