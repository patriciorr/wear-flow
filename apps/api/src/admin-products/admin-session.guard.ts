import { CanActivate, ExecutionContext, Inject, Injectable, UnauthorizedException } from '@nestjs/common';
import type { Request } from 'express';
import { AdminSessions, getToken } from '../admin';

@Injectable()
export class AdminSessionGuard implements CanActivate {
  constructor(@Inject(AdminSessions) private readonly sessions: AdminSessions) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<Request>();
    if (!await this.sessions.find(getToken(request))) throw new UnauthorizedException();
    return true;
  }
}
