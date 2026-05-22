// src/services/auth.service.js
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { v4: uuidv4 } = require('uuid');

const prisma = require('../utils/prisma');

const {
  sendVerificationEmail,
  sendPasswordResetEmail,
  sendPasswordChangedEmail,
} = require('./email.service');

const JWT_SECRET = process.env.JWT_SECRET || 'dev-secret-change-me';

const JWT_EXPIRES_IN =
  process.env.JWT_EXPIRES_IN || '15m';

const JWT_REFRESH_EXPIRES_IN =
  process.env.JWT_REFRESH_EXPIRES_IN || '7d';

// ─────────────────────────────────────────────────────────────
// JWT HELPERS
// ─────────────────────────────────────────────────────────────

function signAccess(userId, tenantId, role) {
  return jwt.sign(
    {
      sub: userId,
      tenantId,
      role,
    },
    JWT_SECRET,
    {
      expiresIn: JWT_EXPIRES_IN,
    }
  );
}

function signRefresh(userId) {
  return jwt.sign(
    {
      sub: userId,
      type: 'refresh',
    },
    JWT_SECRET,
    {
      expiresIn: JWT_REFRESH_EXPIRES_IN,
    }
  );
}

function verifyToken(token) {
  return jwt.verify(token, JWT_SECRET);
}

// ─────────────────────────────────────────────────────────────
// REGISTER
// ─────────────────────────────────────────────────────────────

async function register({
  tenantName,
  tenantSlug,
  email,
  password,
  firstName,
  lastName,
}) {
  const existingTenant =
    await prisma.tenant.findUnique({
      where: {
        slug: tenantSlug,
      },
    });

  if (existingTenant) {
    throw {
      code: 'CONFLICT',
      message: 'Tenant slug already taken',
    };
  }

  const passwordHash =
    await bcrypt.hash(password, 12);

  const verifyExpiry =
    new Date(Date.now() + 24 * 60 * 60 * 1000);

  const tenant =
    await prisma.tenant.create({
      data: {
        name: tenantName,
        slug: tenantSlug,
      },
    });

  const user =
    await prisma.user.create({
      data: {
        tenantId: tenant.id,
        email,
        passwordHash,
        firstName,
        lastName,
        role: 'TENANT_ADMIN',
        isVerified: false,
      },
    });

  const token =
    await sendVerificationEmail({
      email,
      firstName,
    });

  await prisma.authToken.create({
    data: {
      userId: user.id,
      type: 'EMAIL_VERIFY',
      token,
      expiresAt: verifyExpiry,
    },
  });

  return {
    tenantId: tenant.id,
    userId: user.id,
  };
}

// ─────────────────────────────────────────────────────────────
// REGISTER USER (join existing tenant)
// ─────────────────────────────────────────────────────────────

async function registerUser({
  tenantSlug,
  email,
  password,
  firstName,
  lastName,
}) {
  const tenant = await prisma.tenant.findUnique({
    where: { slug: tenantSlug },
  });

  if (!tenant) {
    throw {
      code: 'NOT_FOUND',
      message: 'Organization not found',
    };
  }

  const existingUser = await prisma.user.findUnique({
    where: {
      tenantId_email: {
        tenantId: tenant.id,
        email,
      },
    },
  });

  if (existingUser) {
    throw {
      code: 'CONFLICT',
      message: 'Email already registered in this organization',
    };
  }

  const passwordHash = await bcrypt.hash(password, 12);

  const verifyExpiry = new Date(Date.now() + 24 * 60 * 60 * 1000);

  const user = await prisma.user.create({
    data: {
      tenantId: tenant.id,
      email,
      passwordHash,
      firstName,
      lastName,
      role: 'USER',
      isVerified: false,
    },
  });

  const token = await sendVerificationEmail({ email, firstName });

  await prisma.authToken.create({
    data: {
      userId: user.id,
      type: 'EMAIL_VERIFY',
      token,
      expiresAt: verifyExpiry,
    },
  });

  return {
    tenantId: tenant.id,
    userId: user.id,
  };
}

// ─────────────────────────────────────────────────────────────
// VERIFY EMAIL
// ─────────────────────────────────────────────────────────────

async function verifyEmail(token) {
  const record =
    await prisma.authToken.findUnique({
      where: {
        token,
      },
    });

  if (
    !record ||
    record.type !== 'EMAIL_VERIFY'
  ) {
    throw {
      code: 'NOT_FOUND',
      message: 'Invalid token',
    };
  }

  if (record.expiresAt < new Date()) {
    throw {
      code: 'BAD_REQUEST',
      message: 'Token expired',
    };
  }

  if (record.usedAt) {
    throw {
      code: 'BAD_REQUEST',
      message: 'Token already used',
    };
  }

  await prisma.$transaction([
    prisma.user.update({
      where: {
        id: record.userId,
      },
      data: {
        isVerified: true,
      },
    }),

    prisma.authToken.update({
      where: {
        id: record.id,
      },
      data: {
        usedAt: new Date(),
      },
    }),
  ]);
}

// ─────────────────────────────────────────────────────────────
// LOGIN
// ─────────────────────────────────────────────────────────────

async function login({
  email,
  password,
  tenantSlug,
}) {
  const tenant =
    await prisma.tenant.findUnique({
      where: {
        slug: tenantSlug,
      },
    });

  if (!tenant) {
    throw {
      code: 'UNAUTHORIZED',
      message: 'Invalid credentials',
    };
  }

  const user =
    await prisma.user.findUnique({
      where: {
        tenantId_email: {
          tenantId: tenant.id,
          email,
        },
      },
    });

  if (!user || !user.isActive) {
    throw {
      code: 'UNAUTHORIZED',
      message: 'Invalid credentials',
    };
  }

  if (!user.isVerified) {
    throw {
      code: 'FORBIDDEN',
      message: 'Email not verified',
    };
  }

  const valid =
    await bcrypt.compare(
      password,
      user.passwordHash
    );

  if (!valid) {
    throw {
      code: 'UNAUTHORIZED',
      message: 'Invalid credentials',
    };
  }

  const refreshRaw = uuidv4();

  await prisma.$transaction([
    prisma.user.update({
      where: {
        id: user.id,
      },
      data: {
        lastLoginAt: new Date(),
      },
    }),

    prisma.authToken.create({
      data: {
        userId: user.id,
        type: 'REFRESH',
        token: refreshRaw,
        expiresAt:
          new Date(
            Date.now() +
            7 * 24 * 60 * 60 * 1000
          ),
      },
    }),
  ]);

  return {
    accessToken: signAccess(
      user.id,
      tenant.id,
      user.role
    ),

    refreshToken: refreshRaw,

    user: {
      id: user.id,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      role: user.role,
    },
  };
}

// ─────────────────────────────────────────────────────────────
// REFRESH
// ─────────────────────────────────────────────────────────────

async function refresh(rawToken) {
  const record =
    await prisma.authToken.findUnique({
      where: {
        token: rawToken,
      },
    });

  if (
    !record ||
    record.type !== 'REFRESH'
  ) {
    throw {
      code: 'UNAUTHORIZED',
      message: 'Invalid refresh token',
    };
  }

  if (record.expiresAt < new Date()) {
    throw {
      code: 'UNAUTHORIZED',
      message: 'Refresh token expired',
    };
  }

  if (record.usedAt) {
    await prisma.authToken.deleteMany({
      where: {
        userId: record.userId,
        type: 'REFRESH',
      },
    });

    throw {
      code: 'UNAUTHORIZED',
      message:
        'Token reuse detected — please login again',
    };
  }

  const user =
    await prisma.user.findUnique({
      where: {
        id: record.userId,
      },
    });

  const newRaw = uuidv4();

  await prisma.$transaction([
    prisma.authToken.update({
      where: {
        id: record.id,
      },
      data: {
        usedAt: new Date(),
      },
    }),

    prisma.authToken.create({
      data: {
        userId: user.id,
        type: 'REFRESH',
        token: newRaw,
        expiresAt:
          new Date(
            Date.now() +
            7 * 24 * 60 * 60 * 1000
          ),
      },
    }),
  ]);

  return {
    accessToken: signAccess(
      user.id,
      user.tenantId,
      user.role
    ),

    refreshToken: newRaw,
  };
}

// ─────────────────────────────────────────────────────────────
// LOGOUT
// ─────────────────────────────────────────────────────────────

async function logout(rawToken) {
  await prisma.authToken.deleteMany({
    where: {
      token: rawToken,
      type: 'REFRESH',
    },
  });
}

// ─────────────────────────────────────────────────────────────
// FORGOT PASSWORD
// ─────────────────────────────────────────────────────────────

async function requestPasswordReset({
  email,
  tenantSlug,
}) {
  console.log('RESET START');

  const tenant =
    await prisma.tenant.findUnique({
      where: {
        slug: tenantSlug,
      },
    });

  console.log('TENANT:', tenant);

  if (!tenant) {
    console.log('TENANT NOT FOUND');
    return;
  }

  const user =
    await prisma.user.findUnique({
      where: {
        tenantId_email: {
          tenantId: tenant.id,
          email,
        },
      },
    });

  console.log('USER:', user);

  if (!user) {
    console.log('USER NOT FOUND');
    return;
  }

  const token =
    await sendPasswordResetEmail({
      email: user.email,
      firstName: user.firstName,
    });

  console.log('RESET TOKEN:', token);

  await prisma.authToken.create({
    data: {
      userId: user.id,
      type: 'PASSWORD_RESET',
      token,
      expiresAt:
        new Date(
          Date.now() + 60 * 60 * 1000
        ),
    },
  });

  console.log('PASSWORD RESET TOKEN SAVED');
}
// ─────────────────────────────────────────────────────────────
// RESET PASSWORD
// ─────────────────────────────────────────────────────────────

async function resetPassword({
  token,
  newPassword,
}) {
  const record =
    await prisma.authToken.findUnique({
      where: {
        token,
      },
    });

  if (
    !record ||
    record.type !== 'PASSWORD_RESET'
  ) {
    throw {
      code: 'NOT_FOUND',
      message: 'Invalid token',
    };
  }

  if (record.expiresAt < new Date()) {
    throw {
      code: 'BAD_REQUEST',
      message: 'Token expired',
    };
  }

  if (record.usedAt) {
    throw {
      code: 'BAD_REQUEST',
      message: 'Token already used',
    };
  }

  const hash =
    await bcrypt.hash(newPassword, 12);

  // Получаем пользователя для отправки письма
  const user = await prisma.user.findUnique({
    where: { id: record.userId },
    select: { email: true, firstName: true },
  });

  await prisma.$transaction([
    prisma.user.update({
      where: {
        id: record.userId,
      },
      data: {
        passwordHash: hash,
      },
    }),

    prisma.authToken.update({
      where: {
        id: record.id,
      },
      data: {
        usedAt: new Date(),
      },
    }),

    prisma.authToken.deleteMany({
      where: {
        userId: record.userId,
        type: 'REFRESH',
      },
    }),
  ]);

  // Отправляем подтверждение смены пароля (не блокируем ответ)
  if (user) {
    sendPasswordChangedEmail(user).catch((err) =>
      console.error('[Auth] Failed to send password-changed email:', err)
    );
  }
}

module.exports = {
  register,
  registerUser,
  verifyEmail,
  login,
  refresh,
  logout,
  requestPasswordReset,
  resetPassword,
  verifyToken,
};