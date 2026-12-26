import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import { DEMO_ACCOUNTS, ensureDemoUser } from '../utils/ensureDemoData.js';

const toPublicUser = (user) => ({
  id: user._id,
  name: user.name,
  email: user.email,
  role: user.role,
});

const signToken = (user) => {
  if (!process.env.JWT_SECRET) {
    throw new Error('JWT_SECRET is not configured on the server');
  }
  return jwt.sign({ id: user._id, role: user.role }, process.env.JWT_SECRET, {
    expiresIn: '7d',
  });
};

export async function register(req, res) {
  const { name, email, password } = req.body ?? {};
  if (!name?.trim() || !email?.trim() || !password) {
    return res.status(400).json({ message: 'Name, email, and password are required' });
  }
  if (password.length < 6) {
    return res.status(400).json({ message: 'Password must be at least 6 characters' });
  }

  const normalizedEmail = email.trim().toLowerCase();
  const exists = await User.findOne({ email: normalizedEmail });
  if (exists) {
    return res.status(409).json({ message: 'An account with this email already exists' });
  }

  // Public registration always creates a learner account
  const user = await User.create({
    name: name.trim(),
    email: normalizedEmail,
    password,
    role: 'learner',
  });

  res.status(201).json({ token: signToken(user), user: toPublicUser(user) });
}

export async function login(req, res) {
  const { email, password } = req.body ?? {};
  if (!email?.trim() || !password) {
    return res.status(400).json({ message: 'Email and password are required' });
  }

  const user = await User.findOne({ email: email.trim().toLowerCase() }).select('+password');
  if (!user || !(await user.comparePassword(password))) {
    return res.status(401).json({ message: 'Invalid email or password' });
  }

  res.json({ token: signToken(user), user: toPublicUser(user) });
}

export function me(req, res) {
  res.json({ user: toPublicUser(req.user) });
}

export async function demoLogin(req, res) {
  if (process.env.NODE_ENV === 'production' && process.env.ENABLE_DEMO_LOGIN !== 'true') {
    return res.status(403).json({ message: 'Quick demo login is disabled in production' });
  }

  const { role } = req.body ?? {};
  if (!role || !DEMO_ACCOUNTS[role]) {
    return res.status(400).json({
      message: 'Role must be one of: owner, office, instructor, learner',
    });
  }

  const user = await ensureDemoUser(role);
  res.json({ token: signToken(user), user: toPublicUser(user) });
}
