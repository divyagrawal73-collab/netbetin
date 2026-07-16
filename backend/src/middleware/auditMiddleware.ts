import { Request, Response, NextFunction } from 'express';
import { AuthRequest } from './auth';
import { createAuditLog } from '../utils/auditLog';

export function auditLog(action: string, resource: string) {
  return async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
    const originalJson = res.json.bind(res);

    // Intercept response to log after completion
    res.json = function (body: any) {
      // Log asynchronously (don't block response)
      const user = req.user;
      if (user) {
        createAuditLog({
          userId: user.id,
          action,
          resource,
          resourceId: req.params.id ? parseInt(req.params.id as string) : undefined,
          details: {
            method: req.method,
            path: req.path,
            body: req.method !== 'GET' ? req.body : undefined,
            success: body?.success,
          },
          ip: (req.ip as string) || (req.connection?.remoteAddress as string) || 'unknown',
          userAgent: req.headers['user-agent'],
        }).catch(() => {}); // Silent fail for audit logging
      }

      return originalJson(body);
    };

    next();
  };
}
