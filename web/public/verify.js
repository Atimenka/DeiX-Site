'use strict';

const box = document.getElementById('state');
document.getElementById('spinner')?.remove();
box.classList.remove('bad');
box.querySelector('.big')?.remove();
box.prepend(el('div', { class: 'big' }, [icon('check')]));
document.getElementById('state-title').textContent = tr('Подтверждение почты временно отключено');
document.getElementById('state-text').textContent = tr('Создавайте аккаунт и входите без подтверждения по ссылке.');
const actions = document.getElementById('state-actions');
actions.replaceChildren(
  el('a', { class: 'btn primary', href: lp('/register'), text: tr('Регистрация') }),
  el('a', { class: 'btn', href: lp('/login'), text: tr('Войти') }),
);
actions.hidden = false;
