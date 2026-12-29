/**
 * Where the app starts. The app itself (main.ts) is a file of its own, loaded
 * from here: what it needs from outside is loaded before any of its lines run,
 * and a part that is missing could then not be told to the user.
 */
import cannotLoad from './loadGuard';

import('./main').catch(cannotLoad);
