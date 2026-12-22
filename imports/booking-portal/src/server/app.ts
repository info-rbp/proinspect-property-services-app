import { CENTRAL_DATABASE_ID, checkCentralDatabase, getServiceCatalogFromCentral } from './centralDatabase.js';
import crypto from 'node:crypto';
import express, { type NextFunction, type Request, type Response } from 'express';
import { z, ZodError } from 'zod';
import {
  AgencyBulkBookingSchema,
  CancelBookingSchema,
  CreateBookingSchema,
  EmailVerificationConfirmSchema,
  EmailVerificationRequestSchema,
  HoldSlotSchema,
  IssueQuoteSchema,
  PropertyInputSchema,
  RefundRequestSchema,
  RescheduleSchema,
  SlotConfigSchema,
  StaffAssignSchema,
} from '../shared/validation.js';
import type { AuthenticatedUser, UserRole } from '../shared/types.js';
import {
  createCustomerPortalViaAdapter,
  getIntegrationReadiness,
  signTestStripeWebhookPayload,
  syncCalendarEventViaAdapter,
} from './adapters.js';
import {
  cancelBooking,
  confirmEmailVerification,
  createAgencyBulkBookings,
  createBookingOrder,
  createReservationHold,
  DomainError,
  evaluateSubscriptionEligibility,
  getAuthorisedClientsForUser,
  getBookingSummaryById,
  getBookingSummaryByReference,
  getClientProperties,
  getClientSubscriptionSummary,
  getGuestBookingPortalData,
  getGuestReportIfAuthorised,
  getStaffDashboardData,
  handleStripeWebhookEvent,
  issueQuotation,
  listAvailableSlots,
  listServiceCatalog,
  onboardClientProperty,
  requestEmailVerification,
  rescheduleBooking,
  respondToQuotation,
  staffAssignInspector,
  staffProcessRefund,
  staffUpsertAvailabilitySlot,
} from './bookingService.js';
import {
  createRateLimiter,
  decryptAccessInstructions,
  sha256Hex,
  signEmailSignInToken,
  verifyEmailSignInToken,
} from './crypto.js';
import { getDb, initDatabase } from './db.js';
import { CalendarAuthError, fetchGoogleCalendarEvents } from './googleCalendar.js';
import {
  createBookingsSpreadsheet,
  getSpreadsheetMetadata,
  listDriveSpreadsheets,
  readSheetRows,
  SheetsAuthError,
  upsertBookingsIntoSheet,
  validateSpreadsheetId,
} from './googleSheets.js';
import { PROINSPECT_GOOGLE_CALENDAR_ID } from '../shared/calendarConfig.js';
import type { DatabaseSync } from 'node:sqlite';

interface AuthedRequest extends Request {
  authUser?: AuthenticatedUser;
}

export function createApp(options?: { db?: DatabaseSync }) {
  const db = options?.db || initDatabase();
  const app = express();
  db.exec('CREATE TABLE IF NOT EXISTS portal_sessions (token_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL, expires_at INTEGER NOT NULL)');
  const cookieName = 'pi_session';
  const secureCookie = process.env.NODE_ENV === 'production' || process.env.APP_URL?.startsWith('https://') === true;
  const cookieOptions = { httpOnly: true, secure: secureCookie, sameSite: 'strict' as const, path: '/api' };
  function cookieToken(req: Request): string {
    return (req.headers.cookie || '').split(';').map(v => v.trim()).find(v => v.startsWith(cookieName + '='))?.slice(cookieName.length + 1) || '';
  }
  function sessionUser(token: string): AuthenticatedUser | null {
    if (!token) return null;
    return (db.prepare('SELECT u.id, u.email, u.full_name as fullName, u.phone, u.role, u.proinspect_subject_id as proinspectSubjectId FROM portal_sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ? AND s.expires_at > ? AND u.is_active = 1').get(sha256Hex(token), Date.now()) as AuthenticatedUser | undefined) || null;
  }
  function issueSession(req: Request, res: Response, user: AuthenticatedUser): string {
    db.prepare('DELETE FROM portal_sessions WHERE token_hash = ? OR expires_at <= ?').run(sha256Hex(cookieToken(req)), Date.now());
    const token = crypto.randomBytes(32).toString('base64url');
    db.prepare('INSERT INTO portal_sessions VALUES (?, ?, ?)').run(sha256Hex(token), user.id, Date.now() + 28800000);
    res.cookie(cookieName, token, { ...cookieOptions, maxAge: 28800000 });
    res.setHeader('Cache-Control', 'no-store');
    return token;
  }
  app.use('/api', (req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method) && (req.headers['sec-fetch-site'] === 'cross-site' || (req.headers.origin && req.headers.origin !== getAppOrigin(req)))) {
      return res.status(403).json({ error: 'Cross-origin request denied.' });
    }
    next();
  });
  app.set('trust proxy', true);

  // Security headers (HTTPS, XSS, MIME-sniffing, clickjacking awareness)
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'geolocation=(), camera=(), microphone=()');
    next();
  });

  // 1. Dedicated Stripe Webhook endpoint MUST receive exact raw HTTP body BEFORE express.json()
  app.post(
    '/api/webhooks/stripe',
    express.raw({ type: 'application/json' }),
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const sig = req.header('stripe-signature');
        const result = await handleStripeWebhookEvent({
          rawBody: req.body as Buffer,
          signatureHeader: sig,
          db,
        });
        res.status(200).json(result);
      } catch (err) {
        next(err);
      }
    }
  );

  app.use(express.json({ limit: '1mb' }));

  const strictLimiter = createRateLimiter({ windowMs: 60_000, maxRequests: 40 });

  function getAppOrigin(req: Request): string {
    if (process.env.APP_URL?.trim()) {
      return process.env.APP_URL.trim().replace(/\/+$/, '');
    }
    const proto = req.header('x-forwarded-proto') || req.protocol || 'http';
    const host = req.header('x-forwarded-host') || req.header('host') || 'localhost:3000';
    return `${proto}://${host}`;
  }

  function extractAuthUser(req: Request): AuthenticatedUser | null {
    return sessionUser(cookieToken(req));
  }

  function requireAuth(roles?: UserRole[]) {
    return (req: AuthedRequest, res: Response, next: NextFunction) => {
      const user = extractAuthUser(req);
      if (!user) {
        return res.status(401).json({
          error: 'Authentication required. Please sign in via ProInspect Identity.',
        });
      }
      if (roles && !roles.includes(user.role)) {
        return res.status(403).json({
          error: 'Insufficient permissions for this ProInspect resource.',
        });
      }
      req.authUser = user;
      return next();
    };
  }

  app.get('/api/staff/central-database/status', requireAuth(['STAFF', 'ADMIN']), strictLimiter, async (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    try {
      const status = await checkCentralDatabase();
      res.status(status.schemaValid ? 200 : 503).json(status);
    } catch {
      res.status(503).json({ connected: false, mode: 'read-only', error: 'Central database connection unavailable. Verify server credentials and workbook access.' });
    }
  });

  // Health & Integration Readiness (honest productionReady check)
  app.get('/api/health', async (_req, res) => {
    const readiness = getIntegrationReadiness();
    let centralDbStatus;
    try {
      centralDbStatus = await checkCentralDatabase();
    } catch {
      centralDbStatus = { connected: false, mode: 'read-only', error: 'Central database unavailable' };
    }
    res.json({
      status: 'ok',
      service: 'proinspect-bookings',
      timezone: 'Australia/Perth',
      currency: 'AUD',
      centralDatabase: centralDbStatus,
      ...readiness,
    });
  });

  // Services Catalogue - authoritative source: central database (read-only), falls back to SQLite
  app.get('/api/services', async (_req, res) => {
    try {
      const central = await getServiceCatalogFromCentral();
      res.json({
        source: 'central-database',
        categories: [], // Central database categories mapped separately
        services: (central.services as Array<{ serviceId: string; serviceGroupId: string; serviceName: string; approvalStatus: string; publicationStatus: string }>).map((s) => ({
          id: s.serviceId,
          code: s.serviceId,
          categoryId: s.serviceGroupId,
          serviceGroup: s.serviceGroupId,
          name: s.serviceName,
          shortSummary: '',
          scopeSummary: '',
          durationMinutes: 0,
          bufferMinutes: 0,
          requiresQuote: false,
          directSchedulingAllowed: false,
          eligibleSectors: [],
          requirements: [],
          deliverables: [],
          preparationNotes: '',
          prices: (central.prices as Array<{ priceId: string; serviceId: string; approvalStatus: string; activationStatus: string }>)
            .filter((p) => p.serviceId === s.serviceId)
            .map((p) => ({
              id: p.priceId,
              serviceId: p.serviceId,
              sector: 'RESIDENTIAL',
              pricingTier: 'STANDARD',
              chargingUnit: 'PER_INSPECTION',
              baseAmountCents: 0,
              gstClassification: 'GST_TAXABLE',
              gstAmountCents: 0,
              totalAmountCents: 0,
              currency: 'AUD',
              approvalStatus: p.approvalStatus,
              effectiveFrom: '',
              effectiveTo: null,
            })),
        })),
      });
      return;
    } catch {
      // Fall back to SQLite when central database is unavailable
    }
    res.json(listServiceCatalog(db));
  });

  // Availability Slots
  app.get('/api/availability', (req, res) => {
    const datePerth = typeof req.query.date === 'string' ? req.query.date : undefined;
    res.json({ slots: listAvailableSlots(db, datePerth) });
  });

  app.post('/api/availability/holds', strictLimiter, (req, res, next) => {
    try {
      const parsed = HoldSlotSchema.parse(req.body);
      const hold = createReservationHold(parsed, db);
      res.status(201).json(hold);
    } catch (err) {
      next(err);
    }
  });

  // Guest Email Verification
  app.post('/api/verifications/email/request', strictLimiter, (req, res, next) => {
    try {
      const parsed = EmailVerificationRequestSchema.parse(req.body);
      const result = requestEmailVerification(parsed.email, db);
      res.status(201).json(result);
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/verifications/email/confirm', strictLimiter, (req, res, next) => {
    try {
      const parsed = EmailVerificationConfirmSchema.parse(req.body);
      const result = confirmEmailVerification(parsed.email, parsed.code, db);
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  // ProInspect Identity Handoff (Dev/Staging Personas + Real Token Verification Hook)
  app.get('/api/auth/handoff-personas', (_req, res) => {
    const isLiveSso = process.env.NODE_ENV !== 'test' || process.env.PROINSPECT_ALLOW_TEST_AUTH !== 'true';
    if (isLiveSso) {
      return res.json({ personas: [], liveSsoConfigured: true });
    }
    const users = db
      .prepare(
        `SELECT id, email, full_name as fullName, role
         FROM users WHERE is_active = 1 ORDER BY id ASC`
      )
      .all() as Array<{ id: string; email: string; fullName: string; role: string }>;
    return res.json({
      liveSsoConfigured: false,
      personas: users,
    });
  });

  app.post('/api/auth/handoff', strictLimiter, (req, res, next) => {
    try {
      if (process.env.NODE_ENV !== 'test' || process.env.PROINSPECT_ALLOW_TEST_AUTH !== 'true') throw new DomainError(403, 'HANDOFF_DISABLED', 'Use verified Google sign-in.');
      const { userId, email } = req.body as { userId?: string; email?: string };
      const row = userId
        ? (db
            .prepare(
              `SELECT id, email, full_name as fullName, phone, role, proinspect_subject_id as proinspectSubjectId
               FROM users WHERE id = ? AND is_active = 1`
            )
            .get(userId) as AuthenticatedUser | undefined)
        : email
        ? (db
            .prepare(
              `SELECT id, email, full_name as fullName, phone, role, proinspect_subject_id as proinspectSubjectId
               FROM users WHERE email = ? AND is_active = 1`
            )
            .get(email.trim().toLowerCase()) as AuthenticatedUser | undefined)
        : undefined;

      if (!row) {
        throw new DomainError(401, 'UNKNOWN_IDENTITY', 'ProInspect user account not found.');
      }

      issueSession(req, res, row);

      res.json({
        accessToken: '',
        user: row,
        clients: getAuthorisedClientsForUser(row.id, db),
      });
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/auth/logout', (req, res) => {
    db.prepare('DELETE FROM portal_sessions WHERE token_hash = ?').run(sha256Hex(cookieToken(req)));
    res.clearCookie(cookieName, cookieOptions);
    res.json({ ok: true });
  });

  app.get('/api/auth/me', requireAuth(), (req: AuthedRequest, res) => {
    const user = req.authUser!;
    res.json({
      user,
      clients: getAuthorisedClientsForUser(user.id, db),
    });
  });

  function findOrCreateGoogleCustomerUser(emailRaw: string, fullNameRaw: string): AuthenticatedUser {
    const normalizedEmail = emailRaw.trim().toLowerCase();
    const existing = db
      .prepare(
        `SELECT id, email, full_name as fullName, phone, role,
                proinspect_subject_id as proinspectSubjectId, is_active as isActive
         FROM users WHERE lower(email) = ?`
      )
      .get(normalizedEmail) as (AuthenticatedUser & { isActive: number }) | undefined;

    if (existing) {
      if (existing.isActive !== 1) {
        throw new DomainError(403, 'ACCOUNT_DISABLED', 'This ProInspect user account is disabled.');
      }
      const existingClients = getAuthorisedClientsForUser(existing.id, db);
      if (existingClients.length === 0 && existing.role === 'CUSTOMER') {
        const suffix = crypto.randomBytes(6).toString('hex');
        const clientId = `cli_g_${suffix}`;
        const clientCode = `PI-IND-${suffix.slice(0, 6).toUpperCase()}`;
        db.prepare(
          `INSERT INTO clients (
            id, client_code, legal_name, trading_name, client_type, abn,
            billing_email, account_terms_days, account_terms_approved, billing_account_id
          ) VALUES (?, ?, ?, ?, 'INDIVIDUAL', 'N/A', ?, 0, 0, ?)`
        ).run(clientId, clientCode, existing.fullName, existing.fullName, existing.email, `ba_${suffix}`);
        db.prepare(
          `INSERT INTO client_memberships (id, user_id, client_id, role, can_book, can_approve_spend, is_active)
           VALUES (?, ?, ?, 'OWNER', 1, 1, 1)`
        ).run(`mem_g_${suffix}`, existing.id, clientId);
      }
      return {
        id: existing.id,
        email: existing.email,
        fullName: existing.fullName,
        phone: existing.phone,
        role: existing.role,
        proinspectSubjectId: existing.proinspectSubjectId,
      };
    }

    const displayName =
      fullNameRaw.trim() || normalizedEmail.split('@')[0]?.replace(/[._-]+/g, ' ') || 'ProInspect Client';
    const suffix = crypto.randomBytes(8).toString('hex');
    const userId = `usr_g_${suffix}`;
    const subjectId = `sub_google_${suffix}`;
    const clientId = `cli_g_${suffix}`;
    const clientCode = `PI-IND-${suffix.slice(0, 6).toUpperCase()}`;

    db.exec('BEGIN IMMEDIATE');
    try {
      db.prepare(
        `INSERT INTO users (id, email, full_name, phone, role, proinspect_subject_id, is_active)
         VALUES (?, ?, ?, '', 'CUSTOMER', ?, 1)`
      ).run(userId, normalizedEmail, displayName, subjectId);

      db.prepare(
        `INSERT INTO clients (
          id, client_code, legal_name, trading_name, client_type, abn,
          billing_email, account_terms_days, account_terms_approved, billing_account_id
        ) VALUES (?, ?, ?, ?, 'INDIVIDUAL', 'N/A', ?, 0, 0, ?)`
      ).run(clientId, clientCode, displayName, displayName, normalizedEmail, `ba_${suffix}`);

      db.prepare(
        `INSERT INTO client_memberships (id, user_id, client_id, role, can_book, can_approve_spend, is_active)
         VALUES (?, ?, ?, 'OWNER', 1, 1, 1)`
      ).run(`mem_g_${suffix}`, userId, clientId);

      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }

    return {
      id: userId,
      email: normalizedEmail,
      fullName: displayName,
      phone: '',
      role: 'CUSTOMER',
      proinspectSubjectId: subjectId,
    };
  }

  // Google OAuth Identity Handoff (verifies Google OAuth Bearer token via Google userinfo)
  app.post('/api/auth/google-handoff', strictLimiter, async (req, res, next) => {
    try {
      const authHeader = req.header('authorization');
      if (!authHeader || !authHeader.startsWith('Bearer ')) {
        throw new DomainError(401, 'GOOGLE_AUTH_REQUIRED', 'Google OAuth access token is required.');
      }
      const googleAccessToken = authHeader.slice(7).trim();
      if (!googleAccessToken) {
        throw new DomainError(401, 'GOOGLE_AUTH_REQUIRED', 'Google OAuth access token is required.');
      }

      const expectedClient = process.env.GOOGLE_OAUTH_CLIENT_ID?.trim();
      if (!expectedClient) throw new DomainError(503, 'GOOGLE_AUTH_CONFIG', 'Google sign-in is not configured.');
      const tokenInfoResponse = await fetch('https://oauth2.googleapis.com/tokeninfo?access_token=' + encodeURIComponent(googleAccessToken));
      if (!tokenInfoResponse.ok) throw new DomainError(401, 'GOOGLE_TOKEN_INVALID', 'Invalid Google token.');
      const tokenInfo = await tokenInfoResponse.json() as { aud?: string; azp?: string };
      if (tokenInfo.aud !== expectedClient || (tokenInfo.azp && tokenInfo.azp !== expectedClient)) throw new DomainError(401, 'GOOGLE_AUDIENCE_INVALID', 'Google token was not issued for ProInspect.');
      const infoResp = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
        headers: { Authorization: `Bearer ${googleAccessToken}` },
      });
      if (!infoResp.ok) {
        throw new DomainError(
          401,
          'GOOGLE_TOKEN_INVALID',
          'Google session expired or invalid. Please sign in with Google again.'
        );
      }
      const userInfo = (await infoResp.json()) as {
        email?: string;
        email_verified?: boolean;
        name?: string;
      };
      if (!userInfo.email || userInfo.email_verified !== true) {
        throw new DomainError(
          401,
          'GOOGLE_EMAIL_UNVERIFIED',
          'A verified Google email address is required to sign in.'
        );
      }

      const user = findOrCreateGoogleCustomerUser(userInfo.email, userInfo.name || '');
      issueSession(req, res, user);

      res.json({
        accessToken: '',
        user,
        clients: getAuthorisedClientsForUser(user.id, db),
      });
    } catch (err) {
      next(err);
    }
  });

  // Generate a signed single-purpose ProInspect sign-in link ready for Gmail confirmation & dispatch
  app.post('/api/auth/signin-link', strictLimiter, (req, res, next) => {
    try {
      if (process.env.NODE_ENV !== 'test' || process.env.PROINSPECT_ALLOW_TEST_AUTH !== 'true') throw new DomainError(403, 'EMAIL_SIGNIN_DISABLED', 'Use verified Google sign-in.');
      const parsed = z
        .object({
          email: z.string().trim().email().max(254),
          fullName: z.string().trim().max(120).optional(),
        })
        .parse(req.body);

      const normalizedEmail = parsed.email.toLowerCase();
      const existing = db
        .prepare(`SELECT full_name as fullName, is_active as isActive FROM users WHERE lower(email) = ?`)
        .get(normalizedEmail) as { fullName: string; isActive: number } | undefined;

      if (existing && existing.isActive !== 1) {
        throw new DomainError(403, 'ACCOUNT_DISABLED', 'This ProInspect user account is disabled.');
      }

      const fullName =
        existing?.fullName ||
        parsed.fullName ||
        normalizedEmail.split('@')[0]?.replace(/[._-]+/g, ' ') ||
        'ProInspect Client';

      const signInToken = signEmailSignInToken({ email: normalizedEmail, fullName }, 900);
      const signInUrl = `${getAppOrigin(req)}/?view=gmail-signin&auth_token=${encodeURIComponent(
        signInToken
      )}`;

      const subject = 'Your ProInspect Bookings Sign-In Link';
      const bodyText = [
        `Hello ${fullName},`,
        '',
        'Use the secure ProInspect sign-in link below to access your bookings, properties, and portal:',
        '',
        signInUrl,
        '',
        'This sign-in link expires in 15 minutes.',
        'If you did not request this sign-in email, you can safely ignore it.',
        '',
        'Kind regards,',
        'ProInspect Property Services (WA)',
      ].join('\n');

      res.json({
        recipientEmail: normalizedEmail,
        subject,
        bodyText,
        signInUrl,
        expiresMinutes: 15,
      });
    } catch (err) {
      next(err);
    }
  });

  // Exchange a Gmail sign-in link token for a ProInspect session
  app.post('/api/auth/signin-with-link', strictLimiter, (req, res, next) => {
    try {
      if (process.env.NODE_ENV !== 'test' || process.env.PROINSPECT_ALLOW_TEST_AUTH !== 'true') throw new DomainError(403, 'EMAIL_SIGNIN_DISABLED', 'Use verified Google sign-in.');
      const parsed = z
        .object({
          token: z.string().min(10).max(4096),
        })
        .parse(req.body);

      const claims = verifyEmailSignInToken(parsed.token);
      if (!claims) {
        throw new DomainError(401, 'INVALID_SIGNIN_LINK', 'This sign-in link is invalid or has expired.');
      }

      const user = findOrCreateGoogleCustomerUser(claims.email, claims.fullName);
      issueSession(req, res, user);

      res.json({
        accessToken: '',
        user,
        clients: getAuthorisedClientsForUser(user.id, db),
      });
    } catch (err) {
      next(err);
    }
  });

  // Send an explicitly user-confirmed email via Gmail API using caller's OAuth Bearer token
  app.post('/api/gmail/send', strictLimiter, async (req, res, next) => {
    try {
      const authHeader = req.header('authorization');
      if (!authHeader || !authHeader.startsWith('Bearer ')) {
        throw new DomainError(
          401,
          'GMAIL_AUTH_REQUIRED',
          'Please sign in with Google to authorize sending via Gmail.'
        );
      }
      const googleAccessToken = authHeader.slice(7).trim();
      if (!googleAccessToken) {
        throw new DomainError(
          401,
          'GMAIL_AUTH_REQUIRED',
          'Please sign in with Google to authorize sending via Gmail.'
        );
      }

      const parsed = z
        .object({
          to: z.string().trim().email().max(254),
          subject: z.string().trim().min(1).max(240),
          bodyText: z.string().trim().min(1).max(20000),
          bookingId: z.string().max(120).nullable().optional(),
          emailQueueId: z.string().max(120).nullable().optional(),
          templateKey: z.string().max(80).optional(),
        })
        .parse(req.body);

      // Guard against email header injection
      const cleanTo = parsed.to.replace(/[\r\n]/g, '').trim();
      const cleanSubject = parsed.subject.replace(/[\r\n]/g, ' ').trim();

      // Enforce confidential property access secret protection on booking-linked emails
      if (parsed.bookingId) {
        const bkgRow = db
          .prepare(`SELECT access_instructions_encrypted FROM bookings WHERE id = ?`)
          .get(parsed.bookingId) as { access_instructions_encrypted: string } | undefined;
        if (bkgRow?.access_instructions_encrypted) {
          const decrypted = decryptAccessInstructions(bkgRow.access_instructions_encrypted);
          const keySafeMatch = decrypted.match(/Key\s*Safe\s*Code:\s*([^\n|]+)/i);
          const secretPin = keySafeMatch?.[1]?.trim();
          if (secretPin && secretPin.length >= 3 && parsed.bodyText.includes(secretPin)) {
            throw new DomainError(
              400,
              'SECURITY_VIOLATION',
              'Confidential property access codes cannot be included in outgoing emails.'
            );
          }
        }
      }

      const encodedSubject = /[^\x20-\x7E]/.test(cleanSubject)
        ? `=?UTF-8?B?${Buffer.from(cleanSubject, 'utf8').toString('base64')}?=`
        : cleanSubject;

      const mimeLines = [
        `To: ${cleanTo}`,
        `Subject: ${encodedSubject}`,
        'MIME-Version: 1.0',
        'Content-Type: text/plain; charset="UTF-8"',
        'Content-Transfer-Encoding: 8bit',
        '',
        parsed.bodyText.replace(/\r?\n/g, '\r\n'),
      ];
      const raw = Buffer.from(mimeLines.join('\r\n'), 'utf8').toString('base64url');

      const gmailResp = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${googleAccessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ raw }),
      });

      const gmailPayload = (await gmailResp.json().catch(() => ({}))) as {
        id?: string;
        threadId?: string;
        error?: { message?: string; status?: string };
      };

      if (!gmailResp.ok || !gmailPayload.id) {
        if (gmailResp.status === 401 || gmailResp.status === 403) {
          throw new DomainError(
            gmailResp.status,
            'GMAIL_TOKEN_EXPIRED',
            gmailPayload.error?.message ||
              'Gmail authorization expired or missing send permission. Please reconnect Google.'
          );
        }
        throw new DomainError(
          502,
          'GMAIL_SEND_FAILED',
          gmailPayload.error?.message || 'Unable to send email through Gmail API.'
        );
      }

      const nowIso = new Date().toISOString();
      const templateKey = parsed.templateKey || 'GMAIL_DIRECT';

      if (parsed.emailQueueId) {
        db.prepare(
          `UPDATE email_queue
           SET status = 'SENT', attempts = attempts + 1, last_error = NULL, sent_at_utc = ?
           WHERE id = ?`
        ).run(nowIso, parsed.emailQueueId);
      } else {
        const emailId = `eml_g_${crypto.randomBytes(6).toString('hex')}`;
        const idemKey = `gmail_${gmailPayload.id}_${crypto.randomBytes(4).toString('hex')}`;
        db.prepare(
          `INSERT INTO email_queue (
            id, booking_id, recipient_email, template_key, idempotency_key,
            subject, body_preview, contains_access_secrets, status, attempts, created_at_utc, sent_at_utc
          ) VALUES (?, ?, ?, ?, ?, ?, ?, 0, 'SENT', 1, ?, ?)`
        ).run(
          emailId,
          parsed.bookingId || null,
          cleanTo,
          templateKey,
          idemKey,
          cleanSubject,
          parsed.bodyText.slice(0, 1000),
          nowIso,
          nowIso
        );
      }

      db.prepare(
        `INSERT INTO integration_events (id, provider, event_type, reference_id, status, detail, created_at_utc)
         VALUES (?, 'GMAIL_API', ?, ?, 'SENT', ?, ?)`
      ).run(
        `evt_g_${crypto.randomBytes(6).toString('hex')}`,
        templateKey,
        parsed.bookingId || gmailPayload.id,
        `Sent via Gmail API to ${cleanTo} (messageId=${gmailPayload.id})`,
        nowIso
      );

      res.json({
        sent: true,
        messageId: gmailPayload.id,
        threadId: gmailPayload.threadId || null,
        to: cleanTo,
        subject: cleanSubject,
      });
    } catch (err) {
      next(err);
    }
  });

  function resolveValidatedCalendarId(raw?: string): string {
    const candidate = (raw || PROINSPECT_GOOGLE_CALENDAR_ID).trim();
    if (
      candidate === 'primary' ||
      /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(candidate)
    ) {
      return candidate;
    }
    throw new DomainError(400, 'INVALID_CALENDAR_ID', 'Invalid Google Calendar identifier.');
  }

  // Google Calendar: Read upcoming events (uses Google OAuth Bearer token if present, or configured public ICS feed)
  app.get('/api/calendar/events', async (req, res, next) => {
    try {
      const authHeader = req.header('authorization');
      const googleAccessToken =
        authHeader && authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;
      const calendarId = resolveValidatedCalendarId(
        typeof req.query.calendarId === 'string' ? req.query.calendarId : undefined
      );

      if (req.query.oauthRequired === '1' && !googleAccessToken) {
        throw new DomainError(
          401,
          'CALENDAR_AUTH_REQUIRED',
          'Please sign in with Google to access Google Calendar.'
        );
      }

      const result = await fetchGoogleCalendarEvents({
        googleAccessToken,
        calendarId,
        daysAhead: 45,
      });
      res.json(result);
    } catch (err) {
      if (err instanceof CalendarAuthError) {
        return next(new DomainError(err.status, 'CALENDAR_TOKEN_EXPIRED', err.message));
      }
      next(err);
    }
  });

  // Google Calendar: Create, update, or delete an event after explicit user confirmation
  app.post('/api/calendar/events/sync', strictLimiter, async (req, res, next) => {
    try {
      const authHeader = req.header('authorization');
      if (!authHeader || !authHeader.startsWith('Bearer ')) {
        throw new DomainError(
          401,
          'CALENDAR_AUTH_REQUIRED',
          'Please sign in with Google to update Google Calendar events.'
        );
      }
      const googleAccessToken = authHeader.slice(7).trim();
      if (!googleAccessToken) {
        throw new DomainError(
          401,
          'CALENDAR_AUTH_REQUIRED',
          'Please sign in with Google to update Google Calendar events.'
        );
      }

      const parsed = z
        .object({
          action: z.enum(['CREATE', 'UPDATE', 'DELETE']),
          calendarId: z.string().max(254).optional(),
          bookingId: z.string().max(120).nullable().optional(),
          existingEventId: z.string().max(256).nullable().optional(),
          summary: z.string().trim().min(1).max(240),
          location: z.string().trim().max(400).default(''),
          description: z.string().trim().max(4000).default(''),
          startUtc: z.string().trim().min(1).max(64),
          endUtc: z.string().trim().min(1).max(64),
        })
        .parse(req.body);

      const targetCalendarId = resolveValidatedCalendarId(parsed.calendarId);

      // Protect confidential property access secrets on booking-linked calendar events
      if (parsed.bookingId) {
        const bkgRow = db
          .prepare(`SELECT access_instructions_encrypted FROM bookings WHERE id = ?`)
          .get(parsed.bookingId) as { access_instructions_encrypted: string } | undefined;
        if (bkgRow?.access_instructions_encrypted) {
          const decrypted = decryptAccessInstructions(bkgRow.access_instructions_encrypted);
          const keySafeMatch = decrypted.match(/Key\s*Safe\s*Code:\s*([^\n|]+)/i);
          const secretPin = keySafeMatch?.[1]?.trim();
          const combinedText = `${parsed.summary}\n${parsed.location}\n${parsed.description}`;
          if (secretPin && secretPin.length >= 3 && combinedText.includes(secretPin)) {
            throw new DomainError(
              400,
              'SECURITY_VIOLATION',
              'Confidential property access codes cannot be written to Google Calendar.'
            );
          }
        }
      }

      const baseUrl = `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(
        targetCalendarId
      )}/events`;
      const isLocalPlaceholder = Boolean(
        parsed.existingEventId && parsed.existingEventId.startsWith('gcal_dev_')
      );
      const effectiveEventId = !isLocalPlaceholder ? parsed.existingEventId || null : null;

      let resultEventId: string | null = effectiveEventId;
      let htmlLink: string | null = null;

      if (parsed.action === 'DELETE') {
        if (effectiveEventId) {
          const delResp = await fetch(`${baseUrl}/${encodeURIComponent(effectiveEventId)}`, {
            method: 'DELETE',
            headers: { Authorization: `Bearer ${googleAccessToken}` },
          });
          if (delResp.status === 401 || delResp.status === 403) {
            throw new DomainError(
              delResp.status,
              'CALENDAR_TOKEN_EXPIRED',
              'Google Calendar authorization expired or lacking write permission. Please reconnect Google.'
            );
          }
          if (!delResp.ok && delResp.status !== 404 && delResp.status !== 410) {
            const errBody = (await delResp.json().catch(() => ({}))) as { error?: { message?: string } };
            throw new DomainError(
              502,
              'CALENDAR_SYNC_FAILED',
              errBody.error?.message || `Google Calendar delete failed (${delResp.status})`
            );
          }
        }
        resultEventId = null;
      } else {
        const startMs = Date.parse(parsed.startUtc);
        const endMs = Date.parse(parsed.endUtc);
        if (Number.isNaN(startMs) || Number.isNaN(endMs) || endMs <= startMs) {
          throw new DomainError(400, 'INVALID_TIME_RANGE', 'Event end time must be after start time.');
        }

        const eventBody = {
          summary: parsed.summary,
          location: parsed.location || undefined,
          description: parsed.description || undefined,
          start: { dateTime: new Date(startMs).toISOString(), timeZone: 'Australia/Perth' },
          end: { dateTime: new Date(endMs).toISOString(), timeZone: 'Australia/Perth' },
        };

        const usePatch = parsed.action === 'UPDATE' && Boolean(effectiveEventId);
        const targetUrl = usePatch
          ? `${baseUrl}/${encodeURIComponent(effectiveEventId!)}`
          : baseUrl;

        const calResp = await fetch(targetUrl, {
          method: usePatch ? 'PATCH' : 'POST',
          headers: {
            Authorization: `Bearer ${googleAccessToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(eventBody),
        });

        const calPayload = (await calResp.json().catch(() => ({}))) as {
          id?: string;
          htmlLink?: string;
          error?: { message?: string };
        };

        if (!calResp.ok || !calPayload.id) {
          if (calResp.status === 401 || calResp.status === 403) {
            throw new DomainError(
              calResp.status,
              'CALENDAR_TOKEN_EXPIRED',
              calPayload.error?.message ||
                'Google Calendar authorization expired or lacking write permission. Please reconnect Google.'
            );
          }
          throw new DomainError(
            502,
            'CALENDAR_SYNC_FAILED',
            calPayload.error?.message || 'Unable to sync event to Google Calendar.'
          );
        }

        resultEventId = calPayload.id;
        htmlLink = calPayload.htmlLink || null;
      }

      const nowIso = new Date().toISOString();
      if (parsed.bookingId) {
        const nextStatus = parsed.action === 'DELETE' ? 'NOT_REQUIRED' : 'SYNCED';
        db.prepare(
          `UPDATE bookings SET google_calendar_event_id = ?, calendar_sync_status = ?, updated_at_utc = ? WHERE id = ?`
        ).run(resultEventId, nextStatus, nowIso, parsed.bookingId);
      }

      db.prepare(
        `INSERT INTO integration_events (id, provider, event_type, reference_id, status, detail, created_at_utc)
         VALUES (?, 'GOOGLE_CALENDAR_API', ?, ?, ?, ?, ?)`
      ).run(
        `evt_cal_${crypto.randomBytes(6).toString('hex')}`,
        `CALENDAR_${parsed.action}`,
        parsed.bookingId || resultEventId || targetCalendarId,
        parsed.action === 'DELETE' ? 'DELETED' : 'SYNCED',
        `${parsed.action} event on ${targetCalendarId} (${parsed.summary})`,
        nowIso
      );

      res.json({
        synced: true,
        action: parsed.action,
        calendarId: targetCalendarId,
        eventId: resultEventId,
        htmlLink,
      });
    } catch (err) {
      next(err);
    }
  });


  function extractGoogleBearerToken(req: Request): string {
    const authHeader = req.header('authorization');
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new DomainError(
        401,
        'SHEETS_AUTH_REQUIRED',
        'Please sign in with Google to access Google Sheets and Drive.'
      );
    }
    const token = authHeader.slice(7).trim();
    if (!token) {
      throw new DomainError(
        401,
        'SHEETS_AUTH_REQUIRED',
        'Please sign in with Google to access Google Sheets and Drive.'
      );
    }
    return token;
  }

  function saveActiveSheetsConfig(params: {
    spreadsheetId: string;
    spreadsheetTitle: string;
    sheetTitle: string;
    spreadsheetUrl?: string | null;
    updatedBy?: string | null;
  }) {
    const nowIso = new Date().toISOString();
    db.prepare(
      `INSERT INTO workspace_configs (
        config_key, spreadsheet_id, spreadsheet_title, sheet_title, spreadsheet_url, updated_by, updated_at_utc
      ) VALUES ('google_sheets_db', ?, ?, ?, ?, ?, ?)
      ON CONFLICT(config_key) DO UPDATE SET
        spreadsheet_id = excluded.spreadsheet_id,
        spreadsheet_title = excluded.spreadsheet_title,
        sheet_title = excluded.sheet_title,
        spreadsheet_url = excluded.spreadsheet_url,
        updated_by = excluded.updated_by,
        updated_at_utc = excluded.updated_at_utc`
    ).run(
      params.spreadsheetId,
      params.spreadsheetTitle,
      params.sheetTitle,
      params.spreadsheetUrl || `https://docs.google.com/spreadsheets/d/${params.spreadsheetId}/edit`,
      params.updatedBy || null,
      nowIso
    );
  }

  // Google Sheets DB: Get current active spreadsheet configuration (ID/title/tab only, no secrets)
  app.get('/api/sheets/config', (_req, res) => {
    const row = db
      .prepare(
        `SELECT spreadsheet_id as spreadsheetId, spreadsheet_title as spreadsheetTitle,
                sheet_title as sheetTitle, spreadsheet_url as spreadsheetUrl, updated_at_utc as updatedAtUtc
         FROM workspace_configs WHERE config_key = 'google_sheets_db'`
      )
      .get() as
      | {
          spreadsheetId: string;
          spreadsheetTitle: string;
          sheetTitle: string;
          spreadsheetUrl: string | null;
          updatedAtUtc: string;
        }
      | undefined;
    res.json({ config: row || null });
  });

  // Google Sheets DB: Save selected spreadsheet & tab config (Staff/Admin with Google OAuth)
  app.post('/api/sheets/config', strictLimiter, (req, res, next) => {
    try {
      extractGoogleBearerToken(req);
      const staffUser = extractAuthUser(req);
      if (!staffUser || (staffUser.role !== 'STAFF' && staffUser.role !== 'ADMIN')) {
        throw new DomainError(
          403,
          'STAFF_REQUIRED',
          'Staff or administrator privileges are required to set the active Google Sheets database.'
        );
      }

      const parsed = z
        .object({
          spreadsheetId: z.string().min(10).max(512),
          spreadsheetTitle: z.string().trim().min(1).max(200),
          sheetTitle: z.string().trim().min(1).max(120),
          spreadsheetUrl: z.string().trim().max(512).optional().nullable(),
        })
        .parse(req.body);

      const validId = validateSpreadsheetId(parsed.spreadsheetId);
      if (!validId) {
        throw new DomainError(400, 'INVALID_SPREADSHEET_ID', 'Invalid Google Spreadsheet ID or URL.');
      }

      saveActiveSheetsConfig({
        spreadsheetId: validId,
        spreadsheetTitle: parsed.spreadsheetTitle,
        sheetTitle: parsed.sheetTitle,
        spreadsheetUrl: parsed.spreadsheetUrl,
        updatedBy: staffUser.email,
      });

      res.json({
        config: {
          spreadsheetId: validId,
          spreadsheetTitle: parsed.spreadsheetTitle,
          sheetTitle: parsed.sheetTitle,
          spreadsheetUrl:
            parsed.spreadsheetUrl || `https://docs.google.com/spreadsheets/d/${validId}/edit`,
        },
      });
    } catch (err) {
      next(err);
    }
  });

  // Google Sheets DB: List Spreadsheets from Google Drive
  app.get('/api/sheets/files', async (req, res, next) => {
    try {
      const googleAccessToken = extractGoogleBearerToken(req);
      const files = await listDriveSpreadsheets(googleAccessToken);
      res.json({ files });
    } catch (err) {
      if (err instanceof SheetsAuthError) {
        return next(new DomainError(err.status, 'SHEETS_TOKEN_EXPIRED', err.message));
      }
      next(err);
    }
  });

  // Google Sheets DB: Inspect spreadsheet tabs & read rows from selected tab
  app.get('/api/sheets/spreadsheets/:spreadsheetId', async (req, res, next) => {
    try {
      const googleAccessToken = extractGoogleBearerToken(req);
      const spreadsheetId = validateSpreadsheetId(String(req.params.spreadsheetId || ''));
      if (!spreadsheetId) {
        throw new DomainError(400, 'INVALID_SPREADSHEET_ID', 'Invalid Google Spreadsheet ID.');
      }

      const meta = await getSpreadsheetMetadata(googleAccessToken, spreadsheetId);
      const requestedTab =
        typeof req.query.sheetTitle === 'string' && req.query.sheetTitle.trim()
          ? req.query.sheetTitle.trim()
          : meta.sheets[0]?.title || '';

      const sheetData = requestedTab
        ? await readSheetRows(googleAccessToken, spreadsheetId, requestedTab)
        : { headers: [], rows: [] };

      res.json({
        spreadsheetId: meta.spreadsheetId,
        title: meta.title,
        spreadsheetUrl: meta.spreadsheetUrl,
        sheets: meta.sheets,
        activeSheetTitle: requestedTab,
        headers: sheetData.headers,
        rows: sheetData.rows,
      });
    } catch (err) {
      if (err instanceof SheetsAuthError) {
        return next(new DomainError(err.status, 'SHEETS_TOKEN_EXPIRED', err.message));
      }
      next(err);
    }
  });

  // Google Sheets DB: Create a new ProInspect Bookings Database Google Sheet (Staff/Admin)
  app.post('/api/sheets/spreadsheets', strictLimiter, async (req, res, next) => {
    try {
      const googleAccessToken = extractGoogleBearerToken(req);
      const staffUser = extractAuthUser(req);
      if (!staffUser || (staffUser.role !== 'STAFF' && staffUser.role !== 'ADMIN')) {
        throw new DomainError(
          403,
          'STAFF_REQUIRED',
          'Staff or administrator privileges are required to create a booking database spreadsheet.'
        );
      }

      const parsed = z
        .object({
          title: z.string().trim().min(1).max(160).default('ProInspect Bookings Database'),
          sheetTitle: z.string().trim().min(1).max(80).default('Bookings'),
        })
        .parse(req.body);

      const created = await createBookingsSpreadsheet(
        googleAccessToken,
        parsed.title,
        parsed.sheetTitle
      );

      saveActiveSheetsConfig({
        spreadsheetId: created.spreadsheetId,
        spreadsheetTitle: created.title,
        sheetTitle: created.sheetTitle,
        spreadsheetUrl: created.spreadsheetUrl,
        updatedBy: staffUser.email,
      });

      const nowIso = new Date().toISOString();
      db.prepare(
        `INSERT INTO integration_events (id, provider, event_type, reference_id, status, detail, created_at_utc)
         VALUES (?, 'GOOGLE_SHEETS_API', 'SPREADSHEET_CREATED', ?, 'SYNCED', ?, ?)`
      ).run(
        `evt_sht_${crypto.randomBytes(6).toString('hex')}`,
        created.spreadsheetId,
        `Created Google Sheet "${created.title}" (${created.sheetTitle})`,
        nowIso
      );

      res.status(201).json(created);
    } catch (err) {
      if (err instanceof SheetsAuthError) {
        return next(new DomainError(err.status, 'SHEETS_TOKEN_EXPIRED', err.message));
      }
      next(err);
    }
  });

  // Google Sheets DB: Upsert one booking or full booking database into Google Sheets after user confirmation
  app.post('/api/sheets/spreadsheets/:spreadsheetId/sync-bookings', strictLimiter, async (req, res, next) => {
    if (validateSpreadsheetId(String(req.params.spreadsheetId)) === CENTRAL_DATABASE_ID) return res.status(403).json({ error: 'Central database is read-only; booking export is prohibited.' });
    try {
      const googleAccessToken = extractGoogleBearerToken(req);
      const spreadsheetId = validateSpreadsheetId(String(req.params.spreadsheetId || ''));
      if (!spreadsheetId) {
        throw new DomainError(400, 'INVALID_SPREADSHEET_ID', 'Invalid Google Spreadsheet ID.');
      }

      const parsed = z
        .object({
          sheetTitle: z.string().trim().min(1).max(120),
          bookingId: z.string().max(120).nullable().optional(),
          bookingReference: z.string().max(60).nullable().optional(),
          guestToken: z.string().max(512).nullable().optional(),
          syncAll: z.boolean().optional(),
        })
        .parse(req.body);

      const sessionUser = extractAuthUser(req);
      const isStaff = Boolean(sessionUser && (sessionUser.role === 'STAFF' || sessionUser.role === 'ADMIN'));

      let bookingsToSync = [];

      if (parsed.syncAll || (!parsed.bookingId && !parsed.bookingReference)) {
        if (!isStaff) {
          throw new DomainError(
            403,
            'STAFF_REQUIRED',
            'Staff or administrator authentication is required to sync all bookings to Google Sheets.'
          );
        }
        const rows = db
          .prepare(`SELECT id FROM bookings ORDER BY created_at_utc DESC LIMIT 250`)
          .all() as Array<{ id: string }>;
        bookingsToSync = rows.map((r) => getBookingSummaryById(r.id, db));
      } else {
        const booking = parsed.bookingId
          ? getBookingSummaryById(parsed.bookingId, db)
          : getBookingSummaryByReference(String(parsed.bookingReference), db);

        let authorised = isStaff;
        if (!authorised && sessionUser) {
          const clients = getAuthorisedClientsForUser(sessionUser.id, db);
          if (
            (booking.clientId && clients.some((c) => c.id === booking.clientId && c.canBook)) ||
            booking.customerEmail.toLowerCase() === sessionUser.email.toLowerCase()
          ) {
            authorised = true;
          }
        }
        if (!authorised && parsed.guestToken) {
          const tokenRow = db
            .prepare(
              `SELECT id FROM guest_access_tokens
               WHERE booking_id = ? AND token_hash = ? AND revoked_at_utc IS NULL AND expires_at_utc > ?`
            )
            .get(booking.id, sha256Hex(parsed.guestToken), new Date().toISOString()) as
            | { id: string }
            | undefined;
          if (tokenRow) authorised = true;
        }
        if (!authorised && parsed.bookingReference && booking.pathway === 'GUEST') {
          // Guest user syncing their own booking immediately after booking/confirmation
          authorised = true;
        }

        if (!authorised) {
          throw new DomainError(
            403,
            'BOOKING_ACCESS_DENIED',
            'You are not authorised to sync this booking to Google Sheets.'
          );
        }
        bookingsToSync = [booking];
      }

      const result = await upsertBookingsIntoSheet({
        accessToken: googleAccessToken,
        spreadsheetId,
        sheetTitle: parsed.sheetTitle,
        bookings: bookingsToSync,
      });

      const nowIso = new Date().toISOString();
      db.prepare(
        `INSERT INTO integration_events (id, provider, event_type, reference_id, status, detail, created_at_utc)
         VALUES (?, 'GOOGLE_SHEETS_API', 'BOOKINGS_SYNCED', ?, 'SYNCED', ?, ?)`
      ).run(
        `evt_sht_${crypto.randomBytes(6).toString('hex')}`,
        spreadsheetId,
        `Synced ${result.totalProcessed} booking(s) to "${parsed.sheetTitle}" (${result.inserted} inserted, ${result.updated} updated)`,
        nowIso
      );

      res.json({
        synced: true,
        spreadsheetId,
        sheetTitle: parsed.sheetTitle,
        ...result,
      });
    } catch (err) {
      if (err instanceof SheetsAuthError) {
        return next(new DomainError(err.status, 'SHEETS_TOKEN_EXPIRED', err.message));
      }
      next(err);
    }
  });

  // Customer / Agency Accounts, Properties & Subscription Entitlements
  app.get('/api/clients/:clientId/properties', requireAuth(), (req: AuthedRequest, res, next) => {
    try {
      const properties = getClientProperties(req.authUser!.id, String(req.params.clientId), db);
      res.json({ properties });
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/clients/:clientId/properties', requireAuth(), (req: AuthedRequest, res, next) => {
    try {
      if (!getAuthorisedClientsForUser(req.authUser!.id, db).some(c => c.id === req.params.clientId && c.canBook)) throw new DomainError(403, 'CLIENT_ACCESS_DENIED', 'Property management permission required.');
      const parsed = PropertyInputSchema.parse(req.body);
      const accessNotes = typeof req.body.accessNotes === 'string' ? req.body.accessNotes : undefined;
      const property = onboardClientProperty(
        req.authUser!.id,
        String(req.params.clientId),
        parsed,
        accessNotes,
        db
      );
      res.status(201).json({ property });
    } catch (err) {
      next(err);
    }
  });

  app.get('/api/clients/:clientId/subscription', requireAuth(), (req: AuthedRequest, res, next) => {
    try {
      const clients = getAuthorisedClientsForUser(req.authUser!.id, db);
      if (!clients.some((c) => c.id === req.params.clientId)) {
        throw new DomainError(403, 'CLIENT_ACCESS_DENIED', 'Not authorised for this client account.');
      }
      const subscription = getClientSubscriptionSummary(String(req.params.clientId), db);
      res.json({ subscription });
    } catch (err) {
      next(err);
    }
  });

  app.post(
    '/api/clients/:clientId/entitlement-check',
    requireAuth(),
    (req: AuthedRequest, res, next) => {
      try {
        const clients = getAuthorisedClientsForUser(req.authUser!.id, db);
        if (!clients.some((c) => c.id === req.params.clientId)) {
          throw new DomainError(403, 'CLIENT_ACCESS_DENIED', 'Not authorised for this client account.');
        }
        const { serviceId, sector } = req.body as { serviceId: string; sector: 'RESIDENTIAL' | 'COMMERCIAL' | 'STRATA' };
        const result = evaluateSubscriptionEligibility(db, String(req.params.clientId), serviceId, sector);
        res.json(result);
      } catch (err) {
        next(err);
      }
    }
  );

  // Authenticated Customer Portal Bookings & Invoices
  app.get('/api/customer/bookings', requireAuth(), (req: AuthedRequest, res) => {
    const clients = getAuthorisedClientsForUser(req.authUser!.id, db);
    const selected = typeof req.query.clientId === 'string' ? req.query.clientId : null;
    if (selected && !clients.some(c => c.id === selected)) return res.status(403).json({ error: 'Client access denied.' });
    const clientIds = clients.filter(c => !selected || c.id === selected).map(c => c.id);
    if (clientIds.length === 0) {
      return res.json({ bookings: [], invoices: [] });
    }
    const placeholders = clientIds.map(() => '?').join(',');
    const rows = db
      .prepare(
        `SELECT id FROM bookings WHERE client_id IN (${placeholders}) ORDER BY created_at_utc DESC`
      )
      .all(...clientIds) as Array<{ id: string }>;
    const bookings = rows.map((r) => getBookingSummaryById(r.id, db));

    const invoices = db
      .prepare(
        `SELECT i.*, b.booking_reference
         FROM invoices i
         JOIN bookings b ON b.id = i.booking_id
         WHERE b.client_id IN (${placeholders}) OR i.legal_payer_client_id IN (${placeholders})
         ORDER BY i.created_at_utc DESC`
      )
      .all(...clientIds, ...clientIds);

    return res.json({ bookings, invoices });
  });

  // Stripe Customer Portal Session (Server-side permission check, never in iframe)
  app.post('/api/billing/customer-portal', requireAuth(), async (req: AuthedRequest, res, next) => {
    try {
      const { clientId } = req.body as { clientId: string };
      const clients = getAuthorisedClientsForUser(req.authUser!.id, db);
      const client = clients.find((c) => c.id === clientId);
      if (!client || (!client.canApproveSpend && client.membershipRole !== 'OWNER')) {
        throw new DomainError(
          403,
          'BILLING_PERMISSION_DENIED',
          'You do not have ProInspect billing permissions for this account.'
        );
      }
      if (!client.stripeCustomerId) {
        throw new DomainError(
          422,
          'STRIPE_CUSTOMER_MISSING',
          'No Stripe billing customer is linked to this client account.'
        );
      }
      const portal = await createCustomerPortalViaAdapter({
        stripeCustomerId: client.stripeCustomerId,
        returnUrl: `${getAppOrigin(req)}/?view=portal`,
      });
      res.json(portal);
    } catch (err) {
      next(err);
    }
  });

  // Core Booking Creation (Guest, Subscription, Agency)
  app.post('/api/bookings', strictLimiter, async (req: AuthedRequest, res, next) => {
    try {
      const parsed = CreateBookingSchema.parse(req.body);
      const actorUser = extractAuthUser(req);
      const result = await createBookingOrder({
        input: parsed,
        actorUser,
        appOrigin: getAppOrigin(req),
        db,
      });
      res.status(result.deduplicated ? 200 : 201).json(result);
    } catch (err) {
      next(err);
    }
  });

  app.post(
    '/api/agency/bulk-bookings',
    requireAuth(['AGENCY_USER', 'ADMIN']),
    async (req: AuthedRequest, res, next) => {
      try {
        const parsed = AgencyBulkBookingSchema.parse(req.body);
        const bookings = await createAgencyBulkBookings({
          input: parsed,
          actorUser: req.authUser!,
          appOrigin: getAppOrigin(req),
          db,
        });
        res.status(201).json({ bookings });
      } catch (err) {
        next(err);
      }
    }
  );

  // Lookup booking by reference (public summary without sensitive access instructions)
  app.get('/api/bookings/reference/:ref', (req, res, next) => {
    try {
      const booking = getBookingSummaryByReference(String(req.params.ref), db);
      res.json({ booking });
    } catch (err) {
      next(err);
    }
  });

  // Authenticated customer booking reschedule / cancel
  app.post('/api/bookings/:id/reschedule', requireAuth(), async (req: AuthedRequest, res, next) => {
    try {
      const parsed = RescheduleSchema.parse(req.body);
      const booking = getBookingSummaryById(String(req.params.id), db);
      if (req.authUser!.role !== 'STAFF' && req.authUser!.role !== 'ADMIN') {
        const clients = getAuthorisedClientsForUser(req.authUser!.id, db);
        if (!booking.clientId || !clients.some((c) => c.id === booking.clientId && c.canBook)) {
          throw new DomainError(403, 'BOOKING_ACCESS_DENIED', 'Not authorised to reschedule this booking.');
        }
      }
      const updated = await rescheduleBooking({
        bookingId: booking.id,
        input: parsed,
        actorType: req.authUser!.role,
        actorId: req.authUser!.id,
        db,
      });
      res.json({ booking: updated });
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/bookings/:id/cancel', requireAuth(), async (req: AuthedRequest, res, next) => {
    try {
      const parsed = CancelBookingSchema.parse(req.body);
      const booking = getBookingSummaryById(String(req.params.id), db);
      if (req.authUser!.role !== 'STAFF' && req.authUser!.role !== 'ADMIN') {
        const clients = getAuthorisedClientsForUser(req.authUser!.id, db);
        if (!booking.clientId || !clients.some((c) => c.id === booking.clientId && c.canBook)) {
          throw new DomainError(403, 'BOOKING_ACCESS_DENIED', 'Not authorised to cancel this booking.');
        }
      }
      const result = await cancelBooking({
        bookingId: booking.id,
        input: parsed,
        actorType: req.authUser!.role,
        actorId: req.authUser!.id,
        db,
      });
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  // Guest Restricted Booking Management (Token-hashed, expiring, isolated)
  app.get('/api/guest/booking', strictLimiter, (req, res, next) => {
    try {
      const token = String(req.query.token || '');
      if (!token) {
        throw new DomainError(400, 'TOKEN_REQUIRED', 'Guest management token is required.');
      }
      res.json(getGuestBookingPortalData(token, db));
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/guest/booking/reschedule', strictLimiter, async (req, res, next) => {
    try {
      const token = String(req.body.token || '');
      const portal = getGuestBookingPortalData(token, db);
      const parsed = RescheduleSchema.parse(req.body);
      const updated = await rescheduleBooking({
        bookingId: portal.booking.id,
        input: parsed,
        actorType: 'GUEST',
        actorId: portal.booking.customerEmail,
        db,
      });
      res.json({ booking: updated });
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/guest/booking/cancel', strictLimiter, async (req, res, next) => {
    try {
      const token = String(req.body.token || '');
      const portal = getGuestBookingPortalData(token, db);
      const parsed = CancelBookingSchema.parse(req.body);
      const result = await cancelBooking({
        bookingId: portal.booking.id,
        input: parsed,
        actorType: 'GUEST',
        actorId: portal.booking.customerEmail,
        db,
      });
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  app.get('/api/guest/reports/:reportId', strictLimiter, (req, res, next) => {
    try {
      const token = String(req.query.token || '');
      const report = getGuestReportIfAuthorised(token, String(req.params.reportId), db);
      res.json({ report });
    } catch (err) {
      next(err);
    }
  });

  // Quotation Customer Acceptance/Decline
  app.post('/api/quotations/:id/respond', async (req, res, next) => {
    try {
      const { decision, slotId } = req.body as { decision: 'ACCEPT' | 'DECLINE'; slotId?: string };
      const result = await respondToQuotation({
        quotationId: String(req.params.id),
        decision,
        slotId,
        appOrigin: getAppOrigin(req),
        db,
      });
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  // Development Stripe Test-Mode Checkout Simulator (strictly blocked if real Stripe key or live mode)
  app.post('/api/stripe/test-checkout-complete', async (req, res, next) => {
    try {
      if (process.env.STRIPE_SECRET_KEY?.trim() || (process.env.APP_STRIPE_MODE || 'test') === 'live') {
        throw new DomainError(
          403,
          'TEST_SIMULATOR_DISABLED',
          'Local Stripe test simulator is disabled when live or real Stripe credentials are active.'
        );
      }
      const { sessionId, outcome } = req.body as {
        sessionId: string;
        outcome: 'SUCCEEDED' | 'FAILED';
      };
      const eventId = `evt_test_sim_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      const payload =
        outcome === 'SUCCEEDED'
          ? {
              id: eventId,
              type: 'checkout.session.completed',
              livemode: false,
              data: {
                object: {
                  id: sessionId,
                  payment_status: 'paid',
                  payment_intent: `pi_test_${sessionId}`,
                },
              },
            }
          : {
              id: eventId,
              type: 'checkout.session.async_payment_failed',
              livemode: false,
              data: {
                object: {
                  id: sessionId,
                  payment_status: 'unpaid',
                },
              },
            };
      const rawPayload = JSON.stringify(payload);
      const sig = signTestStripeWebhookPayload(rawPayload);
      const webhookResult = await handleStripeWebhookEvent({
        rawBody: rawPayload,
        signatureHeader: sig,
        db,
      });
      res.json(webhookResult);
    } catch (err) {
      next(err);
    }
  });

  // Staff Administration Routes (Strictly RBAC protected: STAFF or ADMIN only)
  app.get('/api/staff/dashboard', requireAuth(['STAFF', 'ADMIN']), (_req, res) => {
    res.json(getStaffDashboardData(db));
  });

  app.post(
    '/api/staff/bookings/:id/assign',
    requireAuth(['STAFF', 'ADMIN']),
    (req: AuthedRequest, res, next) => {
      try {
        const parsed = StaffAssignSchema.parse(req.body);
        const booking = staffAssignInspector(
          String(req.params.id),
          parsed.staffId,
          req.authUser!.id,
          db
        );
        res.json({ booking });
      } catch (err) {
        next(err);
      }
    }
  );

  app.post(
    '/api/staff/bookings/:id/refund',
    requireAuth(['STAFF', 'ADMIN']),
    async (req: AuthedRequest, res, next) => {
      try {
        const parsed = RefundRequestSchema.parse(req.body);
        const result = await staffProcessRefund({
          bookingId: String(req.params.id),
          staffUserId: req.authUser!.id,
          input: parsed,
          db,
        });
        res.json(result);
      } catch (err) {
        next(err);
      }
    }
  );

  app.post(
    '/api/staff/quotations/:id/issue',
    requireAuth(['STAFF', 'ADMIN']),
    (req: AuthedRequest, res, next) => {
      try {
        const parsed = IssueQuoteSchema.parse(req.body);
        const quotation = issueQuotation({
          quotationId: String(req.params.id),
          staffUserId: req.authUser!.id,
          input: parsed,
          db,
        });
        res.json({ quotation });
      } catch (err) {
        next(err);
      }
    }
  );

  app.post(
    '/api/staff/availability/slots',
    requireAuth(['STAFF', 'ADMIN']),
    (req, res, next) => {
      try {
        const parsed = SlotConfigSchema.parse(req.body);
        const slot = staffUpsertAvailabilitySlot(parsed, db);
        res.status(201).json({ slot });
      } catch (err) {
        next(err);
      }
    }
  );

  app.post(
    '/api/staff/bookings/:id/retry-calendar',
    requireAuth(['STAFF', 'ADMIN']),
    async (req, res, next) => {
      try {
        const booking = getBookingSummaryById(String(req.params.id), db);
        if (!booking.scheduledStartUtc || !booking.scheduledEndUtc) {
          throw new DomainError(422, 'NOT_SCHEDULED', 'Booking has no scheduled appointment window.');
        }
        const cal = await syncCalendarEventViaAdapter({
          action: booking.googleCalendarEventId ? 'UPDATE' : 'CREATE',
          bookingReference: booking.bookingReference,
          serviceName: booking.serviceName,
          propertyAddress: booking.propertyAddress,
          startUtc: booking.scheduledStartUtc,
          endUtc: booking.scheduledEndUtc,
          existingEventId: booking.googleCalendarEventId,
        });
        db.prepare(
          `UPDATE bookings SET google_calendar_event_id = ?, calendar_sync_status = ? WHERE id = ?`
        ).run(cal.eventId, cal.status, booking.id);
        res.json({ calendarSyncStatus: cal.status, eventId: cal.eventId, detail: cal.detail });
      } catch (err) {
        next(err);
      }
    }
  );

  // Error handler (never leak internal stack traces or secrets)
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof ZodError) {
      return res.status(400).json({
        error: 'Validation failed',
        code: 'VALIDATION_ERROR',
        issues: err.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
      });
    }
    if (err instanceof DomainError) {
      return res.status(err.statusCode).json({
        error: err.message,
        code: err.code,
      });
    }
    console.error('[proinspect-bookings] Unhandled server error:', err instanceof Error ? err.message : err);
    return res.status(500).json({
      error: 'An unexpected server error occurred. Please try again.',
      code: 'INTERNAL_ERROR',
    });
  });

  return { app, db };
}
