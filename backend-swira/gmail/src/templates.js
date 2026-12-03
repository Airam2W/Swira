const copy = {
  es: {
    contactSubject: (anonymous) => anonymous ? 'Mensaje anónimo de soporte de Swira' : 'Mensaje de soporte de Swira',
    contactTitle: 'Nuevo mensaje para Swira',
    contactFrom: 'Mensaje enviado desde el formulario de contacto de Swira.',
    name: 'Nombre', email: 'Correo de respuesta', anonymous: 'Anónimo',
    guideSubject: (name) => `Tu guía de salud de Swira · ${name}`,
    guideTitle: (name) => `Tu guía de salud, ${name}`,
    guideIntro: 'Una guía sencilla para ayudarte a conversar sobre tu salud.',
    clinical: 'Guía clínica', behavioral: 'Guía de hábitos',
    summary: 'Lo que encontramos', explanations: '¿Qué factores influyeron?',
    recommendations: 'Ideas para cuidar tu salud', updated: 'Consultada',
    disclaimerTitle: 'Una guía, no un diagnóstico.',
    disclaimer: 'Esta información es orientativa y no sustituye la valoración de un profesional de la salud. Si tienes inquietudes, consulta con personal médico.',
  },
  en: {
    contactSubject: (anonymous) => anonymous ? 'Anonymous Swira support message' : 'Swira support message',
    contactTitle: 'A new message for Swira',
    contactFrom: 'Message sent from the Swira contact form.',
    name: 'Name', email: 'Reply email', anonymous: 'Anonymous',
    guideSubject: (name) => `Your Swira health guide · ${name}`,
    guideTitle: (name) => `Your health guide, ${name}`,
    guideIntro: 'A friendly guide to help you talk about your health.',
    clinical: 'Clinical guide', behavioral: 'Habits guide',
    summary: 'What we found', explanations: 'What factors played a part?',
    recommendations: 'Ideas to care for yourself', updated: 'Viewed',
    disclaimerTitle: 'A guide, not a diagnosis.',
    disclaimer: 'This information is for guidance and does not replace an assessment by a health professional. If you have concerns, please consult medical staff.',
  },
  nah: {
    contactSubject: (anonymous) => anonymous ? 'Amo notoka: tlapalewilistli Swira' : 'Tlajtol para tlapalewilistli Swira',
    contactTitle: 'Yankwik tlajtol para Swira',
    contactFrom: 'Ni tlajtol otitlan ipan formulario tlen Swira.',
    name: 'Toka', email: 'Correo para nanankilis', anonymous: 'Amo notoka',
    guideSubject: (name) => `Moyekanalistli tlen Swira · ${name}`,
    guideTitle: (name) => `Moyekanalistli para mochikawalis, ${name}`,
    guideIntro: 'Se tlajtolpalewilistli para kuali timonotsa tlen mochikawalis.',
    clinical: 'Yekanalistli tlen tepajtiani', behavioral: 'Yekanalistli tlen mojmostla',
    summary: 'Tlen tikpantijkej', explanations: '¿Tla kenke panok?',
    recommendations: 'Tlen welis tijchiuas para timokuitlawis', updated: 'Tlachiwalistli',
    disclaimerTitle: 'Se yekanalistli, amo se diagnóstico.',
    disclaimer: 'Ni tlajtol san mitspalewia, amo kipatlalia se tepajtijketl. Tlaj timotekipachowa, ximotlahtlani se tepajtijketl.',
  },
};

export function supportedLanguage(value) {
  return value === 'en' || value === 'nah' ? value : 'es';
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[character]);
}

function cleanText(value) {
  return typeof value === 'string' ? value.trim() : '';
}

function section(title, content) {
  return `<tr><td style="padding:22px 28px 6px;font:700 17px Arial,sans-serif;color:#183a35">${escapeHtml(title)}</td></tr><tr><td style="padding:6px 28px 18px;font:14px/1.7 Arial,sans-serif;color:#506a61;white-space:pre-wrap">${content}</td></tr>`;
}

export function makeContactEmail({ name, email, message, language }) {
  const t = copy[language];
  const subject = t.contactSubject(!email);
  const shownName = name || t.anonymous;
  const plainText = `${t.contactFrom}\n\n${t.name}: ${shownName}\n${t.email}: ${email || t.anonymous}\n\n${message}`;
  const html = `<!doctype html><html lang="${language}"><body style="margin:0;background:#f3f8f5;padding:24px"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:640px;margin:auto;background:#fff;border:1px solid #e1ece6;border-radius:16px;overflow:hidden"><tr><td style="padding:22px 28px;background:#eaf6f1;color:#176d5d;font:800 23px Arial,sans-serif">swira<span style="color:#31a985">.</span></td></tr><tr><td style="padding:26px 28px 8px;font:700 21px Arial,sans-serif;color:#183a35">${escapeHtml(t.contactTitle)}</td></tr><tr><td style="padding:0 28px 18px;font:14px/1.6 Arial,sans-serif;color:#60766d">${escapeHtml(t.contactFrom)}</td></tr>${section(t.name, escapeHtml(shownName))}${section(t.email, escapeHtml(email || t.anonymous))}${section(language === 'en' ? 'Message' : language === 'nah' ? 'Tlajtol' : 'Mensaje', escapeHtml(message))}</table><p style="max-width:640px;margin:14px auto;color:#81938b;font:12px Arial,sans-serif">Swira · ${escapeHtml(subject)}</p></body></html>`;
  return { subject, plainText, html, ...(email ? { replyTo: email } : {}) };
}

export function validateContactBody(body, language) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return { error: 'Revisa el mensaje e inténtalo de nuevo.' };
  if (Object.keys(body).some((key) => !['name', 'email', 'message', 'language'].includes(key))) return { error: 'Hay un dato que no reconocemos. Revisa el formulario e inténtalo de nuevo.' };
  if (body.language !== undefined && !['es', 'en', 'nah'].includes(body.language)) return { error: 'El idioma del mensaje no es válido.' };
  const name = cleanText(body.name, 80);
  const email = cleanText(body.email, 254).toLowerCase();
  const message = cleanText(body.message, 3000);
  if ((body.name !== undefined && typeof body.name !== 'string')
    || (body.email !== undefined && typeof body.email !== 'string')
    || typeof body.message !== 'string') return { error: 'Revisa los datos del mensaje e inténtalo de nuevo.' };
  if ((typeof body.name === 'string' && body.name.trim().length > 80)
    || (typeof body.email === 'string' && body.email.trim().length > 254)
    || (typeof body.message === 'string' && body.message.trim().length > 3000)) return { error: 'Revisa el tamaño del mensaje e inténtalo de nuevo.' };
  if (name && /[\r\n\0]/.test(name)) return { error: 'Revisa el nombre e inténtalo de nuevo.' };
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: 'Escribe un correo válido o deja el campo vacío.' };
  if (!message) return { error: 'Escribe un mensaje antes de enviarlo.' };
  if (message.length < 2) return { error: 'Escribe un mensaje un poco más detallado.' };
  if (/[\0]/.test(message)) return { error: 'Revisa el contenido del mensaje.' };
  return { value: { name, email, message, language } };
}

export function validateGuideBody(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return null;
  if (Object.keys(body).some((key) => !['profileName', 'summary', 'explanations', 'recommendations', 'clinicalProbability', 'behavioralProbability', 'refreshedAt', 'language'].includes(key))) return null;
  if (body.language !== undefined && !['es', 'en', 'nah'].includes(body.language)) return null;
  const name = cleanText(body.profileName, 160);
  const summary = cleanText(body.summary, 5000);
  const readList = (value) => {
    if (value === undefined) return [];
    if (!Array.isArray(value) || value.length > 30 || value.some((item) => typeof item !== 'string' || item.trim().length > 2000)) return null;
    return value.map((item) => item.trim()).filter(Boolean);
  };
  const explanations = readList(body.explanations);
  const recommendations = readList(body.recommendations);
  const clinical = body.clinicalProbability;
  const behavioral = body.behavioralProbability;
  if (!name || name.length > 160 || !summary || summary.length > 5000 || !explanations || !recommendations
    || typeof clinical !== 'number' || !Number.isFinite(clinical) || clinical < 0 || clinical > 100
    || typeof behavioral !== 'number' || !Number.isFinite(behavioral) || behavioral < 0 || behavioral > 100) return null;
  const timestamp = typeof body.refreshedAt === 'string' && !Number.isNaN(Date.parse(body.refreshedAt)) ? body.refreshedAt : '';
  return { name, summary, explanations, recommendations, clinical, behavioral, timestamp };
}

export function makeGuideEmail(guide, language) {
  const t = copy[language];
  const subjectName = guide.name.replace(/[\r\n]/g, ' ').slice(0, 100);
  const listText = (items) => items.length ? items.map((item) => `• ${item}`).join('\n\n') : '—';
  const plainText = [
    t.guideTitle(guide.name), t.guideIntro, '',
    `${t.clinical}: ${guide.clinical.toFixed(2)}%`,
    `${t.behavioral}: ${guide.behavioral.toFixed(2)}%`,
    guide.timestamp ? `${t.updated}: ${new Intl.DateTimeFormat(language === 'en' ? 'en-US' : 'es-MX', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(guide.timestamp))}` : '',
    '', t.summary, guide.summary, '', t.explanations, listText(guide.explanations), '',
    t.recommendations, listText(guide.recommendations), '', `${t.disclaimerTitle} ${t.disclaimer}`,
  ].filter((line) => line !== undefined).join('\n');

  const itemList = (items) => items.length
    ? `<ul style="margin:0;padding-left:20px">${items.map((item) => `<li style="margin:0 0 12px;line-height:1.65">${escapeHtml(item)}</li>`).join('')}</ul>`
    : '<p style="margin:0">—</p>';
  const viewedDate = guide.timestamp ? new Intl.DateTimeFormat(language === 'en' ? 'en-US' : 'es-MX', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(guide.timestamp)) : '';
  const html = `<!doctype html><html lang="${language}"><body style="margin:0;background:#f3f8f5;padding:24px"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:680px;margin:auto;background:#fff;border:1px solid #e1ece6;border-radius:18px;overflow:hidden"><tr><td style="padding:22px 28px;background:#eaf6f1;color:#176d5d;font:800 23px Arial,sans-serif">swira<span style="color:#31a985">.</span></td></tr><tr><td style="padding:28px 28px 8px;font:700 25px/1.25 Arial,sans-serif;color:#183a35">${escapeHtml(t.guideTitle(guide.name))}</td></tr><tr><td style="padding:0 28px 20px;font:14px/1.6 Arial,sans-serif;color:#60766d">${escapeHtml(t.guideIntro)}</td></tr><tr><td style="padding:0 28px 18px"><table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr><td width="50%" style="padding:16px;background:#eff8f3;border:1px solid #d9eee3;border-radius:12px;color:#45675a;font:13px Arial,sans-serif">🩺 ${escapeHtml(t.clinical)}<strong style="display:block;margin-top:8px;color:#176d5d;font:bold 25px Arial,sans-serif">${guide.clinical.toFixed(2)}%</strong></td><td width="10"></td><td width="50%" style="padding:16px;background:#eff7fb;border:1px solid #dcebf3;border-radius:12px;color:#45675a;font:13px Arial,sans-serif">🌿 ${escapeHtml(t.behavioral)}<strong style="display:block;margin-top:8px;color:#176d5d;font:bold 25px Arial,sans-serif">${guide.behavioral.toFixed(2)}%</strong></td></tr></table></td></tr>${viewedDate ? `<tr><td style="padding:0 28px 8px;font:12px Arial,sans-serif;color:#71867e">${escapeHtml(t.updated)}: ${escapeHtml(viewedDate)}</td></tr>` : ''}${section(t.summary, escapeHtml(guide.summary))}${section(t.explanations, itemList(guide.explanations))}${section(t.recommendations, itemList(guide.recommendations))}<tr><td style="padding:18px 28px;background:#f2f8f4;border-top:1px solid #e1ece6;font:12px/1.6 Arial,sans-serif;color:#61766d"><strong style="color:#315f4c">${escapeHtml(t.disclaimerTitle)}</strong> ${escapeHtml(t.disclaimer)}</td></tr></table><p style="max-width:680px;margin:14px auto;color:#81938b;font:12px Arial,sans-serif">Swira · ${escapeHtml(t.guideSubject(subjectName))}</p></body></html>`;
  return { subject: t.guideSubject(subjectName), plainText, html };
}
