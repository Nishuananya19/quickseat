import { Router, Response } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { pgPool } from '../db';
import { AuthRequest, loginRateLimiter, verifyToken, requireRole } from '../middleware';

const router = Router();

const registerSchema = z.object({
  name: z.string().min(2),
  email: z.string().email(),
  password: z.string().min(6),
  role: z.enum(['ADMIN', 'ORGANIZER', 'ATTENDEE']),
});

router.post('/register', async (req: AuthRequest, res: Response) => {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ message: 'Invalid input', errors: parsed.error.issues });
    return;
  }

  const { name, email, password, role } = parsed.data;
  const hashedPassword = await bcrypt.hash(password, 10);
  const isApproved = role === 'ORGANIZER' ? false : true;

  try {
    const result = await pgPool.query(
      'INSERT INTO users (name, email, password, role, is_approved) VALUES ($1, $2, $3, $4, $5) RETURNING id, name, email, role, is_approved',
      [name, email, hashedPassword, role, isApproved]
    );
    res.status(201).json({ message: 'User registered successfully', user: result.rows[0] });
  } catch (err: any) {
    if (err.code === '23505') {
      res.status(400).json({ message: 'Email already exists' });
      return;
    }
    throw err; 
  }
});

router.post('/login', loginRateLimiter, async (req: AuthRequest, res: Response) => {
  const { email, password } = req.body;
  if (!email || !password) {
    res.status(400).json({ message: 'Email and password are required' });
    return;
  }

  const result = await pgPool.query('SELECT * FROM users WHERE email = $1', [email]);
  const user = result.rows[0];

  if (!user || !(await bcrypt.compare(password, user.password))) {
    res.status(401).json({ message: 'Invalid email or password' });
    return;
  }

  const accessToken = jwt.sign(
    { id: user.id, role: user.role },
    process.env.JWT_ACCESS_SECRET as string,
    { expiresIn: '15m' }
  );

  const refreshToken = jwt.sign(
    { id: user.id, role: user.role },
    process.env.JWT_REFRESH_SECRET as string,
    { expiresIn: '7d' }
  );

  res.json({
    message: 'Login successful',
    accessToken,
    refreshToken,
    user: { id: user.id, name: user.name, email: user.email, role: user.role, is_approved: user.is_approved },
  });
});

router.post('/refresh', (req: AuthRequest, res: Response) => {
  const { refreshToken } = req.body;
  if (!refreshToken) {
    res.status(401).json({ message: 'Refresh token required' });
    return;
  }

  try {
    const decoded = jwt.verify(refreshToken, process.env.JWT_REFRESH_SECRET as string) as {
      id: number;
      role: 'ADMIN' | 'ORGANIZER' | 'ATTENDEE';
    };
    const newAccessToken = jwt.sign(
      { id: decoded.id, role: decoded.role },
      process.env.JWT_ACCESS_SECRET as string,
      { expiresIn: '15m' }
    );
    res.json({ accessToken: newAccessToken });
  } catch (err) {
    res.status(401).json({ message: 'Invalid or expired refresh token' });
  }
});

router.get('/organizers', verifyToken, requireRole(['ADMIN']), async (req: AuthRequest, res: Response) => {
  const result = await pgPool.query("SELECT id, name, email, is_approved FROM users WHERE role = 'ORGANIZER' ORDER BY id DESC");
  res.json(result.rows);
});

router.patch('/approve-organizer/:id', verifyToken, requireRole(['ADMIN']), async (req: AuthRequest, res: Response) => {
  const { id } = req.params;
  const result = await pgPool.query(
    "UPDATE users SET is_approved = TRUE WHERE id = $1 AND role = 'ORGANIZER' RETURNING id, name, email, is_approved",
    [id]
  );
  if (result.rows.length === 0) {
    res.status(404).json({ message: 'Organizer not found' });
    return;
  }
  res.json({ message: 'Organizer approved', organizer: result.rows[0] });
});

export default router;
