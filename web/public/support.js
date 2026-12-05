'use strict';

const form = document.getElementById('support-form');
const submitButton = document.getElementById('submit-btn');
const result = document.getElementById('support-result');
const reasonSelect = document.getElementById('reason');
let supportUser = null;

function offerEmailFallback(error) {
  showResult(result, 'err', error.message);
  if (error.status !== 502 && error.status !== 503) return;

  const email = document.getElementById('contact-email').value.trim();
  const reason = reasonSelect.selectedOptions[0]?.textContent || '';
  const message = document.getElementById('message').value.trim();
  const subject = `[DeiX OS support] ${reason}`;
  const body = [
    `Contact email: ${email}`,
    `Account username: ${supportUser && supportUser.username || ''}`,
    `Reason: ${reason}`,
    '',
    'Message:',
    message,
  ].join('\n');
  const href = `mailto:support@deix.work.gd?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  result.append(document.createTextNode(' '), el('a', {
    class: 'support-fallback-link',
    href,
    text: tr('Открыть письмо с заполненным обращением'),
  }));
}

async function initSupport() {
  const user = await fetchMe();
  if (!user) {
    document.getElementById('need-login').hidden = false;
    return;
  }

  supportUser = user;
  const view = document.getElementById('support-view');
  view.hidden = false;
  document.getElementById('signed-in-as').textContent = `${tr('Вы вошли как')} ${user.username}.`;
  document.getElementById('contact-email').value = user.email || '';

  try {
    const response = await fetch('/support-reasons.json', { credentials: 'same-origin' });
    if (!response.ok) throw new Error('reason list unavailable');
    const reasons = await response.json();
    for (const item of reasons) {
      reasonSelect.append(el('option', { value: item.id, text: item[LANG] || item.en }));
    }
    submitButton.disabled = false;
  } catch {
    showResult(result, 'err', tr('Не удалось загрузить список причин. Обновите страницу или напишите нам напрямую.'));
  }
}

initSupport();

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (!form.reportValidity()) return;
  submitButton.disabled = true;
  try {
    const data = await postJson('/api/support', {
      action: 'submit',
      email: document.getElementById('contact-email').value,
      reason: reasonSelect.value,
      message: document.getElementById('message').value,
    });
    showResult(result, 'ok', data.message || tr('Обращение отправлено в поддержку.'));
    document.getElementById('message').value = '';
    reasonSelect.value = '';
  } catch (error) {
    offerEmailFallback(error);
  } finally {
    submitButton.disabled = false;
  }
});
