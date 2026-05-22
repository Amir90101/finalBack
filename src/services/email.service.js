const crypto = require('crypto');
const { Resend } = require('resend');

const resend = process.env.RESEND_API_KEY
  ? new Resend(process.env.RESEND_API_KEY)
  : null;

// Базовый URL фронтенда (для ссылок в письмах)
const FRONTEND_URL =
  (process.env.FRONTEND_URL || 'http://localhost:5173').replace(/\/$/, '');

// ─────────────────────────────────────────────────────────────
// SEND EMAIL
// ─────────────────────────────────────────────────────────────

async function sendEmail(options) {
  if (!resend) {
    console.log('[Email] Skipped — no RESEND_API_KEY configured');
    return;
  }

  try {
    const from =
      (process.env.EMAIL_FROM || 'onboarding@resend.dev').trim();

    const result = await resend.emails.send({
      from: `LeanStock <${from}>`,
      ...options,
    });

    console.log('[Email] Sent:', result);
    return result;
  } catch (err) {
    console.error('[Email] Resend error:', err);
    throw err;
  }
}

// ─────────────────────────────────────────────────────────────
// TOKEN GENERATOR
// ─────────────────────────────────────────────────────────────

function generateToken() {
  return crypto.randomBytes(32).toString('hex');
}

// ─────────────────────────────────────────────────────────────
// SHARED BUTTON STYLE
// ─────────────────────────────────────────────────────────────

const btnStyle = `
  display:inline-block;
  padding:12px 24px;
  background:#4f46e5;
  color:#ffffff;
  border-radius:8px;
  text-decoration:none;
  font-weight:600;
  font-size:14px;
  margin-top:20px;
`;

const wrapperStyle = `
  font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;
  max-width:520px;
  margin:0 auto;
  padding:40px 32px;
  background:#ffffff;
  border:1px solid #e2e8f0;
  border-radius:12px;
`;

// ─────────────────────────────────────────────────────────────
// TEMPLATES
// ─────────────────────────────────────────────────────────────

function verificationEmailHtml(name, verifyUrl) {
  return `
    <div style="${wrapperStyle}">
      <h2 style="color:#1e293b;margin-bottom:8px;">📦 LeanStock</h2>
      <h1 style="color:#1e293b;font-size:22px;">Подтвердите email</h1>
      <p style="color:#475569;">Привет, <strong>${name}</strong>!</p>
      <p style="color:#475569;">
        Для активации вашего аккаунта LeanStock нажмите кнопку ниже.
        Ссылка действует <strong>24 часа</strong>.
      </p>
      <a href="${verifyUrl}" style="${btnStyle}">Подтвердить Email</a>
      <p style="color:#94a3b8;font-size:12px;margin-top:28px;">
        Если вы не регистрировались — просто проигнорируйте это письмо.
      </p>
    </div>
  `;
}

function passwordResetEmailHtml(name, resetUrl) {
  return `
    <div style="${wrapperStyle}">
      <h2 style="color:#1e293b;margin-bottom:8px;">📦 LeanStock</h2>
      <h1 style="color:#1e293b;font-size:22px;">Сброс пароля</h1>
      <p style="color:#475569;">Привет, <strong>${name}</strong>!</p>
      <p style="color:#475569;">
        Мы получили запрос на сброс пароля вашего аккаунта.
        Ссылка действует <strong>1 час</strong>.
      </p>
      <a href="${resetUrl}" style="${btnStyle}">Сменить пароль</a>
      <p style="color:#94a3b8;font-size:12px;margin-top:28px;">
        Если вы не запрашивали сброс пароля — проигнорируйте это письмо.
        Ваш пароль останется без изменений.
      </p>
    </div>
  `;
}

function passwordChangedEmailHtml(name) {
  return `
    <div style="${wrapperStyle}">
      <h2 style="color:#1e293b;margin-bottom:8px;">📦 LeanStock</h2>
      <h1 style="color:#1e293b;font-size:22px;">✅ Пароль изменён</h1>
      <p style="color:#475569;">Привет, <strong>${name}</strong>!</p>
      <p style="color:#475569;">
        Пароль вашего аккаунта LeanStock был успешно изменён.
      </p>
      <p style="color:#ef4444;font-weight:600;">
        Если вы не меняли пароль — немедленно свяжитесь с поддержкой,
        так как ваш аккаунт мог быть скомпрометирован.
      </p>
      <p style="color:#94a3b8;font-size:12px;margin-top:28px;">
        Это автоматическое уведомление безопасности от LeanStock.
      </p>
    </div>
  `;
}

// ─────────────────────────────────────────────────────────────
// SEND VERIFICATION EMAIL
// ─────────────────────────────────────────────────────────────

async function sendVerificationEmail(user) {
  const token = generateToken();

  // Ссылка ведёт на фронтенд-страницу /verify-email
  const verifyUrl = `${FRONTEND_URL}/verify-email?token=${token}`;

  await sendEmail({
    to: user.email,
    subject: 'Подтвердите ваш аккаунт LeanStock',
    html: verificationEmailHtml(user.firstName, verifyUrl),
  });

  return token;
}

// ─────────────────────────────────────────────────────────────
// SEND PASSWORD RESET EMAIL
// ─────────────────────────────────────────────────────────────

async function sendPasswordResetEmail(user) {
  const token = generateToken();

  // Ссылка ведёт на фронтенд-страницу /reset-password
  const resetUrl = `${FRONTEND_URL}/reset-password?token=${token}`;

  await sendEmail({
    to: user.email,
    subject: 'Сброс пароля LeanStock',
    html: passwordResetEmailHtml(user.firstName, resetUrl),
  });

  return token;
}

// ─────────────────────────────────────────────────────────────
// SEND PASSWORD CHANGED NOTIFICATION
// ─────────────────────────────────────────────────────────────

async function sendPasswordChangedEmail(user) {
  await sendEmail({
    to: user.email,
    subject: '✅ Ваш пароль LeanStock изменён',
    html: passwordChangedEmailHtml(user.firstName),
  });
}

module.exports = {
  sendEmail,
  generateToken,
  verificationEmailHtml,
  passwordResetEmailHtml,
  passwordChangedEmailHtml,
  sendVerificationEmail,
  sendPasswordResetEmail,
  sendPasswordChangedEmail,
};
