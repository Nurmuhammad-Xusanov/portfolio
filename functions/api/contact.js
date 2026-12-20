function escHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store'
    }
  });
}

export async function onRequestPost(context) {
  const { request, env } = context;

  const token = env.TELEGRAM_BOT_TOKEN;
  const chatId = env.TELEGRAM_CHAT_ID;
  if (!token || !chatId) {
    return json({ ok: false, error: 'Contact relay is not configured yet.' }, 503);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return json({ ok: false, error: 'Invalid JSON payload.' }, 400);
  }

  // Honeypot anti-spam trap
  if (body.website && String(body.website).trim().length > 0) {
    return json({ ok: true });
  }

  const from = String(body.from ?? '').trim().slice(0, 120);
  const reply = String(body.reply ?? '').trim().slice(0, 120);
  const subject = String(body.subject ?? '').trim().slice(0, 160);
  const message = String(body.message ?? '').trim().slice(0, 3000);

  if (!from || !subject || !message) {
    return json({ ok: false, error: 'Please fill in all required fields.' }, 400);
  }

  const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
  const country = request.cf?.country || 'XX';

  const text = [
    `<b>Portfolio Contact</b>`,
    `<b>From:</b> ${escHtml(from)}`,
    reply ? `<b>Reply:</b> ${escHtml(reply)}` : null,
    `<b>Subject:</b> ${escHtml(subject)}`,
    `<b>Origin:</b> ${escHtml(country)} (${escHtml(ip)})`,
    ``,
    escHtml(message)
  ].filter(Boolean).join('\n');

  const tgRes = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      chat_id: chatId,
      text,
      parse_mode: 'HTML',
      disable_web_page_preview: true
    })
  });

  if (!tgRes.ok) {
    return json({ ok: false, error: 'Failed to deliver message to Telegram.' }, 502);
  }

  return json({ ok: true });
}

export async function onRequest() {
  return json({ ok: false, error: 'Method not allowed.' }, 405);
}
