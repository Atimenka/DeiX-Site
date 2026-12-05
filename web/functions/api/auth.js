import handler from '../../api/auth.js';
import { runApi } from '../_adapter.js';

export function onRequest(context) {
  return runApi(context, handler);
}
