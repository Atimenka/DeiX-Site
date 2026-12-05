import handler from '../../api/releases.js';
import { runApi } from '../_adapter.js';

export function onRequest(context) {
  return runApi(context, handler);
}
