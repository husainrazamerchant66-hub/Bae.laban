import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'node:fs/promises';
import path from 'node:path';
import type { AdminScope } from './src/data/baelabanData.ts';
import {
  claimAdminPasswordForScope,
  createValidatedOrder,
  getAuthStatusForScope,
  listOrdersForAdmin,
  loadAdminCredentials,
  updateOrderStatus,
} from './server/orderStore.ts';
import {
  isValidAdminScope,
  signAdminToken,
  verifyAdminToken,
  verifyScopePassword,
  type AdminTokenPayload,
} from './server/security.ts';

interface AuthenticatedRequest extends Request {
  adminAuth?: AdminTokenPayload;
}

const LOGIN_WINDOW_MS = 10 * 60 * 1000;
const MAX_LOGIN_ATTEMPTS = 15;
const loginAttemptMap = new Map<string, { count: number; resetAt: number }>();

function getAttemptKey(req: Request, scope: AdminScope): string {
  const ip = req.ip || req.socket.remoteAddress || 'unknown';
  return `${ip}::${scope}`;
}

function checkRateLimit(key: string): boolean {
  const now = Date.now();
  const entry = loginAttemptMap.get(key);
  if (!entry || now >= entry.resetAt) {
    return true;
  }
  return entry.count < MAX_LOGIN_ATTEMPTS;
}

function recordFailedAttempt(key: string): void {
  const now = Date.now();
  const entry = loginAttemptMap.get(key);
  if (!entry || now >= entry.resetAt) {
    loginAttemptMap.set(key, { count: 1, resetAt: now + LOGIN_WINDOW_MS });
  } else {
    entry.count += 1;
  }
}

function clearFailedAttempts(key: string): void {
  loginAttemptMap.delete(key);
}

function requireAdminAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  const payload = verifyAdminToken(token);
  if (!payload) {
    res.status(401).json({ error: 'Session expired or invalid. Please sign in.' });
    return;
  }

  req.adminAuth = payload;
  next();
}

async function startServer(): Promise<void> {
  const app = express();
  const port = Number(process.env.PORT) || 3000;
  const isProd = process.env.NODE_ENV === 'production';

  app.disable('x-powered-by');
  app.use(express.json({ limit: '64kb' }));
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'same-origin');
    next();
  });

  // Health check
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  // Public customer order submission
  app.post('/api/orders', async (req, res) => {
    try {
      const result = await createValidatedOrder(req.body);
      if (!result.ok) {
        res.status(result.status).json({ error: result.error });
        return;
      }
      res.status(201).json({ order: result.order });
    } catch (err) {
      console.error('Order creation error:', err);
      res.status(500).json({ error: 'Unable to submit pickup order right now.' });
    }
  });

  // Admin auth status check (whether env passcode or first-run claim is active)
  app.get('/api/admin/auth/status', async (req, res) => {
    const scopeParam = req.query.scope;
    if (!isValidAdminScope(scopeParam)) {
      res.status(400).json({ error: 'Invalid admin scope.' });
      return;
    }
    try {
      const status = await getAuthStatusForScope(scopeParam);
      res.json(status);
    } catch (err) {
      console.error('Auth status check failed:', err);
      res.status(500).json({ error: 'Unable to check counter auth status.' });
    }
  });

  // One-time first-run admin passcode setup (locked once claimed or env configured)
  app.post('/api/admin/auth/setup', async (req, res) => {
    const scope = req.body?.scope;
    const password = req.body?.password;
    if (!isValidAdminScope(scope)) {
      res.status(400).json({ error: 'Invalid admin scope.' });
      return;
    }
    try {
      const result = await claimAdminPasswordForScope(scope, password);
      if (!result.ok) {
        res.status(result.status).json({ error: result.error });
        return;
      }
      const token = signAdminToken(scope);
      res.status(201).json({ token, scope });
    } catch (err) {
      console.error('Admin setup failed:', err);
      res.status(500).json({ error: 'Unable to save admin passcode.' });
    }
  });

  // Admin password login
  app.post('/api/admin/auth/login', async (req, res) => {
    const scope = req.body?.scope;
    const password =
      typeof req.body?.password === 'string' ? req.body.password : '';

    if (!isValidAdminScope(scope)) {
      res.status(400).json({ error: 'Invalid admin scope.' });
      return;
    }

    const attemptKey = getAttemptKey(req, scope);
    if (!checkRateLimit(attemptKey)) {
      res.status(429).json({
        error: 'Too many passcode attempts. Please wait a few minutes and try again.',
      });
      return;
    }

    try {
      const status = await getAuthStatusForScope(scope);
      if (status.canSetup) {
        res.status(409).json({
          error: 'No passcode has been set for this counter yet.',
          canSetup: true,
        });
        return;
      }

      const storedCredentials = await loadAdminCredentials();
      const valid = verifyScopePassword(scope, password, storedCredentials);
      if (!valid) {
        recordFailedAttempt(attemptKey);
        res.status(401).json({ error: 'Incorrect counter passcode.' });
        return;
      }

      clearFailedAttempts(attemptKey);
      const token = signAdminToken(scope);
      res.json({ token, scope });
    } catch (err) {
      console.error('Admin login error:', err);
      res.status(500).json({ error: 'Unable to verify passcode right now.' });
    }
  });

  // Protected admin order queue read
  app.get('/api/admin/orders', requireAdminAuth, async (req: AuthenticatedRequest, res) => {
    const auth = req.adminAuth!;
    const requestedScope = req.query.scope;

    if (
      isValidAdminScope(requestedScope) &&
      requestedScope !== auth.scope &&
      auth.scope !== 'global'
    ) {
      res.status(403).json({
        error: 'Your session is scoped to a single branch counter.',
      });
      return;
    }

    try {
      const branchFilter =
        typeof req.query.branch === 'string' ? req.query.branch : undefined;
      const effectiveScope =
        auth.scope === 'global' &&
        (requestedScope === 'clareroad' || requestedScope === 'jogeshwari')
          ? requestedScope
          : auth.scope;

      const orders = await listOrdersForAdmin(effectiveScope, branchFilter);
      res.json({ scope: auth.scope, orders });
    } catch (err) {
      console.error('Fetch orders error:', err);
      res.status(500).json({ error: 'Unable to load counter orders.' });
    }
  });

  // Protected admin order status mutation
  app.patch(
    '/api/admin/orders/:id/status',
    requireAdminAuth,
    async (req: AuthenticatedRequest, res) => {
      const auth = req.adminAuth!;
      const orderId = req.params.id;
      const nextStatus = req.body?.status;

      try {
        const result = await updateOrderStatus(orderId, nextStatus, auth.scope);
        if (!result.ok) {
          res.status(result.status).json({ error: result.error });
          return;
        }
        res.json({ order: result.order });
      } catch (err) {
        console.error('Update order status error:', err);
        res.status(500).json({ error: 'Unable to update order status.' });
      }
    }
  );

  // Unknown API route guard
  app.all('/api/*', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);

    app.get('*', async (req, res, next) => {
      try {
        const indexPath = path.resolve(process.cwd(), 'index.html');
        const template = await fs.readFile(indexPath, 'utf8');
        const html = await vite.transformIndexHtml(req.originalUrl, template);
        res.status(200).set({ 'Content-Type': 'text/html' }).end(html);
      } catch (err) {
        vite.ssrFixStacktrace(err as Error);
        next(err);
      }
    });
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`BAE LABAN Mumbai server listening on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});
