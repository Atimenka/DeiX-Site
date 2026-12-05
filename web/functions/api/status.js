import handler from '../../api/status.js';
import { runApi } from '../_adapter.js';

export function onRequest(context) {
  return runApi(context, handler);
}
