import { createHmac, pbkdf2Sync, randomBytes, timingSafeEqual } from 'crypto';
import { mkdir, readFile, writeFile } from 'fs/promises';
import path from 'path';
import type { NextFunction, Request, Response } from 'express';

type StoredUser = {
  id: string;
  username: string;
  role: 'admin' | 'user';
  passwordHash: string;
  salt: string;
  createdAt: string;
};

export type AuthUser = {
  id: string;
  username: string;
  role: 'admin' | 'user';
};

export type AuthedRequest = Request & {
  user?: AuthUser;
};

const dataDir = path.resolve(process.cwd(), 'data');
const filePath = path.join(dataDir, 'users.json');
const tokenSecret = process.env.AUTH_TOKEN_SECRET || 'worldcup-local-auth-secret';
const adminId = 'admin';

async function readUsers(): Promise<Record<string, StoredUser>> {
  const admin = createStoredUser(adminId, 'admin', 'admin', 'admin', new Date(0).toISOString());
  try {
    const content = await readFile(filePath, 'utf-8');
    const users = JSON.parse(content) as Record<string, StoredUser>;
    users[adminId] = admin;
    return users;
  } catch {
    return { [adminId]: admin };
  }
}

async function writeUsers(users: Record<string, StoredUser>) {
  await mkdir(dataDir, { recursive: true });
  await writeFile(filePath, `${JSON.stringify(users, null, 2)}\n`, 'utf-8');
}

function passwordHash(password: string, salt: string) {
  return pbkdf2Sync(password, salt, 120000, 32, 'sha256').toString('hex');
}

function createStoredUser(id: string, username: string, password: string, role: 'admin' | 'user', createdAt: string): StoredUser {
  const salt = `fixed-${id}`;
  return {
    id,
    username,
    role,
    passwordHash: passwordHash(password, salt),
    salt,
    createdAt,
  };
}

function safeEqual(left: string, right: string) {
  const leftBuffer = Buffer.from(left);
  const rightBuffer = Buffer.from(right);
  return leftBuffer.length === rightBuffer.length && timingSafeEqual(leftBuffer, rightBuffer);
}

function base64url(value: string) {
  return Buffer.from(value).toString('base64url');
}

function sign(payload: string) {
  return createHmac('sha256', tokenSecret).update(payload).digest('base64url');
}

function createToken(user: AuthUser) {
  const payload = base64url(JSON.stringify(user));
  return `${payload}.${sign(payload)}`;
}

export function verifyToken(token?: string): AuthUser | undefined {
  if (!token) return undefined;
  const [payload, signature] = token.split('.');
  if (!payload || !signature || sign(payload) !== signature) return undefined;
  try {
    return JSON.parse(Buffer.from(payload, 'base64url').toString('utf-8')) as AuthUser;
  } catch {
    return undefined;
  }
}

export async function registerUser(username: string, password: string, confirmPassword: string) {
  const normalized = username.trim();
  if (normalized.length < 2) throw new Error('用户名至少需要 2 个字符');
  if (password.length < 6) throw new Error('密码至少需要 6 位');
  if (password !== confirmPassword) throw new Error('两次输入的密码不一致');

  const users = await readUsers();
  const exists = Object.values(users).some((user) => user.username.toLowerCase() === normalized.toLowerCase());
  if (exists) throw new Error('用户名已存在');

  const salt = randomBytes(16).toString('hex');
  const user: StoredUser = {
    id: randomBytes(12).toString('hex'),
    username: normalized,
    role: 'user',
    passwordHash: passwordHash(password, salt),
    salt,
    createdAt: new Date().toISOString(),
  };
  users[user.id] = user;
  await writeUsers(users);
  const authUser = { id: user.id, username: user.username, role: user.role };
  return { user: authUser, token: createToken(authUser) };
}

export async function loginUser(username: string, password: string) {
  const users = await readUsers();
  const user = Object.values(users).find((item) => item.username.toLowerCase() === username.trim().toLowerCase());
  if (!user || !safeEqual(user.passwordHash, passwordHash(password, user.salt))) {
    throw new Error('用户名或密码错误');
  }
  const authUser = { id: user.id, username: user.username, role: user.role ?? 'user' };
  return { user: authUser, token: createToken(authUser) };
}

export async function listUsersForAdmin() {
  const users = await readUsers();
  return Object.values(users)
    .map((user) => ({
      id: user.id,
      username: user.username,
      role: user.role ?? 'user',
      createdAt: user.createdAt,
    }))
    .sort((a, b) => a.username.localeCompare(b.username));
}

export function authFromRequest(req: Request) {
  const header = req.headers.authorization;
  const token = header?.startsWith('Bearer ') ? header.slice(7) : undefined;
  return verifyToken(token);
}

export function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  const user = authFromRequest(req);
  if (!user) {
    res.status(401).json({ error: '请先登录后再使用这个功能' });
    return;
  }
  req.user = user;
  next();
}

export function requireUser(req: AuthedRequest, res: Response, next: NextFunction) {
  const user = authFromRequest(req);
  if (!user) {
    res.status(401).json({ error: '请先登录后再使用这个功能' });
    return;
  }
  if (user.role === 'admin') {
    res.status(403).json({ error: '管理员账号只可管理后台，不能使用每日预测' });
    return;
  }
  req.user = user;
  next();
}

export function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction) {
  const user = authFromRequest(req);
  if (!user) {
    res.status(401).json({ error: '请先登录管理员账号' });
    return;
  }
  if (user.role !== 'admin') {
    res.status(403).json({ error: '只有管理员可以访问数据后台' });
    return;
  }
  req.user = user;
  next();
}
