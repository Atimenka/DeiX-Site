import handler from '../../api/update.js';
import { runApi } from '../_adapter.js';

export function onRequest(context) {
  return runApi(context, handler);
}
