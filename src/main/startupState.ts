/**
 * How far the start has got. Its own small file: the database code sets it,
 * and the guard that reads it (loadGuard.ts) listens for errors as it loads.
 */
const startupState = {
  /** Everything is loaded; from now on the window tells what goes wrong. */
  isLoaded: false,
  /** The user was already told why the app cannot start. */
  isTold: false,
};
export default startupState;
