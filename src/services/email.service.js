const { Resend } = require('resend');

const resend = process.env.RESEND_API_KEY
  ? new Resend(process.env.RESEND_API_KEY)
  : null;

async function sendEmail(options) {
  if (!resend) {
    console.log('Email skipped (no RESEND_API_KEY)');
    return;
  }

  return resend.emails.send(options);
}

function verificationEmailHtml(name, token) {
  return `
    <h1>Verify your email</h1>
    <p>Hello ${name}</p>
    <p>Your verification token:</p>
    <code>${token}</code>
  `;
}

function passwordResetEmailHtml(name, token) {
  return `
    <h1>Password reset</h1>
    <p>Hello ${name}</p>
    <p>Your password reset token:</p>
    <code>${token}</code>
  `;
}

module.exports = {
  sendEmail,
  verificationEmailHtml,
  passwordResetEmailHtml,
};