export function studentInviteEmail(params: {
  appUrl: string;
  inviteUrl: string;
  collegeName: string;
  expiresInHours: number;
}): { subject: string; text: string; html: string } {
  const subject = `You're invited to AwareCampus — ${params.collegeName}`;
  const text = [
    `${params.collegeName} invited you to AwareCampus.`,
    '',
    `Accept your invite (expires in ${params.expiresInHours} hours):`,
    params.inviteUrl,
    '',
    'If you did not expect this, you can ignore this email.',
  ].join('\n');

  const html = `<!DOCTYPE html>
<html>
<body style="font-family: system-ui, sans-serif; line-height: 1.5; color: #1a1a1a;">
  <p><strong>${escapeHtml(params.collegeName)}</strong> invited you to AwareCampus.</p>
  <p><a href="${escapeHtml(params.inviteUrl)}" style="display:inline-block;padding:12px 20px;background:#1B6B57;color:#fff;text-decoration:none;border-radius:10px;">Accept invite</a></p>
  <p style="color:#666;font-size:14px;">This link expires in ${params.expiresInHours} hours.</p>
  <p style="color:#666;font-size:13px;"><a href="${escapeHtml(params.appUrl)}">AwareCampus</a></p>
</body>
</html>`;

  return { subject, text, html };
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
