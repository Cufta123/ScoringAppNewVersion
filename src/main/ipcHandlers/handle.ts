import { ipcMain, IpcMainInvokeEvent } from 'electron';
import { explainError } from '../../shared/errors/explainError';
import type { ChannelArgs, ChannelResult, IpcChannel } from '../../shared/ipc';
import reportProblem from '../backgroundProblems';
import { logError } from '../errorLog';

/**
 * Registers an `ipcMain.handle` listener that logs a failure and rethrows it
 * in words the user can act on (shared/errors/explainError).
 *
 * Every handler used to repeat the same five lines:
 *
 *     } catch (error) {
 *       console.error('Error reading all heats:', error);
 *       throw error;
 *     }
 *
 * That was 45 hand-written copies across the three handler files, and it was
 * applied unevenly — some handlers logged the error object, some only
 * `(error as Error).message` (discarding the stack), and several had no catch
 * at all, so whether a failure was logged depended on which file the channel
 * happened to live in.
 *
 * The channel name is logged automatically, so the message is derived rather
 * than hand-written and cannot drift from the channel it describes.
 *
 * Handlers whose catch does more than log-and-rethrow — SQLITE_BUSY retry
 * loops, assignment-snapshot rollback, per-row import error collection — keep
 * their own inner try/catch and register through this wrapper as well, so the
 * rethrow path stays uniform for everything they choose to propagate.
 */
interface CallObserver<Mark = unknown> {
  before: (channel: string) => Mark;
  /**
   * Runs the call's handler (`work`), so the observer can keep something
   * for the whole call, across whatever the handler waits on.
   */
  run?: <T>(mark: Mark, work: () => T) => T;
  after: (mark: Mark, channel: string) => void;
}

let observer: CallObserver | null = null;

/**
 * Watch every IPC call: `before` runs as a call starts and `after` once it has
 * finished, failed or not. The app uses it to group what each call wrote in
 * the change journal (src/main/functions/changeJournal.ts). Unit tests leave
 * it unset, so their mocked databases are never asked about the journal.
 */
export function setCallObserver<Mark>(next: CallObserver<Mark> | null): void {
  // The mark is opaque to this module: whatever `before` returned goes back to
  // `after` of the same observer.
  observer = next as CallObserver | null;
}

/**
 * The listener of one channel (shared/ipc.ts): it takes the channel's
 * arguments and returns its result, or a promise of it. The arguments come
 * from the window and are not trusted at runtime, so a listener still
 * converts and checks them.
 */
type ChannelListener<C extends IpcChannel> = (
  event: IpcMainInvokeEvent,
  ...args: ChannelArgs<C>
) => ChannelResult<C> | Promise<ChannelResult<C>>;

export default function handle<C extends IpcChannel>(
  channel: C,
  listener: ChannelListener<C>,
): void {
  ipcMain.handle(
    channel,
    async (event: IpcMainInvokeEvent, ...args: unknown[]) => {
      const watching = observer;
      const mark = watching?.before(channel);
      try {
        // Typed by the contract, not checked here: the listener converts.
        const work = () => listener(event, ...(args as ChannelArgs<C>));
        return await (watching?.run ? watching.run(mark, work) : work());
      } catch (error) {
        // Only words the user can act on cross to the window: the app's own
        // refusals as they are, database failures explained, anything else as
        // "unexpected" with a reference to the details in the error log.
        const explained = explainError(error);
        logError(`IPC "${channel}"`, error, explained);
        if (explained.kind === 'refusal') throw error;
        // eslint-disable-next-line preserve-caught-error -- the words only; the log has the rest
        throw new Error(explained.message);
      } finally {
        try {
          watching?.after(mark, channel);
        } catch (error) {
          // The call itself went through; a failure to group its history must
          // not turn it into an error for the user.
          reportProblem({
            where: `Journal grouping for "${channel}"`,
            error,
            title: 'The last change is not in the history yet',
            meaning:
              'The change itself is saved. The app tries again with the next one.',
            once: true,
          });
        }
      }
    },
  );
}
