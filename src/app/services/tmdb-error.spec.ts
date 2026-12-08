import { HttpErrorResponse } from '@angular/common/http';
import { TimeoutError } from 'rxjs';
import { describeTmdbError, isTransientTmdbError } from './tmdb-error';

const http = (status: number) => new HttpErrorResponse({ status });

describe('tmdb-error', () => {
  it('maps HTTP statuses to error kinds', () => {
    expect(describeTmdbError(http(401), true).kind).toBe('invalid-key');
    expect(describeTmdbError(http(404), true).kind).toBe('not-found');
    expect(describeTmdbError(http(429), true).kind).toBe('rate-limited');
    expect(describeTmdbError(http(503), true).kind).toBe('server');
  });

  it('tells offline apart from other connection failures', () => {
    expect(describeTmdbError(http(0), false).kind).toBe('offline');
    expect(describeTmdbError(http(0), true).kind).toBe('unknown');
    expect(describeTmdbError(new Error('boom'), false).kind).toBe('offline');
  });

  it('recognises timeouts', () => {
    expect(describeTmdbError(new TimeoutError(), true).kind).toBe('timeout');
  });

  it('marks a bad key and a missing title as not retryable', () => {
    expect(describeTmdbError(http(401), true).retryable).toBeFalse();
    expect(describeTmdbError(http(404), true).retryable).toBeFalse();
    expect(describeTmdbError(http(500), true).retryable).toBeTrue();
  });

  it('only retries rate limits, server errors and dropped connections', () => {
    expect(isTransientTmdbError(http(429))).toBeTrue();
    expect(isTransientTmdbError(http(502))).toBeTrue();
    expect(isTransientTmdbError(http(0))).toBeTrue();
    expect(isTransientTmdbError(http(401))).toBeFalse();
    expect(isTransientTmdbError(http(404))).toBeFalse();
    expect(isTransientTmdbError(new Error('x'))).toBeFalse();
  });
});
