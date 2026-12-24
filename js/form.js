const form = document.getElementById('lead');
const statusLine = document.getElementById('status');
// const button = form.querySelector('button');
const button = form.querySelector('button.btn');
const opened = Date.now();

function check(d) {
  const errors = {};
  const phone = /^\+?\d{10,15}$/.test(d.contact.replace(/[\s()-]/g, ''));
  if (!/^\p{L}[\p{L} '’-]{1,99}$/u.test(d.name))
    errors.name = 'Введите имя: минимум 2 буквы';
  if (d.method === 'WhatsApp' && !phone)
    errors.contact = 'Для WhatsApp нужен телефон, например +7 700 000 00 00';
  if (d.method === 'Telegram' && !phone && !/^@?[a-z]\w{4,31}$/i.test(d.contact))
    errors.contact = 'Укажите @username или телефон';
  if (d.method === 'Email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.contact))
    errors.contact = 'Проверьте email';
  return errors;
}

form.addEventListener('input', () => {
  document.getElementById('count').textContent = `${form.elements.text.value.length} / 350`;
});

form.addEventListener('submit', async e => {
  e.preventDefault();
  const d = Object.fromEntries(new FormData(form));
  d.name = d.name.trim();
  d.contact = d.contact.trim();
  d.elapsed = Date.now() - opened;

  const errors = check(d);
  for (const key of ['name', 'contact']) {
    form.querySelector(`[data-for="${key}"]`).textContent = errors[key] || '';
    form.elements[key].setAttribute('aria-invalid', Boolean(errors[key]));
  }
  if (Object.keys(errors).length) return;
  if (!d['cf-turnstile-response']) {
    statusLine.classList.remove('error');
    statusLine.textContent = 'Дождитесь проверки «Я не робот» и отправьте ещё раз.';
    return;
  }

  button.disabled = true;
  statusLine.classList.remove('error');
  statusLine.textContent = 'Отправляю…';
  try {
    const r = await fetch('/api/contact', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(d)
    });
    if (!r.ok) throw new Error(r.status);
    form.reset();
    statusLine.textContent = '';
    modal.close();
    showToast();  } catch {
      statusLine.classList.add('error');
      statusLine.innerHTML = 'Не удалось отправить заявку. Попробуйте позже или свяжитесь со мной напрямую:' +
        '<a class="wa-btn" href="https://wa.me/77754448419" target="_blank" rel="noopener">' +
      'Написать в WhatsApp ↗</a>';
      statusLine.scrollIntoView({ block: 'nearest' });
  }

  button.disabled = false;
  if (window.turnstile) turnstile.reset(widgetId);
});


const modal = document.getElementById('request');

document.querySelectorAll('a[href="#request"]').forEach(link =>
  link.addEventListener('click', e => {
    e.preventDefault();
    statusLine.textContent = '';
    modal.showModal();
  }));

modal.querySelector('.close').addEventListener('click', () => modal.close());

// клик по затемнённому фону
modal.addEventListener('click', e => { if (e.target === modal) modal.close(); });

// чтобы после отправки счётчик снова показывал 0
form.addEventListener('reset', () => {
  document.getElementById('count').textContent = '0 / 350';
});


const toast = document.getElementById('toast');
let toastTimer;

function showToast() {
  clearTimeout(toastTimer);
  toast.hidden = false;
  toastTimer = setTimeout(() => toast.hidden = true, 5000);
}

toast.querySelector('button').addEventListener('click', () => {
  clearTimeout(toastTimer);
  toast.hidden = true;
});

let widgetId;

document.querySelectorAll('a[href="#request"]').forEach(link =>
  link.addEventListener('click', () => {
    if (window.turnstile && widgetId === undefined)
      widgetId = turnstile.render('#captcha', { sitekey: '0x4AAAAAAG-aSjOEmUMUv8iT' });
  }));
