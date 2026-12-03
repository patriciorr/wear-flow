import { Body, Controller, Get, HttpCode, Inject, Module, OnModuleDestroy, Post, Req, Res, ServiceUnavailableException, UnauthorizedException, UnsupportedMediaTypeException } from '@nestjs/common';
import { createHmac, randomBytes } from 'node:crypto';
import type { Request, Response } from 'express';
import { Pool } from 'pg';
import { verifyCredentials } from './admin-credentials';

const cookieName = 'wearflow_admin';
const sessionDurationMs = 8 * 60 * 60 * 1000;

function tokenHash(token: string): string | undefined {
  const password = process.env.ADMIN_PASSWORD;
  return password ? createHmac('sha256', password).update(token).digest('hex') : undefined;
}

export function getToken(request: Request): string | undefined {
  return request.headers.cookie?.split(';').map((part) => part.trim())
    .find((part) => part.startsWith(`${cookieName}=`))?.slice(cookieName.length + 1);
}

export class AdminSessions implements OnModuleDestroy {
  private readonly pool: Pool;

  constructor() {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) throw new Error('DATABASE_URL is required');
    this.pool = new Pool({ connectionString });
  }

  async create(username: string): Promise<string> {
    const token = randomBytes(32).toString('hex');
    const hash = tokenHash(token);
    if (!hash) throw new ServiceUnavailableException('Administrator login is not configured');
    await this.pool.query(
      'INSERT INTO admin_sessions (token_hash, username, expires_at) VALUES ($1, $2, $3)',
      [hash, username, new Date(Date.now() + sessionDurationMs)],
    );
    return token;
  }

  async find(token: string | undefined): Promise<string | undefined> {
    if (!token || !/^[a-f0-9]{64}$/.test(token)) return undefined;
    const hash = tokenHash(token);
    if (!hash || !process.env.ADMIN_USERNAME) return undefined;
    const result = await this.pool.query<{ username: string }>(
      'SELECT username FROM admin_sessions WHERE token_hash = $1 AND username = $2 AND expires_at > now()',
      [hash, process.env.ADMIN_USERNAME],
    );
    return result.rows[0]?.username;
  }

  async revoke(token: string | undefined): Promise<void> {
    if (token && /^[a-f0-9]{64}$/.test(token)) {
      const hash = tokenHash(token);
      if (hash) await this.pool.query('DELETE FROM admin_sessions WHERE token_hash = $1', [hash]);
    }
  }

  async onModuleDestroy(): Promise<void> {
    await this.pool.end();
  }
}

@Controller('admin')
class AdminController {
  constructor(@Inject(AdminSessions) private readonly sessions: AdminSessions) {}

  @Post('login')
  async login(@Body() body: unknown, @Req() request: Request, @Res({ passthrough: true }) response: Response): Promise<{ username: string }> {
    if (!request.is('application/json')) throw new UnsupportedMediaTypeException('JSON is required');
    const username = process.env.ADMIN_USERNAME;
    const password = process.env.ADMIN_PASSWORD;
    if (!username || !password) throw new ServiceUnavailableException('Administrator login is not configured');
    if (!verifyCredentials(body, username, password)) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const token = await this.sessions.create(username);
    response.cookie(cookieName, token, {
      httpOnly: true, sameSite: 'strict', secure: process.env.COOKIE_SECURE !== 'false',
      path: '/api/admin', maxAge: sessionDurationMs,
    });
    response.status(200);
    return { username };
  }

  @Get('session')
  async session(@Req() request: Request): Promise<{ username: string }> {
    const username = await this.sessions.find(getToken(request));
    if (!username) throw new UnauthorizedException();
    return { username };
  }

  @Post('logout')
  @HttpCode(204)
  async logout(@Req() request: Request, @Res({ passthrough: true }) response: Response): Promise<void> {
    await this.sessions.revoke(getToken(request));
    response.clearCookie(cookieName, {
      httpOnly: true, sameSite: 'strict', secure: process.env.COOKIE_SECURE !== 'false', path: '/api/admin',
    });
  }
}

@Module({ controllers: [AdminController], providers: [AdminSessions], exports: [AdminSessions] })
export class AdminModule {}
