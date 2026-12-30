import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { requireAuth, signToken, type AuthedRequest } from '../middleware/auth.js';
import type { VibeMapStore } from '../types.js';

const registerSchema = z.object({
  username: z
    .string()
    .trim()
    .min(3, 'Username must be at least 3 characters')
    .max(30, 'Username must be under 30 characters')
    .regex(/^[a-zA-Z0-9._-]+$/, 'Only letters, numbers, dots, underscores, and hyphens allowed'),
  email: z.string().trim().email('Enter a valid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters').max(128),
});

const loginSchema = z.object({
  email: z.string().trim().email('Enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
});

export function createAuthRouter(store: VibeMapStore): Router {
  const router = Router();

  router.post('/register', async (req, res) => {
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message ?? 'Invalid registration data',
      });
      return;
    }

    try {
      const { username, email, password } = parsed.data;
      const existingEmail = await store.findUserByEmail(email);
      if (existingEmail) {
        res.status(409).json({ error: 'An account with this email already exists' });
        return;
      }

      const existingUsername = await store.findUserByUsername(username);
      if (existingUsername) {
        res.status(409).json({ error: 'That username is already taken' });
        return;
      }

      const passwordHash = await bcrypt.hash(password, 10);
      const user = await store.createUser(username, email, passwordHash);
      const token = signToken({
        userId: user.id,
        username: user.username,
        email: user.email,
      });

      res.status(201).json({ token, user });
    } catch (err) {
      console.error('Register error:', err);
      res.status(500).json({ error: 'Could not register account' });
    }
  });

  router.post('/login', async (req, res) => {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message ?? 'Invalid login credentials',
      });
      return;
    }

    try {
      const { email, password } = parsed.data;
      const userRecord = await store.findUserByEmail(email);
      if (!userRecord) {
        res.status(401).json({ error: 'Invalid email or password' });
        return;
      }

      const matches = await bcrypt.compare(password, userRecord.password_hash);
      if (!matches) {
        res.status(401).json({ error: 'Invalid email or password' });
        return;
      }

      const token = signToken({
        userId: userRecord.id,
        username: userRecord.username,
        email: userRecord.email,
      });

      res.json({
        token,
        user: {
          id: userRecord.id,
          username: userRecord.username,
          email: userRecord.email,
          created_at: userRecord.created_at,
        },
      });
    } catch (err) {
      console.error('Login error:', err);
      res.status(500).json({ error: 'Could not log in' });
    }
  });

  router.get('/me', requireAuth, async (req: AuthedRequest, res) => {
    try {
      const user = await store.findUserById(req.user!.userId);
      if (!user) {
        res.status(404).json({ error: 'User not found' });
        return;
      }
      res.json({
        user: {
          id: user.id,
          username: user.username,
          email: user.email,
          created_at: user.created_at,
        },
      });
    } catch (err) {
      console.error('Me error:', err);
      res.status(500).json({ error: 'Failed to load profile' });
    }
  });

  return router;
}
