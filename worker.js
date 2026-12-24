export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname !== '/api/contact' || request.method !== 'POST')
      return new Response('Not found', { status: 404 });
    if (request.headers.get('Origin') !== url.origin)
      return new Response('Forbidden', { status: 403 });

    let d;
    try { d = await request.json(); } catch { return new Response('Bad JSON', { status: 400 }); }
    const get = k => String(d?.[k] ?? '').trim();
    const [name, contact, text, topic, method] = ['name', 'contact', 'text', 'topic', 'method'].map(get);

    // ловушка и слишком быстрая отправка: делаем вид, что всё хорошо
    if (get('website') || Number(d?.elapsed) < 3000) return new Response('OK');

    const phone = /^\+?\d{10,15}$/.test(contact.replace(/[\s()-]/g, ''));
    const contactOk = {
      WhatsApp: phone,
      Telegram: phone || /^@?[a-z]\w{4,31}$/i.test(contact),
      Email: /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact)
    }[method];

    if (!/^\p{L}[\p{L} '’-]{1,99}$/u.test(name) || !contactOk ||
        contact.length > 100 || text.length > 350 || topic.length > 100)
      return new Response('Invalid data', { status: 400 });

    const check = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        secret: env.TURNSTILE_SECRET,
        response: get('cf-turnstile-response'),
        remoteip: request.headers.get('CF-Connecting-IP')
      })
    });
    const result = await check.json();
    if (!result.success) return new Response('Captcha failed', { status: 403 });

    const r = await fetch(`https://api.telegram.org/bot${env.TG_TOKEN}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: env.TG_CHAT,
        text: `Новая заявка\nИмя: ${name}\nСвязь (${method}): ${contact}\nТема: ${topic || 'не выбрана'}\n\n${text}`
      })
    });
    return new Response(r.ok ? 'OK' : 'Telegram error', { status: r.ok ? 200 : 502 });
  }
};
