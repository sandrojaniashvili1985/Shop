import { admin } from './ka/admin';
import { messages, messagePatterns } from './ka/messages';
import { store } from './ka/store';

/** Georgian texts, keyed by the English text used in the code. */
export const ka: Record<string, string> = { ...admin, ...messages, ...store };

/** For messages that contain names or numbers, such as `"Lamp" is out of stock`. */
export const kaPatterns = messagePatterns;
