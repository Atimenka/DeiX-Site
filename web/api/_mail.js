'use strict';

function mailEnv() {
  return {
    resend: process.env.RESEND_API_KEY || '',
    brevo: process.env.BREVO_API_KEY || '',
    smtp2go: process.env.SMTP2GO_API_KEY || '',
    from: process.env.MAIL_FROM || '',
  };
}

function mailProvider(env = mailEnv()) {
  if (env.resend) return 'resend';
  if (env.smtp2go) return 'smtp2go';
  if (env.brevo) return 'brevo';
  return null;
}

function mailConfigured() {
  const env = mailEnv();
  return Boolean(mailProvider(env) && env.from);
}

function parseSender(from) {
  let value = String(from || '').trim();
  if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
    value = value.slice(1, -1).trim();
  }
  const m = /^\s*(.*?)\s*<([^<>]+)>\s*$/.exec(value);
  return m
    ? { name: m[1].replace(/^["']|["']$/g, '') || 'DeiX OS', email: m[2].trim() }
    : { name: 'DeiX OS', email: value };
}

function classifyFailure(status, detail = '') {
  const text = String(detail).toLowerCase();
  if (status === 401 || status === 403 || /invalid.?key|unauthori[sz]ed|api.?key/.test(text)) return 'auth_rejected';
  if (/sender|from address|email address|email.*verified|verified.*email/.test(text)) return 'sender_or_address_rejected';
  if (status === 429 || /quota|credit|rate.?limit|too many/.test(text)) return 'rate_or_quota_limited';
  if (status === 400) return 'request_rejected';
  if (status >= 500) return 'provider_server_error';
  return 'provider_rejected';
}

function classifyTransportFailure(error) {
  const message = String(error && error.message || '').toLowerCase();
  if (/invalid.*header|header.*invalid|invalid url|invalid.*value/.test(message)) return 'request_configuration_error';
  if (/fetch failed|timeout|timed out|network|socket|dns/.test(message)) return 'network_error';
  return 'transport_error';
}

function mailFailure(provider, category, status) {
  const error = new Error('mail provider request failed');
  error.mailFailure = { provider, category, ...(status ? { status } : {}) };
  return error;
}

/** Отправка письма через Resend, Brevo или SMTP2GO (HTTP API, без зависимостей). */
async function sendMail({ to, subject, html, text }) {
  const env = mailEnv();
  const provider = mailProvider(env);
  if (!provider || !env.from) throw new Error('mail provider is not configured');

  let url;
  let init;
  if (provider === 'resend') {
    url = 'https://api.resend.com/emails';
    init = {
      method: 'POST',
      headers: { Authorization: `Bearer ${env.resend}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: env.from, to: [to], subject, html, text }),
    };
  } else if (provider === 'smtp2go') {
    const sender = parseSender(env.from);
    url = 'https://api.smtp2go.com/v3/email/send';
    init = {
      method: 'POST',
      headers: { 'X-Smtp2go-Api-Key': env.smtp2go, 'Content-Type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({ sender: `${sender.name} <${sender.email}>`, to: [to], subject, html_body: html, text_body: text }),
    };
  } else {
    url = 'https://api.brevo.com/v3/smtp/email';
    init = {
      method: 'POST',
      headers: { 'api-key': env.brevo, 'Content-Type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({ sender: parseSender(env.from), to: [{ email: to }], subject, htmlContent: html, textContent: text }),
    };
  }

  let resp;
  try {
    resp = await fetch(url, init);
  } catch (error) {
    // Do not log request bodies, keys, or raw network error strings.
    throw mailFailure(provider, classifyTransportFailure(error));
  }

  if (!resp.ok) {
    let detail = '';
    try {
      detail = (await resp.text()).slice(0, 500);
    } catch {
      detail = '';
    }
    throw mailFailure(provider, classifyFailure(resp.status, detail), resp.status);
  }

  if (provider === 'smtp2go') {
    let body = null;
    try {
      body = JSON.parse(await resp.text());
    } catch {
      body = null;
    }
    if (!body || !body.data || body.data.failed > 0 || body.data.succeeded < 1) {
      throw mailFailure(provider, 'provider_rejected');
    }
  }
}

module.exports = { mailConfigured, mailProvider, parseSender, sendMail };
