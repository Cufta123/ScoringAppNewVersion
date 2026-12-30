import { QueryCache, QueryClient, type Query } from '@tanstack/react-query';
import {
  describeError,
  reportBackground,
  wasTold,
} from '../utils/userFeedback';

/** Time for the screen that asked to say it in its own words. */
const SCREEN_FIRST_MS = 1000;
/** The toast about it, which goes with its screen (`dismissReports`). */
const SCREEN_NOT_READ = 'screen-not-read';

/**
 * The renderer's one cache of what the main process answered (TanStack
 * Query), made once at the app root (App.tsx) and once per render in the
 * tests (`__tests__/helpers/renderWithQuery`).
 *
 * The data is local (SQLite behind IPC) and only this window writes it, so:
 *  - an answer stays fresh until a write says otherwise (`staleTime:
 *    Infinity`): every write invalidates what it touched (api/writes.ts), and
 *    nothing is read again just because a page mounted or the window got focus
 *    (that would fight an edit in progress);
 *  - nothing is retried: a failure is told to the user in words (reportError
 *    or the page's own error state), never tried again silently;
 *  - `networkMode: 'always'`: the reads and writes never touch the network,
 *    so they must run on a laptop with no internet (by default TanStack Query
 *    pauses while the browser says it is offline).
 */
export function createQueryClient(
  overrides: { gcTime?: number } = {},
): QueryClient {
  // Many reads only add something to a screen (a count, a mark), and nothing
  // told the user when one failed. Whatever no screen has said is said here.
  const queryCache = new QueryCache({
    onError: (error, query) => {
      setTimeout(() => {
        // Forgotten meanwhile (the practice is over): nobody asks any more.
        const isAsked =
          queryCache.get(query.queryHash) === (query as unknown as Query);
        if (!isAsked || wasTold(error)) return;
        reportBackground(
          {
            kind: 'error',
            title: 'Something on this screen could not be read',
            message: `${describeError(error, `reading ${String(query.queryKey)}`)} Saved results are safe. Close the app and open it again before going on.`,
          },
          SCREEN_NOT_READ,
        );
      }, SCREEN_FIRST_MS);
    },
  });
  return new QueryClient({
    queryCache,
    defaultOptions: {
      queries: {
        staleTime: Infinity,
        retry: false,
        refetchOnWindowFocus: false,
        refetchOnReconnect: false,
        networkMode: 'always',
        ...(overrides.gcTime !== undefined ? { gcTime: overrides.gcTime } : {}),
      },
      mutations: {
        retry: false,
        networkMode: 'always',
      },
    },
  });
}

export default createQueryClient;
