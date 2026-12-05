import handler from '../../api/devices.js';
import { runApi } from '../_adapter.js';

export function onRequest(context) {
  return runApi(context, handler);
}
