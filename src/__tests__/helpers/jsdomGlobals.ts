// jsdom leaves out TextEncoder / TextDecoder, which Node and Electron's
// renderer both have; react-router (v7) needs them as it loads.
import { TextDecoder, TextEncoder } from 'util';

if (typeof global.TextEncoder === 'undefined') {
  Object.assign(global, { TextEncoder, TextDecoder });
}
