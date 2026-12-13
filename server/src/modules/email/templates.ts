export interface EmailContent {
  subject: string;
  text: string;
  html: string;
}

// The name comes from the user: without escaping, "<script>" in a name would become HTML.
function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function verificationCodeEmail(name: string, code: string): EmailContent {
  return {
    subject: 'Your Boardly verification code',
    text: `Hi ${name},\n\nYour Boardly verification code is ${code}. It expires in 10 minutes.\n\nIf you didn't sign up, ignore this email.`,
    html: `<p>Hi ${escapeHtml(name)},</p>
<p>Your Boardly verification code is:</p>
<p style="font-size:24px;font-weight:bold;letter-spacing:4px">${code}</p>
<p>It expires in 10 minutes. If you didn't sign up, ignore this email.</p>`,
  };
}

export function passwordResetEmail(name: string, resetUrl: string): EmailContent {
  return {
    subject: 'Reset your Boardly password',
    text: `Hi ${name},\n\nReset your password with this link (valid for 15 minutes):\n${resetUrl}\n\nIf you didn't ask for this, ignore this email; your password stays the same.`,
    html: `<p>Hi ${escapeHtml(name)},</p>
<p><a href="${escapeHtml(resetUrl)}">Reset your password</a> (valid for 15 minutes).</p>
<p>If you didn't ask for this, ignore this email; your password stays the same.</p>`,
  };
}
