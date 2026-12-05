'use strict';

const { sendMail, mailConfigured } = require('./_mail');
const {
  EMAIL_RE,
  HttpError,
  fail,
  guardPost,
  overLimit,
  readBody,
  recordHit,
  requireUser,
  send,
} = require('./_lib');
const reasons = require('../public/support-reasons.json');

const SUPPORT_EMAIL = 'support@deix.work.gd';
const REASONS = new Map(reasons.map((reason) => [reason.id, reason]));
const MAX_MESSAGE_LENGTH = 5000;
const MIN_MESSAGE_LENGTH = 10;

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (char) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[char]);
}

module.exports = async function handler(req, res) {
  try {
    guardPost(req, res);
    const user = await requireUser(req, res);
    const body = readBody(req);
    if (body.action !== 'submit') throw new HttpError(400, 'Неизвестное действие');

    const key = `support:${user.id}`;
    if (overLimit(key, 5, 60 * 60 * 1000)) throw new HttpError(429, 'Слишком много обращений. Попробуйте позже.');

    const email = String(body.email || '').trim().toLowerCase();
    if (!EMAIL_RE.test(email) || email.length > 254) throw new HttpError(400, 'Укажите корректную почту');

    const reason = REASONS.get(String(body.reason || ''));
    if (!reason) throw new HttpError(400, 'Выберите причину обращения');

    const message = String(body.message || '').trim();
    if (message.length < MIN_MESSAGE_LENGTH) throw new HttpError(400, `Сообщение должно содержать не менее ${MIN_MESSAGE_LENGTH} символов`);
    if (message.length > MAX_MESSAGE_LENGTH) throw new HttpError(400, `Сообщение не должно быть длиннее ${MAX_MESSAGE_LENGTH} символов`);

    if (!mailConfigured()) {
      throw new HttpError(503, 'Отправка обращений временно недоступна. Напишите на support@deix.work.gd.');
    }

    recordHit(key);
    const lang = res.deixLang === 'en' ? 'en' : 'ru';
    const label = reason[lang];
    const subject = `[DeiX Support] ${label}`;
    const text = [
      `Contact email: ${email}`,
      `Account username: ${user.username}`,
      `Account ID: ${user.id}`,
      `Reason: ${label} (${reason.id})`,
      '',
      'Message:',
      message,
    ].join('\n');
    const html = `<h2>DeiX support request</h2><p><b>Contact email:</b> ${escapeHtml(email)}</p><p><b>Account username:</b> ${escapeHtml(user.username)}</p><p><b>Account ID:</b> ${escapeHtml(user.id)}</p><p><b>Reason:</b> ${escapeHtml(label)} (${escapeHtml(reason.id)})</p><p><b>Message:</b></p><p>${escapeHtml(message).replace(/\r?\n/g, '<br>')}</p>`;
    try {
      await sendMail({ to: SUPPORT_EMAIL, subject, text, html });
    } catch (error) {
      const failure = error && error.mailFailure
        ? error.mailFailure
        : { provider: 'unknown', category: 'unexpected_error' };
      console.error('support email delivery failed:', JSON.stringify(failure));
      throw new HttpError(502, 'Не удалось отправить обращение. Попробуйте позже или напишите на support@deix.work.gd.');
    }

    return send(res, 200, { ok: true, message: 'Обращение отправлено в поддержку.' });
  } catch (error) {
    return fail(res, error);
  }
};
