import { google } from 'googleapis';
import { randomUUID } from 'node:crypto';

function base64Lines(value) {
  return Buffer.from(value, 'utf8').toString('base64').match(/.{1,76}/g)?.join('\r\n') ?? '';
}

function safeAddress(value) {
  if (typeof value !== 'string' || value.length > 254 || !/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(value)) {
    throw new Error('Invalid configured email address.');
  }
  return value;
}

export function createMailService(env) {
  const required = ['GMAIL_ACCESS_TOKEN', 'GMAIL_CLIENT_ID', 'GMAIL_CLIENT_SECRET', 'GMAIL_REDIRECT_URI', 'GMAIL_REFRESH_TOKEN', 'GMAIL_USER_EMAIL'];
  const missing = required.filter((key) => !env[key]?.trim());
  if (missing.length) throw new Error(`Missing Gmail configuration: ${missing.join(', ')}`);

  const sender = safeAddress(env.GMAIL_USER_EMAIL.trim());
  const oauth = new google.auth.OAuth2(env.GMAIL_CLIENT_ID, env.GMAIL_CLIENT_SECRET, env.GMAIL_REDIRECT_URI);
  oauth.setCredentials({ access_token: env.GMAIL_ACCESS_TOKEN, refresh_token: env.GMAIL_REFRESH_TOKEN });
  const gmail = google.gmail({ version: 'v1', auth: oauth });

  async function send({ to, subject, plainText, html, replyTo }) {
    const recipient = safeAddress(to);
    const boundary = `swira_${randomUUID().replaceAll('-', '')}`;
    const headers = [
      `From: Swira <${sender}>`,
      `To: ${recipient}`,
      ...(replyTo ? [`Reply-To: ${safeAddress(replyTo)}`] : []),
      `Subject: =?UTF-8?B?${Buffer.from(subject).toString('base64')}?=`,
      'MIME-Version: 1.0',
      `Content-Type: multipart/alternative; boundary="${boundary}"`,
    ];
    const raw = [
      ...headers, '',
      `--${boundary}`, 'Content-Type: text/plain; charset="UTF-8"', 'Content-Transfer-Encoding: base64', '', base64Lines(plainText),
      `--${boundary}`, 'Content-Type: text/html; charset="UTF-8"', 'Content-Transfer-Encoding: base64', '', base64Lines(html),
      `--${boundary}--`, '',
    ].join('\r\n');
    const encoded = Buffer.from(raw, 'utf8').toString('base64url');
    await gmail.users.messages.send({ userId: 'me', requestBody: { raw: encoded } });
  }

  return { send };
}
