import { query } from '../config/database';
import { sendEmail } from './email.service';
import { logger } from '../utils/logger';

export class ContactError extends Error {
  constructor(message: string, public status = 400) { super(message); }
}

const CATEGORIES = ['general', 'support', 'sales', 'partnership', 'press', 'feedback', 'other'];
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));

/**
 * Contact form: stores the message (so nothing is lost if email delivery fails) and notifies
 * the inbox in CONTACT_INBOX (default support@ecobserve.com). Retained 2 years (DATA_RETENTION.md).
 */
export async function submitContactMessage(body: any) {
  const name = String(body?.name || '').trim().slice(0, 200);
  const email = String(body?.email || '').trim().toLowerCase().slice(0, 255);
  const subject = String(body?.subject || '').trim().slice(0, 300);
  const message = String(body?.message || '').trim().slice(0, 5000);
  const category = CATEGORIES.includes(body?.category) ? body.category : 'general';
  if (!name || !subject || !message) throw new ContactError('Name, subject and message are required');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new ContactError('Please enter a valid email address');
  // Simple honeypot: bots fill the hidden "website" field.
  if (body?.website) return { id: null };

  const rows = await query<{ id: string }>(
    `INSERT INTO contact_messages (name, email, category, subject, message) VALUES ($1, $2, $3, $4, $5) RETURNING id`,
    [name, email, category, subject, message]
  );
  const inbox = process.env.CONTACT_INBOX || 'support@ecobserve.com';
  sendEmail({
    to: inbox,
    subject: `[Contact: ${category}] ${subject}`,
    html: `<p><b>From:</b> ${esc(name)} &lt;${esc(email)}&gt;</p><p><b>Category:</b> ${esc(category)}</p><p>${esc(message).replace(/\n/g, '<br>')}</p><p>Message ID ${rows[0].id}</p>`,
  }).catch((e) => logger.error('Contact notification email failed (message is stored)', e));
  return { id: rows[0].id };
}
