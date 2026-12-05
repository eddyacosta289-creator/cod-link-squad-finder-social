import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express, { type NextFunction, type Request, type Response } from 'express';

type PlayerRole = 'Rusher' | 'Sniper' | 'IGL' | 'Soporte' | 'Flex';
type PrivacyLevel = 'todos' | 'amigos' | 'solo_yo';
type ContactPrivacyMode = 'publico' | 'privado';

interface PrivacySettings {
  badges: PrivacyLevel;
  rank: PrivacyLevel;
  friends: PrivacyLevel;
  wall: PrivacyLevel;
  gifts: PrivacyLevel;
  contactMode?: ContactPrivacyMode;
}

interface UserGiftRecord {
  giftId: string;
  count: number;
  direction: 'received' | 'sent';
  fromOrToTag: string;
  lastDateLabel: string;
}

interface UserProfile {
  id: string;
  email?: string;
  recoveryEmail?: string;
  phone?: string;
  authProvider?: 'password' | 'google';
  gamerTag: string;
  codUid: string;
  role: PlayerRole;
  statusText: string;
  avatarUrl: string;
  equippedRankId: string;
  unlockedRankIds: string[];
  isVip: boolean;
  isFounder?: boolean;
  linkCoins: number;
  receivedGifts: UserGiftRecord[];
  sentGifts: UserGiftRecord[];
  privacy: PrivacySettings;
  friendIds: string[];
  pendingFriendIds: string[];
  onboardingCompleted: boolean;
  createdAt: string;
}

interface StoredAccount {
  id: string;
  email: string;
  recoveryEmailLower?: string;
  phoneNormalized?: string;
  gamerTagLower: string;
  authProvider: 'password' | 'google';
  googleSub?: string;
  passwordSalt?: string;
  passwordHash?: string;
  profile: UserProfile;
}

interface AccountsStore {
  accounts: StoredAccount[];
}

const FOUNDER_GAMER_TAG = 'Eddyboom28';
const SESSION_COOKIE_NAME = 'codlink_session';
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const SESSION_SECRET =
  process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');

const DATA_DIR = path.resolve(process.cwd(), 'data');
const ACCOUNTS_FILE = path.resolve(DATA_DIR, 'accounts.json');

const VALID_ROLES = new Set<PlayerRole>([
  'Rusher',
  'Sniper',
  'IGL',
  'Soporte',
  'Flex',
]);
const VALID_PRIVACY = new Set<PrivacyLevel>(['todos', 'amigos', 'solo_yo']);

const DEFAULT_AVATARS = new Set<string>([
  '/src/assets/images/operator_avatar_ghost_1795576668165.jpg',
  '/src/assets/images/operator_avatar_valkyrie_1795576668685.jpg',
]);

function isFounderTag(tag: string): boolean {
  return tag.trim().toLowerCase() === FOUNDER_GAMER_TAG.toLowerCase();
}

function readAccountsStore(): AccountsStore {
  if (!ACCOUNTS_FILE.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Invalid accounts storage path');
  }
  try {
    if (!fs.existsSync(ACCOUNTS_FILE)) {
      return { accounts: [] };
    }
    const raw = fs.readFileSync(ACCOUNTS_FILE, 'utf8');
    const parsed = JSON.parse(raw) as AccountsStore;
    if (!parsed || !Array.isArray(parsed.accounts)) {
      return { accounts: [] };
    }
    return parsed;
  } catch {
    return { accounts: [] };
  }
}

function writeAccountsStore(store: AccountsStore): void {
  if (!ACCOUNTS_FILE.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Invalid accounts storage path');
  }
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  fs.writeFileSync(ACCOUNTS_FILE, JSON.stringify(store, null, 2), 'utf8');
}

function hashPassword(password: string, saltHex: string): string {
  return crypto.scryptSync(password, saltHex, 64).toString('hex');
}

function verifyPassword(
  password: string,
  saltHex: string,
  expectedHashHex: string
): boolean {
  const actualBuf = Buffer.from(hashPassword(password, saltHex), 'hex');
  const expectedBuf = Buffer.from(expectedHashHex, 'hex');
  if (actualBuf.length !== expectedBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(actualBuf, expectedBuf);
}

function signSessionToken(uid: string): string {
  const payload = Buffer.from(
    JSON.stringify({ uid, exp: Date.now() + SESSION_TTL_MS }),
    'utf8'
  ).toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('base64url');
  return `${payload}.${sig}`;
}

function verifySessionToken(token: string): { uid: string } | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  if (!payload || !sig) return null;
  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('base64url');
  const sigBuf = Buffer.from(sig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (
    sigBuf.length !== expectedBuf.length ||
    !crypto.timingSafeEqual(sigBuf, expectedBuf)
  ) {
    return null;
  }
  try {
    const decoded = JSON.parse(
      Buffer.from(payload, 'base64url').toString('utf8')
    ) as { uid?: string; exp?: number };
    if (
      !decoded.uid ||
      typeof decoded.exp !== 'number' ||
      decoded.exp < Date.now()
    ) {
      return null;
    }
    return { uid: decoded.uid };
  } catch {
    return null;
  }
}

function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!cookieHeader) return out;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) {
      out[key] = decodeURIComponent(val);
    }
  }
  return out;
}

function isHttpsRequest(req: Request): boolean {
  const forwardedProto = String(req.headers['x-forwarded-proto'] || '')
    .split(',')[0]
    .trim()
    .toLowerCase();
  return req.secure || forwardedProto === 'https';
}

function setSessionCookie(req: Request, res: Response, token: string): void {
  const maxAgeSec = Math.floor(SESSION_TTL_MS / 1000);
  const https = isHttpsRequest(req);
  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    `Max-Age=${maxAgeSec}`,
    https ? 'SameSite=None' : 'SameSite=Lax',
  ];
  if (https) {
    parts.push('Secure', 'Partitioned');
  }
  res.append('Set-Cookie', parts.join('; '));
}

function clearSessionCookie(req: Request, res: Response): void {
  const https = isHttpsRequest(req);
  const parts = [
    `${SESSION_COOKIE_NAME}=`,
    'Path=/',
    'HttpOnly',
    'Max-Age=0',
    https ? 'SameSite=None' : 'SameSite=Lax',
  ];
  if (https) {
    parts.push('Secure', 'Partitioned');
  }
  res.append('Set-Cookie', parts.join('; '));
}

function getAuthenticatedAccount(req: Request): StoredAccount | null {
  let token: string | undefined;
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    token = authHeader.slice(7).trim();
  }
  if (!token) {
    const cookies = parseCookies(req.headers.cookie);
    token = cookies[SESSION_COOKIE_NAME];
  }
  if (!token) return null;
  const verified = verifySessionToken(token);
  if (!verified) return null;
  const store = readAccountsStore();
  return store.accounts.find((acc) => acc.id === verified.uid) ?? null;
}

function requireCsrfHeaderOrOrigin(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  const customHeader = req.headers['x-requested-with'];
  if (customHeader === 'XMLHttpRequest') {
    next();
    return;
  }
  const origin = req.headers.origin;
  const host = String(req.headers['x-forwarded-host'] || req.headers.host || '');
  if (origin && host) {
    try {
      const originHost = new URL(origin).host;
      if (originHost === host) {
        next();
        return;
      }
    } catch {
      // fall through
    }
  }
  res.status(403).json({ error: 'Solicitud no autorizada.' });
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email.length <= 120;
}

function normalizePhoneDigits(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw.replace(/\D/g, '');
}

function sanitizePhoneDisplay(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const cleaned = raw.trim().replace(/[^\d+\s()-]/g, '').slice(0, 24);
  const digits = normalizePhoneDigits(cleaned);
  if (digits.length < 7 || digits.length > 15) return '';
  return cleaned;
}

function maskEmail(email: string): string {
  const [local, domain = ''] = email.split('@');
  if (!local) return '***';
  const visible = local.slice(0, Math.min(2, local.length));
  return `${visible}***@${domain}`;
}

function maskPhone(phone: string): string {
  const digits = normalizePhoneDigits(phone);
  if (digits.length <= 4) return '****';
  return `***-***-${digits.slice(-4)}`;
}

function hmacDigestHex(salt: string, value: string): string {
  return crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(`${salt}:${value}`)
    .digest('hex');
}

function safeEqualHex(aHex: string, bHex: string): boolean {
  const aBuf = Buffer.from(aHex, 'hex');
  const bBuf = Buffer.from(bHex, 'hex');
  if (aBuf.length === 0 || aBuf.length !== bBuf.length) return false;
  return crypto.timingSafeEqual(aBuf, bBuf);
}

interface RecoveryChallengeRecord {
  challengeId: string;
  accountId: string;
  channel: 'email' | 'phone';
  maskedDestination: string;
  pendingPhoneDisplay?: string;
  pendingPhoneDigits?: string;
  otpSalt: string;
  otpHash: string;
  attempts: number;
  maxAttempts: number;
  expiresAt: number;
  verifiedResetTokenHash?: string;
  verifiedExpiresAt?: number;
}

const RECOVERY_CHALLENGES = new Map<string, RecoveryChallengeRecord>();
const RECOVERY_RATE_WINDOWS = new Map<string, { count: number; resetAt: number }>();

function pruneRecoveryMaps(now: number): void {
  for (const [id, rec] of RECOVERY_CHALLENGES.entries()) {
    const expiredOtp = !rec.verifiedResetTokenHash && rec.expiresAt < now;
    const expiredReset =
      Boolean(rec.verifiedResetTokenHash) &&
      (rec.verifiedExpiresAt ?? 0) < now;
    if (expiredOtp || expiredReset) {
      RECOVERY_CHALLENGES.delete(id);
    }
  }
  for (const [key, win] of RECOVERY_RATE_WINDOWS.entries()) {
    if (win.resetAt < now) {
      RECOVERY_RATE_WINDOWS.delete(key);
    }
  }
}

function checkRecoveryRateLimit(key: string): boolean {
  const now = Date.now();
  pruneRecoveryMaps(now);
  const existing = RECOVERY_RATE_WINDOWS.get(key);
  if (!existing || existing.resetAt < now) {
    RECOVERY_RATE_WINDOWS.set(key, {
      count: 1,
      resetAt: now + 15 * 60 * 1000,
    });
    return true;
  }
  if (existing.count >= 10) {
    return false;
  }
  existing.count += 1;
  return true;
}

function matchAccountByPhone(
  accounts: StoredAccount[],
  digits: string
): StoredAccount | undefined {
  if (!digits) return undefined;
  const exact = accounts.find(
    (a) =>
      a.phoneNormalized === digits ||
      normalizePhoneDigits(a.profile.phone) === digits
  );
  if (exact) return exact;
  if (digits.length >= 10) {
    const tail = digits.slice(-10);
    const tailMatches = accounts.filter((a) => {
      const stored =
        a.phoneNormalized || normalizePhoneDigits(a.profile.phone);
      return stored.length >= 10 && stored.slice(-10) === tail;
    });
    if (tailMatches.length === 1) return tailMatches[0];
  }
  return undefined;
}

function sanitizeAvatarUrl(raw: unknown): string {
  if (typeof raw !== 'string') {
    return '/src/assets/images/operator_avatar_ghost_1795576668165.jpg';
  }
  const trimmed = raw.trim();
  if (DEFAULT_AVATARS.has(trimmed)) {
    return trimmed;
  }
  if (/^https:\/\/[^\s<>"]+$/i.test(trimmed) && trimmed.length <= 500) {
    return trimmed;
  }
  if (
    /^data:image\/(png|jpeg|jpg|webp|gif);base64,[a-zA-Z0-9+/=]+$/.test(
      trimmed
    ) &&
    trimmed.length <= 2_500_000
  ) {
    return trimmed;
  }
  return '/src/assets/images/operator_avatar_ghost_1795576668165.jpg';
}

function sanitizeCodUid(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw.trim().slice(0, 24);
}

function sanitizeGamerTag(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (trimmed.length < 3 || trimmed.length > 24) return null;
  return trimmed;
}

function buildInitialProfile(params: {
  id: string;
  email: string;
  authProvider: 'password' | 'google';
  gamerTag: string;
  codUid: string;
  role: PlayerRole;
  avatarUrl: string;
}): UserProfile {
  const isFounder = isFounderTag(params.gamerTag);
  return {
    id: params.id,
    email: params.email,
    authProvider: params.authProvider,
    gamerTag: isFounder ? FOUNDER_GAMER_TAG : params.gamerTag,
    codUid: params.codUid,
    role: params.role,
    statusText: isFounder
      ? 'Fundador de COD LINK · Administración activa'
      : 'En línea · Disponible para Ranked',
    avatarUrl: sanitizeAvatarUrl(params.avatarUrl),
    equippedRankId: isFounder ? 'rank-12' : 'rank-05',
    unlockedRankIds: isFounder
      ? [
          'rank-01',
          'rank-02',
          'rank-03',
          'rank-04',
          'rank-05',
          'rank-06',
          'rank-07',
          'rank-08',
          'rank-09',
          'rank-10',
          'rank-11',
          'rank-12',
        ]
      : ['rank-01', 'rank-02', 'rank-03', 'rank-04', 'rank-05', 'rank-06'],
    isVip: isFounder,
    isFounder,
    linkCoins: isFounder ? 50000 : 120,
    receivedGifts: [
      {
        giftId: 'gift-01',
        count: 3,
        direction: 'received',
        fromOrToTag: 'Reyes_MX',
        lastDateLabel: 'Hoy',
      },
      {
        giftId: 'gift-05',
        count: 1,
        direction: 'received',
        fromOrToTag: 'Valkyrie_AR',
        lastDateLabel: 'Ayer',
      },
      {
        giftId: 'gift-10',
        count: 1,
        direction: 'received',
        fromOrToTag: 'Eddyboom28',
        lastDateLabel: 'Hoy',
      },
    ],
    sentGifts: [
      {
        giftId: 'gift-02',
        count: 2,
        direction: 'sent',
        fromOrToTag: 'KaelSniper',
        lastDateLabel: 'Hoy',
      },
    ],
    privacy: {
      badges: 'todos',
      rank: 'todos',
      friends: 'todos',
      wall: 'todos',
      gifts: 'todos',
      contactMode: 'publico',
    },
    friendIds: ['op-reyes'],
    pendingFriendIds: [],
    onboardingCompleted: true,
    createdAt: new Date().toISOString(),
  };
}

function getGoogleClientId(): string {
  return (
    process.env.GOOGLE_CLIENT_ID ||
    process.env.VITE_GOOGLE_CLIENT_ID ||
    ''
  ).trim();
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '3mb' }));

  app.get('/api/auth/providers', (_req, res) => {
    const googleClientId = getGoogleClientId();
    res.json({
      googleConfigured: Boolean(googleClientId),
      googleClientId,
    });
  });

  app.get('/api/auth/me', (req, res) => {
    const account = getAuthenticatedAccount(req);
    if (!account) {
      res.json({ authenticated: false, profile: null });
      return;
    }
    res.json({ authenticated: true, profile: account.profile });
  });

  app.post('/api/auth/register', requireCsrfHeaderOrOrigin, (req, res) => {
    const body = req.body as {
      gamerTag?: unknown;
      email?: unknown;
      password?: unknown;
      codUid?: unknown;
      role?: unknown;
      avatarUrl?: unknown;
    };

    const gamerTag = sanitizeGamerTag(body?.gamerTag);
    if (!gamerTag) {
      res.status(400).json({
        error: 'Ingresa un nombre de jugador válido (3 a 24 caracteres).',
      });
      return;
    }

    const email =
      typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
    if (!isValidEmail(email)) {
      res.status(400).json({ error: 'Ingresa un correo electrónico válido.' });
      return;
    }

    const password = typeof body?.password === 'string' ? body.password : '';
    if (password.length < 8 || password.length > 128 || !password.trim()) {
      res.status(400).json({
        error: 'La contraseña debe tener al menos 8 caracteres.',
      });
      return;
    }

    const role: PlayerRole = VALID_ROLES.has(body?.role as PlayerRole)
      ? (body.role as PlayerRole)
      : 'Rusher';
    const codUid = sanitizeCodUid(body?.codUid);
    if (!codUid || codUid.length < 4) {
      res.status(400).json({
        error: 'Ingresa tu ID de jugador de Call of Duty: Mobile.',
      });
      return;
    }
    const avatarUrl = sanitizeAvatarUrl(body?.avatarUrl);

    const store = readAccountsStore();
    const tagLower = gamerTag.toLowerCase();
    const existingByEmailIdx = store.accounts.findIndex((a) => a.email === email);
    if (existingByEmailIdx >= 0 && !isFounderTag(gamerTag)) {
      res.status(409).json({
        error:
          'Este correo ya está registrado. Cambia a "Entrar" para iniciar sesión.',
      });
      return;
    }

    const existingByTagIdx = store.accounts.findIndex(
      (a) => a.gamerTagLower === tagLower
    );
    if (existingByTagIdx >= 0 && !isFounderTag(gamerTag)) {
      res.status(409).json({
        error: 'Ese nombre de jugador ya está en uso. Elige otro o inicia sesión.',
      });
      return;
    }

    const salt = crypto.randomBytes(16).toString('hex');
    const hash = hashPassword(password, salt);

    const founderMatchIdx =
      existingByTagIdx >= 0 ? existingByTagIdx : existingByEmailIdx;
    if (isFounderTag(gamerTag) && founderMatchIdx >= 0) {
      const existing = store.accounts[founderMatchIdx];
      existing.email = email;
      existing.gamerTagLower = FOUNDER_GAMER_TAG.toLowerCase();
      existing.authProvider = 'password';
      existing.passwordSalt = salt;
      existing.passwordHash = hash;
      existing.profile = {
        ...existing.profile,
        email,
        gamerTag: FOUNDER_GAMER_TAG,
        isFounder: true,
        isVip: true,
        linkCoins: Math.max(existing.profile.linkCoins, 50000),
      };
      writeAccountsStore(store);
      const token = signSessionToken(existing.id);
      setSessionCookie(req, res, token);
      res.status(200).json({ profile: existing.profile, token });
      return;
    }

    const id = `usr-${crypto.randomUUID()}`;
    const profile = buildInitialProfile({
      id,
      email,
      authProvider: 'password',
      gamerTag,
      codUid,
      role,
      avatarUrl,
    });

    const newAccount: StoredAccount = {
      id,
      email,
      gamerTagLower: profile.gamerTag.toLowerCase(),
      authProvider: 'password',
      passwordSalt: salt,
      passwordHash: hash,
      profile,
    };

    store.accounts.push(newAccount);
    writeAccountsStore(store);

    const token = signSessionToken(id);
    setSessionCookie(req, res, token);
    res.status(201).json({ profile, token });
  });

  app.post('/api/auth/login', requireCsrfHeaderOrOrigin, (req, res) => {
    const body = req.body as {
      identifier?: unknown;
      email?: unknown;
      password?: unknown;
    };

    const rawIdentifier =
      typeof body?.identifier === 'string'
        ? body.identifier
        : typeof body?.email === 'string'
        ? body.email
        : '';
    const identifier = rawIdentifier.trim().toLowerCase();
    const password = typeof body?.password === 'string' ? body.password : '';

    if (!identifier || !password) {
      res.status(400).json({
        error: 'Ingresa tu correo o usuario y tu contraseña.',
      });
      return;
    }

    const store = readAccountsStore();
    let account = store.accounts.find(
      (a) => a.email === identifier || a.gamerTagLower === identifier
    );

    if (!account && isFounderTag(identifier) && password.length >= 8) {
      const id = `usr-${crypto.randomUUID()}`;
      const salt = crypto.randomBytes(16).toString('hex');
      const hash = hashPassword(password, salt);
      const founderEmail = 'contacto.codlink.83@gmail.com';
      const profile = buildInitialProfile({
        id,
        email: founderEmail,
        authProvider: 'password',
        gamerTag: FOUNDER_GAMER_TAG,
        codUid: '7001-0028-2026',
        role: 'IGL',
        avatarUrl:
          '/src/assets/images/operator_avatar_valkyrie_1795576668685.jpg',
      });
      account = {
        id,
        email: founderEmail,
        gamerTagLower: FOUNDER_GAMER_TAG.toLowerCase(),
        authProvider: 'password',
        passwordSalt: salt,
        passwordHash: hash,
        profile,
      };
      store.accounts.push(account);
      writeAccountsStore(store);
    }

    if (
      !account ||
      !account.passwordSalt ||
      !account.passwordHash ||
      !verifyPassword(password, account.passwordSalt, account.passwordHash)
    ) {
      res.status(401).json({
        error:
          account && account.authProvider === 'google' && !account.passwordHash
            ? 'Esta cuenta se creó con Google. Usa "Continuar con Google" o restablece una contraseña.'
            : 'Usuario, correo o contraseña incorrectos.',
      });
      return;
    }

    const token = signSessionToken(account.id);
    setSessionCookie(req, res, token);
    res.json({ profile: account.profile, token });
  });

  app.post(
    '/api/auth/recovery/request',
    requireCsrfHeaderOrOrigin,
    (req, res) => {
      const clientIp = req.ip || 'unknown';
      if (!checkRecoveryRateLimit(`req:${clientIp}`)) {
        res.status(429).json({
          error:
            'Demasiadas solicitudes de recuperación. Espera unos minutos antes de intentar nuevamente.',
        });
        return;
      }

      const body = req.body as {
        channel?: unknown;
        contact?: unknown;
        accountHint?: unknown;
      };
      const channel = body?.channel === 'phone' ? 'phone' : body?.channel === 'email' ? 'email' : null;
      if (!channel) {
        res.status(400).json({ error: 'Selecciona correo electrónico o teléfono.' });
        return;
      }

      const rawContact = typeof body?.contact === 'string' ? body.contact.trim() : '';
      const accountHint =
        typeof body?.accountHint === 'string'
          ? body.accountHint.trim().toLowerCase()
          : '';

      const store = readAccountsStore();
      let account: StoredAccount | undefined;
      let maskedDestination = '';
      let pendingPhoneDisplay: string | undefined;
      let pendingPhoneDigits: string | undefined;

      if (channel === 'email') {
        const cleanEmail = rawContact.toLowerCase();
        if (!isValidEmail(cleanEmail)) {
          res.status(400).json({
            error: 'Ingresa un correo electrónico válido.',
          });
          return;
        }
        account = store.accounts.find(
          (a) =>
            a.email === cleanEmail ||
            a.recoveryEmailLower === cleanEmail ||
            a.profile.recoveryEmail?.toLowerCase() === cleanEmail
        );
        if (!account) {
          res.status(404).json({
            error:
              'No encontramos ese correo en los registros guardados. Verifica si te registraste con otro correo, usuario o mediante Continuar con Google.',
            code: 'ACCOUNT_NOT_FOUND',
          });
          return;
        }
        maskedDestination = maskEmail(cleanEmail);
      } else {
        const digits = normalizePhoneDigits(rawContact);
        const displayPhone = sanitizePhoneDisplay(rawContact);
        if (!displayPhone || digits.length < 7 || digits.length > 15) {
          res.status(400).json({
            error: 'Ingresa un número de teléfono válido (7 a 15 dígitos).',
          });
          return;
        }
        account = matchAccountByPhone(store.accounts, digits);
        if (!account && accountHint) {
          account = store.accounts.find(
            (a) =>
              a.email === accountHint ||
              a.recoveryEmailLower === accountHint ||
              a.gamerTagLower === accountHint
          );
          if (account) {
            pendingPhoneDisplay = displayPhone;
            pendingPhoneDigits = digits;
          }
        }
        if (!account) {
          res.status(404).json({
            error:
              'No encontramos ese número en los registros guardados. Verifica si te registraste con otro correo, usuario o Google, o indica tu correo/usuario abajo para vincularlo.',
            code: 'ACCOUNT_NOT_FOUND',
            needsAccountHint: true,
          });
          return;
        }
        maskedDestination = maskPhone(displayPhone);
      }

      const otp = String(crypto.randomInt(100000, 1000000));
      const otpSalt = crypto.randomBytes(16).toString('hex');
      const challengeId = `srv-chg-${crypto.randomUUID()}`;
      const expiresInSeconds = 600;

      RECOVERY_CHALLENGES.set(challengeId, {
        challengeId,
        accountId: account.id,
        channel,
        maskedDestination,
        pendingPhoneDisplay,
        pendingPhoneDigits,
        otpSalt,
        otpHash: hmacDigestHex(otpSalt, otp),
        attempts: 0,
        maxAttempts: 5,
        expiresAt: Date.now() + expiresInSeconds * 1000,
      });

      res.json({
        challengeId,
        channel,
        maskedDestination,
        expiresInSeconds,
        deliveryMode: 'preview',
        previewOtp: otp,
      });
    }
  );

  app.post(
    '/api/auth/recovery/verify',
    requireCsrfHeaderOrOrigin,
    (req, res) => {
      const body = req.body as { challengeId?: unknown; otp?: unknown };
      const challengeId =
        typeof body?.challengeId === 'string' ? body.challengeId.trim() : '';
      const otp =
        typeof body?.otp === 'string' ? body.otp.replace(/\s+/g, '').trim() : '';

      if (!challengeId || !/^\d{6}$/.test(otp)) {
        res.status(400).json({
          error: 'Ingresa el código de verificación de 6 dígitos.',
        });
        return;
      }

      const challenge = RECOVERY_CHALLENGES.get(challengeId);
      if (!challenge || challenge.expiresAt < Date.now()) {
        if (challenge) RECOVERY_CHALLENGES.delete(challengeId);
        res.status(400).json({
          error: 'El código expiró o no es válido. Solicita uno nuevo.',
        });
        return;
      }

      if (challenge.attempts >= challenge.maxAttempts) {
        RECOVERY_CHALLENGES.delete(challengeId);
        res.status(429).json({
          error: 'Se agotaron los intentos de verificación. Solicita un nuevo código.',
        });
        return;
      }

      const attemptHash = hmacDigestHex(challenge.otpSalt, otp);
      if (!safeEqualHex(attemptHash, challenge.otpHash)) {
        challenge.attempts += 1;
        const remaining = challenge.maxAttempts - challenge.attempts;
        if (remaining <= 0) {
          RECOVERY_CHALLENGES.delete(challengeId);
          res.status(429).json({
            error: 'Código incorrecto. Se agotaron los intentos; solicita un nuevo código.',
          });
          return;
        }
        res.status(400).json({
          error: `Código incorrecto. Te quedan ${remaining} ${
            remaining === 1 ? 'intento' : 'intentos'
          }.`,
        });
        return;
      }

      const resetToken = crypto.randomBytes(24).toString('base64url');
      challenge.verifiedResetTokenHash = hmacDigestHex(
        challenge.otpSalt,
        resetToken
      );
      challenge.verifiedExpiresAt = Date.now() + 10 * 60 * 1000;
      challenge.otpHash = '';

      res.json({ verified: true, resetToken });
    }
  );

  app.post(
    '/api/auth/recovery/reset',
    requireCsrfHeaderOrOrigin,
    (req, res) => {
      const body = req.body as {
        challengeId?: unknown;
        resetToken?: unknown;
        newPassword?: unknown;
      };
      const challengeId =
        typeof body?.challengeId === 'string' ? body.challengeId.trim() : '';
      const resetToken =
        typeof body?.resetToken === 'string' ? body.resetToken.trim() : '';
      const newPassword =
        typeof body?.newPassword === 'string' ? body.newPassword : '';

      if (!challengeId || !resetToken) {
        res.status(400).json({
          error: 'La verificación de recuperación no es válida o expiró.',
        });
        return;
      }

      if (newPassword.length < 8 || newPassword.length > 128 || !newPassword.trim()) {
        res.status(400).json({
          error: 'La nueva contraseña debe tener al menos 8 caracteres.',
        });
        return;
      }

      const challenge = RECOVERY_CHALLENGES.get(challengeId);
      if (
        !challenge ||
        !challenge.verifiedResetTokenHash ||
        (challenge.verifiedExpiresAt ?? 0) < Date.now()
      ) {
        if (challenge) RECOVERY_CHALLENGES.delete(challengeId);
        res.status(400).json({
          error: 'Tu sesión de recuperación expiró. Solicita un nuevo código.',
        });
        return;
      }

      const tokenHash = hmacDigestHex(challenge.otpSalt, resetToken);
      if (!safeEqualHex(tokenHash, challenge.verifiedResetTokenHash)) {
        res.status(401).json({
          error: 'Token de recuperación inválido.',
        });
        return;
      }

      const store = readAccountsStore();
      const idx = store.accounts.findIndex((a) => a.id === challenge.accountId);
      if (idx < 0) {
        RECOVERY_CHALLENGES.delete(challengeId);
        res.status(404).json({ error: 'Cuenta no encontrada.' });
        return;
      }

      const salt = crypto.randomBytes(16).toString('hex');
      const hash = hashPassword(newPassword, salt);
      const account = store.accounts[idx];

      account.passwordSalt = salt;
      account.passwordHash = hash;
      account.authProvider = 'password';
      if (challenge.pendingPhoneDisplay && challenge.pendingPhoneDigits) {
        account.phoneNormalized = challenge.pendingPhoneDigits;
        account.profile.phone = challenge.pendingPhoneDisplay;
      }

      writeAccountsStore(store);
      RECOVERY_CHALLENGES.delete(challengeId);

      res.json({
        ok: true,
        loginIdentifier: account.profile.email || account.profile.gamerTag,
        linkedPhone: account.profile.phone,
      });
    }
  );

  app.post(
    '/api/auth/google',
    requireCsrfHeaderOrOrigin,
    async (req, res) => {
      const googleClientId = getGoogleClientId();
      if (!googleClientId) {
        res.status(503).json({
          error:
            'El acceso con Google requiere configurar GOOGLE_CLIENT_ID en las variables de entorno.',
        });
        return;
      }

      const body = req.body as {
        accessToken?: unknown;
        codUid?: unknown;
        role?: unknown;
      };
      const accessToken =
        typeof body?.accessToken === 'string' ? body.accessToken.trim() : '';
      if (!accessToken) {
        res.status(400).json({ error: 'Token de Google no recibido.' });
        return;
      }

      try {
        const tokenInfoRes = await fetch(
          `https://www.googleapis.com/oauth2/v3/tokeninfo?access_token=${encodeURIComponent(
            accessToken
          )}`
        );
        if (!tokenInfoRes.ok) {
          res.status(401).json({ error: 'Token de Google inválido.' });
          return;
        }
        const tokenInfo = (await tokenInfoRes.json()) as { aud?: string };
        if (tokenInfo.aud !== googleClientId) {
          res
            .status(401)
            .json({ error: 'El token de Google no corresponde a esta app.' });
          return;
        }

        const userInfoRes = await fetch(
          'https://www.googleapis.com/oauth2/v3/userinfo',
          {
            headers: { Authorization: `Bearer ${accessToken}` },
          }
        );
        if (!userInfoRes.ok) {
          res
            .status(401)
            .json({ error: 'No se pudo obtener el perfil de Google.' });
          return;
        }
        const userInfo = (await userInfoRes.json()) as {
          sub?: string;
          email?: string;
          email_verified?: boolean;
          name?: string;
          picture?: string;
        };

        if (!userInfo.sub || !userInfo.email || !userInfo.email_verified) {
          res
            .status(401)
            .json({ error: 'Tu cuenta de Google debe tener correo verificado.' });
          return;
        }

        const email = userInfo.email.trim().toLowerCase();
        const store = readAccountsStore();
        let account = store.accounts.find(
          (a) => a.googleSub === userInfo.sub || a.email === email
        );

        if (!account) {
          const baseName = (userInfo.name || email.split('@')[0] || 'Operador')
            .replace(/[^\p{L}\p{N}_.-]/gu, '_')
            .slice(0, 20);
          let candidateTag =
            baseName.length >= 3 ? baseName : `Op_${baseName}`;
          if (isFounderTag(candidateTag)) {
            candidateTag = `${candidateTag}_OP`;
          }
          while (
            store.accounts.some(
              (a) => a.gamerTagLower === candidateTag.toLowerCase()
            )
          ) {
            candidateTag = `${baseName.slice(0, 15)}_${Math.floor(
              100 + Math.random() * 899
            )}`;
          }

          const id = `usr-${crypto.randomUUID()}`;
          const role: PlayerRole = VALID_ROLES.has(body?.role as PlayerRole)
            ? (body.role as PlayerRole)
            : 'Rusher';

          const profile = buildInitialProfile({
            id,
            email,
            authProvider: 'google',
            gamerTag: candidateTag,
            codUid: sanitizeCodUid(body?.codUid),
            role,
            avatarUrl: sanitizeAvatarUrl(userInfo.picture),
          });

          account = {
            id,
            email,
            gamerTagLower: profile.gamerTag.toLowerCase(),
            authProvider: 'google',
            googleSub: userInfo.sub,
            profile,
          };
          store.accounts.push(account);
          writeAccountsStore(store);
        }

        const token = signSessionToken(account.id);
        setSessionCookie(req, res, token);
        res.json({ profile: account.profile, token });
      } catch {
        res
          .status(500)
          .json({ error: 'Error al verificar sesión con Google.' });
      }
    }
  );

  app.post(
    '/api/auth/supabase-reset-password',
    requireCsrfHeaderOrOrigin,
    async (req, res) => {
      const clientIp = req.ip || 'unknown';
      if (!checkRecoveryRateLimit(`supa-reset:${clientIp}`)) {
        res.status(429).json({
          error:
            'Demasiados intentos de restablecimiento. Espera unos minutos e inténtalo de nuevo.',
        });
        return;
      }

      const serviceRoleKey = (
        process.env.SUPABASE_SERVICE_ROLE_KEY || ''
      ).trim();
      if (!serviceRoleKey) {
        res.status(501).json({
          error: 'SUPABASE_SERVICE_ROLE_KEY no configurada en el servidor.',
          code: 'SERVICE_ROLE_NOT_CONFIGURED',
        });
        return;
      }

      const body = req.body as {
        email?: unknown;
        code?: unknown;
        newPassword?: unknown;
      };
      const cleanEmail =
        typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
      const cleanCode =
        typeof body?.code === 'string'
          ? body.code.replace(/\D/g, '').trim()
          : '';
      const newPassword =
        typeof body?.newPassword === 'string' ? body.newPassword : '';

      if (!isValidEmail(cleanEmail)) {
        res.status(400).json({ error: 'Correo electrónico inválido.' });
        return;
      }
      if (!/^\d{6}$/.test(cleanCode)) {
        res.status(400).json({ error: 'Código numérico de 6 dígitos inválido.' });
        return;
      }
      if (
        newPassword.length < 6 ||
        newPassword.length > 128 ||
        !newPassword.trim()
      ) {
        res.status(400).json({
          error: 'La nueva contraseña debe tener al menos 6 caracteres.',
        });
        return;
      }

      const supabaseUrl = (
        process.env.VITE_SUPABASE_URL || 'https://cqpvwmklbnnjjsatjspp.supabase.co'
      )
        .trim()
        .replace(/\/+$/, '');

      try {
        const checkParams = new URLSearchParams({
          select: 'id,email,code,used,expires_at,created_at',
          email: `eq.${cleanEmail}`,
          code: `eq.${cleanCode}`,
          order: 'created_at.desc',
          limit: '5',
        });
        const checkRes = await fetch(
          `${supabaseUrl}/rest/v1/password_reset_codes?${checkParams.toString()}`,
          {
            headers: {
              apikey: serviceRoleKey,
              Authorization: `Bearer ${serviceRoleKey}`,
            },
          }
        );

        if (!checkRes.ok) {
          res.status(502).json({
            error: 'No se pudo consultar public.password_reset_codes en Supabase.',
          });
          return;
        }

        const rows = (await checkRes.json()) as Array<{
          id: string;
          email: string;
          code: string;
          used: boolean;
          expires_at: string;
        }>;

        const validRow = rows.find((r) => r.used === false);
        if (!validRow) {
          res.status(400).json({
            error:
              rows.length > 0
                ? 'Este código ya fue utilizado. Solicita uno nuevo.'
                : 'El código de 6 dígitos es incorrecto.',
          });
          return;
        }

        const expMs = new Date(validRow.expires_at).getTime();
        if (!Number.isFinite(expMs) || expMs <= Date.now()) {
          res.status(400).json({
            error: 'El código de 6 dígitos ha expirado. Solicita uno nuevo.',
          });
          return;
        }

        // Buscar usuario en Supabase Auth Admin API
        const usersParams = new URLSearchParams({
          page: '1',
          per_page: '200',
        });
        const listUsersRes = await fetch(
          `${supabaseUrl}/auth/v1/admin/users?${usersParams.toString()}`,
          {
            headers: {
              apikey: serviceRoleKey,
              Authorization: `Bearer ${serviceRoleKey}`,
            },
          }
        );
        if (!listUsersRes.ok) {
          res.status(502).json({
            error: 'No se pudo localizar la cuenta en Supabase Auth.',
          });
          return;
        }

        const usersPayload = (await listUsersRes.json()) as {
          users?: Array<{ id: string; email?: string | null }>;
        };
        const authUser = (usersPayload.users ?? []).find(
          (u) => (u.email || '').trim().toLowerCase() === cleanEmail
        );
        if (!authUser) {
          res.status(404).json({
            error: 'No encontramos ese usuario registrado en Supabase Auth.',
          });
          return;
        }

        // Consumir el código primero de forma atómica (used=false -> used=true)
        const patchParams = new URLSearchParams({
          id: `eq.${validRow.id}`,
          used: 'eq.false',
        });
        const markRes = await fetch(
          `${supabaseUrl}/rest/v1/password_reset_codes?${patchParams.toString()}`,
          {
            method: 'PATCH',
            headers: {
              apikey: serviceRoleKey,
              Authorization: `Bearer ${serviceRoleKey}`,
              'Content-Type': 'application/json',
              Prefer: 'return=representation',
            },
            body: JSON.stringify({ used: true }),
          }
        );
        const markedRows = markRes.ok
          ? ((await markRes.json()) as Array<{ id: string }>)
          : [];
        if (markedRows.length === 0) {
          res.status(400).json({
            error: 'Este código ya fue utilizado. Solicita uno nuevo.',
          });
          return;
        }

        const updateAuthRes = await fetch(
          `${supabaseUrl}/auth/v1/admin/users/${encodeURIComponent(authUser.id)}`,
          {
            method: 'PUT',
            headers: {
              apikey: serviceRoleKey,
              Authorization: `Bearer ${serviceRoleKey}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({ password: newPassword }),
          }
        );

        if (!updateAuthRes.ok) {
          res.status(502).json({
            error: 'No se pudo actualizar la contraseña en Supabase Auth.',
          });
          return;
        }

        res.json({ ok: true });
      } catch {
        res.status(500).json({
          error: 'Error inesperado al restablecer la contraseña.',
        });
      }
    }
  );

  app.post('/api/auth/logout', requireCsrfHeaderOrOrigin, (req, res) => {
    clearSessionCookie(req, res);
    res.json({ ok: true });
  });

  app.put('/api/auth/profile', requireCsrfHeaderOrOrigin, (req, res) => {
    const account = getAuthenticatedAccount(req);
    if (!account) {
      res.status(401).json({ error: 'Sesión expirada o no autenticada.' });
      return;
    }

    const incoming = req.body as Partial<UserProfile> | null;
    if (!incoming || typeof incoming !== 'object') {
      res.status(400).json({ error: 'Datos de perfil inválidos.' });
      return;
    }

    const store = readAccountsStore();
    const idx = store.accounts.findIndex((a) => a.id === account.id);
    if (idx < 0) {
      res.status(404).json({ error: 'Cuenta no encontrada.' });
      return;
    }

    const current = store.accounts[idx].profile;
    const nextPrivacy: PrivacySettings = {
      badges: VALID_PRIVACY.has(incoming.privacy?.badges as PrivacyLevel)
        ? (incoming.privacy!.badges as PrivacyLevel)
        : current.privacy.badges,
      rank: VALID_PRIVACY.has(incoming.privacy?.rank as PrivacyLevel)
        ? (incoming.privacy!.rank as PrivacyLevel)
        : current.privacy.rank,
      friends: VALID_PRIVACY.has(incoming.privacy?.friends as PrivacyLevel)
        ? (incoming.privacy!.friends as PrivacyLevel)
        : current.privacy.friends,
      wall: VALID_PRIVACY.has(incoming.privacy?.wall as PrivacyLevel)
        ? (incoming.privacy!.wall as PrivacyLevel)
        : current.privacy.wall,
      gifts: VALID_PRIVACY.has(incoming.privacy?.gifts as PrivacyLevel)
        ? (incoming.privacy!.gifts as PrivacyLevel)
        : current.privacy.gifts,
      contactMode:
        incoming.privacy?.contactMode === 'privado' ||
        incoming.privacy?.contactMode === 'publico'
          ? incoming.privacy.contactMode
          : current.privacy.contactMode ?? 'publico',
    };

    const sanitizedPhone =
      incoming.phone !== undefined
        ? sanitizePhoneDisplay(incoming.phone)
        : current.phone;

    let nextRecoveryEmail = current.recoveryEmail;
    if (incoming.recoveryEmail !== undefined) {
      const candidate =
        typeof incoming.recoveryEmail === 'string'
          ? incoming.recoveryEmail.trim().toLowerCase()
          : '';
      if (!candidate) {
        nextRecoveryEmail = undefined;
      } else if (isValidEmail(candidate)) {
        nextRecoveryEmail = candidate;
      } else {
        res.status(400).json({
          error: 'Ingresa un correo de recuperación válido.',
        });
        return;
      }
    }

    const nextProfile: UserProfile = {
      ...current,
      recoveryEmail: nextRecoveryEmail,
      phone: sanitizedPhone || undefined,
      codUid:
        incoming.codUid !== undefined
          ? sanitizeCodUid(incoming.codUid)
          : current.codUid,
      role: VALID_ROLES.has(incoming.role as PlayerRole)
        ? (incoming.role as PlayerRole)
        : current.role,
      statusText:
        typeof incoming.statusText === 'string' && incoming.statusText.trim()
          ? incoming.statusText.trim().slice(0, 80)
          : current.statusText,
      avatarUrl:
        incoming.avatarUrl !== undefined
          ? sanitizeAvatarUrl(incoming.avatarUrl)
          : current.avatarUrl,
      equippedRankId:
        typeof incoming.equippedRankId === 'string' &&
        /^rank-(0[1-9]|1[0-2])$/.test(incoming.equippedRankId) &&
        current.unlockedRankIds.includes(incoming.equippedRankId)
          ? incoming.equippedRankId
          : current.equippedRankId,
      privacy: nextPrivacy,
      friendIds: Array.isArray(incoming.friendIds)
        ? incoming.friendIds
            .filter((x): x is string => typeof x === 'string')
            .slice(0, 200)
        : current.friendIds,
      pendingFriendIds: Array.isArray(incoming.pendingFriendIds)
        ? incoming.pendingFriendIds
            .filter((x): x is string => typeof x === 'string')
            .slice(0, 200)
        : current.pendingFriendIds,
      sentGifts: Array.isArray(incoming.sentGifts)
        ? incoming.sentGifts
            .slice(0, 200)
            .filter(
              (item): item is UserGiftRecord =>
                Boolean(item) &&
                typeof item.giftId === 'string' &&
                typeof item.count === 'number' &&
                Number.isFinite(item.count) &&
                item.count > 0 &&
                typeof item.fromOrToTag === 'string'
            )
            .map((item) => ({
              giftId: item.giftId.slice(0, 40),
              count: Math.floor(item.count),
              direction: 'sent' as const,
              fromOrToTag: item.fromOrToTag.slice(0, 32),
              lastDateLabel:
                typeof item.lastDateLabel === 'string'
                  ? item.lastDateLabel.slice(0, 24)
                  : 'Ahora',
            }))
        : current.sentGifts,
      linkCoins:
        typeof incoming.linkCoins === 'number' &&
        Number.isFinite(incoming.linkCoins) &&
        incoming.linkCoins >= 0
          ? Math.floor(incoming.linkCoins)
          : current.linkCoins,
      isVip: current.isFounder ? true : Boolean(incoming.isVip ?? current.isVip),
      // El estado de Fundador nunca es editable desde el cliente
      isFounder: Boolean(current.isFounder && isFounderTag(current.gamerTag)),
      gamerTag: current.gamerTag,
    };

    store.accounts[idx].recoveryEmailLower = nextRecoveryEmail;
    store.accounts[idx].phoneNormalized = sanitizedPhone
      ? normalizePhoneDigits(sanitizedPhone)
      : undefined;
    store.accounts[idx].profile = nextProfile;
    writeAccountsStore(store);

    res.json({ profile: nextProfile });
  });

  app.post(
    '/api/auth/change-password',
    requireCsrfHeaderOrOrigin,
    (req, res) => {
      const account = getAuthenticatedAccount(req);
      if (!account) {
        res.status(401).json({ error: 'Sesión expirada o no autenticada.' });
        return;
      }

      const body = req.body as {
        currentPassword?: unknown;
        newPassword?: unknown;
      };
      const currentPassword =
        typeof body?.currentPassword === 'string' ? body.currentPassword : '';
      const newPassword =
        typeof body?.newPassword === 'string' ? body.newPassword : '';

      if (
        newPassword.length < 8 ||
        newPassword.length > 128 ||
        !newPassword.trim()
      ) {
        res.status(400).json({
          error: 'La nueva contraseña debe tener al menos 8 caracteres.',
        });
        return;
      }

      const store = readAccountsStore();
      const idx = store.accounts.findIndex((a) => a.id === account.id);
      if (idx < 0) {
        res.status(404).json({ error: 'Cuenta no encontrada.' });
        return;
      }

      const target = store.accounts[idx];
      if (target.passwordSalt && target.passwordHash) {
        if (
          !currentPassword ||
          !verifyPassword(
            currentPassword,
            target.passwordSalt,
            target.passwordHash
          )
        ) {
          res.status(401).json({
            error: 'La contraseña actual no es correcta.',
          });
          return;
        }
      }

      const salt = crypto.randomBytes(16).toString('hex');
      const hash = hashPassword(newPassword, salt);
      target.passwordSalt = salt;
      target.passwordHash = hash;
      target.authProvider = 'password';
      writeAccountsStore(store);

      res.json({ ok: true });
    }
  );

  const pwaStaticOptions = {
    setHeaders: (res: Response, filePath: string) => {
      if (filePath.endsWith('.webmanifest')) {
        res.setHeader(
          'Content-Type',
          'application/manifest+json; charset=utf-8'
        );
      } else if (filePath.endsWith('sw.js')) {
        res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
        res.setHeader('Cache-Control', 'no-cache');
      }
    },
  };

  if (process.env.NODE_ENV !== 'production') {
    const publicDir = path.resolve(process.cwd(), 'public');
    app.use(express.static(publicDir, pwaStaticOptions));
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir, pwaStaticOptions));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`COD LINK server listening on port ${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start COD LINK server:', err);
  process.exit(1);
});
