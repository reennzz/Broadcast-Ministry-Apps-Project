import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Request } from 'express';

export const AUTH_COOKIE = 'bt_token';

export type AuthRequest = Request & {
  cookies?: Record<string, string>;
  user?: { username: string };
};

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(private readonly jwt: JwtService) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<AuthRequest>();
    const header = request.headers.authorization;
    const bearer = header?.startsWith('Bearer ') ? header.slice(7) : undefined;
    const cookies = request.cookies as Record<string, unknown> | undefined;
    const cookieToken =
      typeof cookies?.[AUTH_COOKIE] === 'string'
        ? cookies[AUTH_COOKIE]
        : undefined;
    const token = cookieToken ?? bearer;
    if (!token) {
      throw new UnauthorizedException(
        'Masuk sebagai admin untuk mengubah data',
      );
    }
    try {
      const payload = this.jwt.verify<{ username: string }>(token);
      request.user = { username: payload.username };
      return true;
    } catch {
      throw new UnauthorizedException('Sesi admin sudah berakhir');
    }
  }
}
