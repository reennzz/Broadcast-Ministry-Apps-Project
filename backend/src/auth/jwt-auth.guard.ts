import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Request } from 'express';
import { PrismaService } from '../prisma/prisma.service';

export const AUTH_COOKIE = 'bt_token';

export type AuthUser = {
  username: string;
  role: string;
};

export type AuthRequest = Request & {
  cookies?: Record<string, string>;
  user?: AuthUser;
};

export function extractToken(request: AuthRequest): string | undefined {
  const header = request.headers.authorization;
  const bearer = header?.startsWith('Bearer ') ? header.slice(7) : undefined;
  const cookies = request.cookies as Record<string, unknown> | undefined;
  const cookieToken =
    typeof cookies?.[AUTH_COOKIE] === 'string'
      ? cookies[AUTH_COOKIE]
      : undefined;
  return cookieToken ?? bearer;
}

export async function resolveAuthUser(
  jwt: JwtService,
  prisma: PrismaService,
  token: string,
): Promise<AuthUser | null> {
  const payload = jwt.verify<{ username: string; role?: string }>(token);
  const dbUser = await prisma.auth.findUnique({
    where: { username: payload.username },
    select: { username: true, role: true, active: true },
  });
  if (dbUser) {
    if (!dbUser.active) return null;
    return { username: dbUser.username, role: dbUser.role };
  }
  const authCount = await prisma.auth.count();
  if (authCount === 0) {
    return { username: payload.username, role: payload.role ?? 'ADMIN' };
  }
  return null;
}

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly jwt: JwtService,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthRequest>();
    const token = extractToken(request);
    if (!token) {
      throw new UnauthorizedException(
        'Masuk sebagai admin untuk mengubah data',
      );
    }
    try {
      const user = await resolveAuthUser(this.jwt, this.prisma, token);
      if (!user) {
        throw new UnauthorizedException('Sesi admin sudah berakhir');
      }
      request.user = user;
      return true;
    } catch {
      throw new UnauthorizedException('Sesi admin sudah berakhir');
    }
  }
}

@Injectable()
export class OptionalJwtAuthGuard implements CanActivate {
  constructor(
    private readonly jwt: JwtService,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthRequest>();
    const token = extractToken(request);
    if (!token) {
      return true;
    }
    try {
      const user = await resolveAuthUser(this.jwt, this.prisma, token);
      if (user) {
        request.user = user;
      }
    } catch {
      // Ignore invalid/expired token on optional endpoints
    }
    return true;
  }
}
