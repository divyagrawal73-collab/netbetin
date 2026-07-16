import { Request, Response, NextFunction } from 'express';
import { v4 as uuidv4 } from 'uuid';

// ============================================================
// 1. REQUEST ID TRACKING
// ============================================================
export function requestId(req: Request, res: Response, next: NextFunction): void {
  const id = (req.headers['x-request-id'] as string) || uuidv4();
  req.headers['x-request-id'] = id;
  res.setHeader('X-Request-Id', id);
  next();
}

// ============================================================
// 2. HTTPS ENFORCEMENT (skip in development)
// ============================================================
export function enforceHttps(req: Request, res: Response, next: NextFunction): void {
  if (process.env.NODE_ENV === 'production') {
    if (req.headers['x-forwarded-proto'] !== 'https' && !req.secure) {
      return res.redirect(301, `https://${req.headers.host}${req.url}`);
    }
  }
  next();
}

// ============================================================
// 3. ACCOUNT LOCKOUT
// ============================================================
interface FailedAttempt {
  count: number;
  lastAttempt: number;
  lockedUntil: number | null;
}

const loginAttempts = new Map<string, FailedAttempt>();
const MAX_ATTEMPTS = 5;
const LOCKOUT_DURATION = 15 * 60 * 1000; // 15 minutes
const ATTEMPT_WINDOW = 15 * 60 * 1000; // 15 minute window

function getFailedAttempts(key: string): FailedAttempt {
  const existing = loginAttempts.get(key);
  if (existing) {
    // Reset if window expired
    if (Date.now() - existing.lastAttempt > ATTEMPT_WINDOW) {
      loginAttempts.delete(key);
      return { count: 0, lastAttempt: Date.now(), lockedUntil: null };
    }
    return existing;
  }
  return { count: 0, lastAttempt: Date.now(), lockedUntil: null };
}

export function checkAccountLockout(key: string): { locked: boolean; remainingMs: number } {
  const attempts = getFailedAttempts(key);

  // Check if currently locked
  if (attempts.lockedUntil && Date.now() < attempts.lockedUntil) {
    return { locked: true, remainingMs: attempts.lockedUntil - Date.now() };
  }

  // If lock expired, clear it
  if (attempts.lockedUntil && Date.now() >= attempts.lockedUntil) {
    loginAttempts.delete(key);
    return { locked: false, remainingMs: 0 };
  }

  return { locked: false, remainingMs: 0 };
}

export function recordFailedLogin(key: string): void {
  const attempts = getFailedAttempts(key);
  attempts.count++;
  attempts.lastAttempt = Date.now();

  if (attempts.count >= MAX_ATTEMPTS) {
    attempts.lockedUntil = Date.now() + LOCKOUT_DURATION;
    console.warn(`[Security] Account locked: ${key} (${attempts.count} failed attempts)`);
  }

  loginAttempts.set(key, attempts);
}

export function clearFailedLogins(key: string): void {
  loginAttempts.delete(key);
}

// Cleanup old entries every 30 minutes
setInterval(() => {
  const now = Date.now();
  for (const [key, value] of loginAttempts.entries()) {
    if (now - value.lastAttempt > ATTEMPT_WINDOW * 2) {
      loginAttempts.delete(key);
    }
  }
}, 30 * 60 * 1000);

// ============================================================
// 4. PASSWORD COMPLEXITY VALIDATION
// ============================================================
export function validatePasswordStrength(password: string): { valid: boolean; message: string } {
  if (password.length < 8) {
    return { valid: false, message: 'Password must be at least 8 characters long.' };
  }
  if (password.length > 64) {
    return { valid: false, message: 'Password must not exceed 64 characters.' };
  }
  if (!/[A-Z]/.test(password)) {
    return { valid: false, message: 'Password must contain at least one uppercase letter.' };
  }
  if (!/[a-z]/.test(password)) {
    return { valid: false, message: 'Password must contain at least one lowercase letter.' };
  }
  if (!/[0-9]/.test(password)) {
    return { valid: false, message: 'Password must contain at least one number.' };
  }
  if (!/[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(password)) {
    return { valid: false, message: 'Password must contain at least one special character.' };
  }
  return { valid: true, message: '' };
}

// ============================================================
// 5. USERNAME VALIDATION
// ============================================================
export function validateUsername(username: string): { valid: boolean; message: string } {
  if (username.length < 3) {
    return { valid: false, message: 'Username must be at least 3 characters long.' };
  }
  if (username.length > 30) {
    return { valid: false, message: 'Username must not exceed 30 characters.' };
  }
  if (!/^[a-zA-Z0-9_]+$/.test(username)) {
    return { valid: false, message: 'Username can only contain letters, numbers, and underscores.' };
  }
  return { valid: true, message: '' };
}

// ============================================================
// 6. SECURITY HEADERS (additional to helmet)
// ============================================================
export function securityHeaders(req: Request, res: Response, next: NextFunction): void {
  // Prevent MIME type sniffing
  res.setHeader('X-Content-Type-Options', 'nosniff');
  // Prevent clickjacking
  res.setHeader('X-Frame-Options', 'DENY');
  // XSS protection
  res.setHeader('X-XSS-Protection', '1; mode=block');
  // Referrer policy
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  // Permissions policy
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  // HSTS (only in production)
  if (process.env.NODE_ENV === 'production') {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains; preload');
  }
  next();
}

// ============================================================
// 7. REQUEST BODY SIZE CHECK
// ============================================================
export function bodySizeCheck(limitBytes: number = 10240) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const contentLength = parseInt(req.headers['content-length'] || '0', 10);
    if (contentLength > limitBytes) {
      res.status(413).json({ success: false, message: 'Request body too large.' });
      return;
    }
    next();
  };
}

// ============================================================
// 8. SUSPICIOUS INPUT DETECTION
// ============================================================
const SQL_INJECTION_PATTERNS = [
  /(\b(union|select|insert|update|delete|drop|create|alter|exec|execute|truncate)\b)/i,
  /(--|;|\/\*|\*\/|xp_|sp_)/i,
  /(\b(or|and)\b\s+\d+\s*=\s*\d+)/i,
  /('|")\s*(or|and)\s+('|")/i,
];

const XSS_PATTERNS = [
  /<script\b[^>]*>[\s\S]*?<\/script>/gi,
  /javascript:/gi,
  /on\w+\s*=/gi,
  /<iframe\b/gi,
  /<object\b/gi,
  /<embed\b/gi,
];

export function detectSuspiciousInput(req: Request, res: Response, next: NextFunction): void {
  const checkString = (str: string): boolean => {
    for (const pattern of [...SQL_INJECTION_PATTERNS, ...XSS_PATTERNS]) {
      if (pattern.test(str)) return true;
    }
    return false;
  };

  const checkValue = (value: any): boolean => {
    if (typeof value === 'string') return checkString(value);
    if (typeof value === 'object' && value !== null) {
      for (const v of Object.values(value)) {
        if (checkValue(v)) return true;
      }
    }
    return false;
  };

  // Check URL
  if (checkString(req.url)) {
    console.warn(`[Security] Suspicious URL detected: ${req.url} from ${req.ip}`);
    res.status(400).json({ success: false, message: 'Invalid request.' });
    return;
  }

  // Check body
  if (req.body && checkValue(req.body)) {
    console.warn(`[Security] Suspicious input detected from ${req.ip}: ${req.url}`);
    res.status(400).json({ success: false, message: 'Invalid input detected.' });
    return;
  }

  // Check query params
  if (req.query && checkValue(req.query)) {
    console.warn(`[Security] Suspicious query detected from ${req.ip}: ${req.url}`);
    res.status(400).json({ success: false, message: 'Invalid query parameters.' });
    return;
  }

  next();
}
