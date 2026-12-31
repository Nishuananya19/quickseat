import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { redis, pgPool } from './db';

export interface AuthRequest extends Request {
  user?: {
    id: number;
    role: 'ADMIN' | 'ORGANIZER' | 'ATTENDEE';
  };
}

export const loginRateLimiter = async (req: AuthRequest, res: Response, next: NextFunction) => {
  const ip = req.ip || 'unknown';
  const key = `login_limit:${ip}`;

  const attempts = await redis.incr(key);
  if (attempts === 1) {
    await redis.expire(key, 60); 
  }

  if (attempts > 5) {
    res.status(429).json({ message: 'Too many login attempts. Please try again after 1 minute.' });
    return;
  }

  next();
};

export const verifyToken = (req: AuthRequest, res: Response, next: NextFunction) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ message: 'Unauthorized: No token provided' });
    return;
  }

  const token = authHeader.split(' ')[1];
  try {
    const decoded = jwt.verify(token, process.env.JWT_ACCESS_SECRET as string) as {
      id: number;
      role: 'ADMIN' | 'ORGANIZER' | 'ATTENDEE';
    };
    req.user = decoded;
    next();
  } catch (err) {
    res.status(401).json({ message: 'Unauthorized: Invalid or expired token' });
  }
};

export const requireRole = (roles: Array<'ADMIN' | 'ORGANIZER' | 'ATTENDEE'>) => {
  return async (req: AuthRequest, res: Response, next: NextFunction) => {
    if (!req.user || !roles.includes(req.user.role)) {
      res.status(403).json({ message: 'Forbidden: You do not have permission' });
      return;
    }

    if (req.user.role === 'ORGANIZER') {
      const result = await pgPool.query('SELECT is_approved FROM users WHERE id = $1', [req.user.id]);
      if (!result.rows[0]?.is_approved) {
        res.status(403).json({ message: 'Forbidden: Organizer account is pending Admin approval' });
        return;
      }
    }

    next();
  };
};
