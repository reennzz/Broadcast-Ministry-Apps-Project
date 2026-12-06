import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { createHash, scryptSync, timingSafeEqual } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class AuthService {
  constructor(
    private readonly jwt: JwtService,
    private readonly prisma: PrismaService,
  ) {}

  async login(username: string, password: string) {
    const trimmedUser = username.trim();
    const user = await this.prisma.auth.findUnique({
      where: { username: trimmedUser },
    });

    if (user) {
      if (!user.active || !this.verifyPassword(password, user.password)) {
        throw new UnauthorizedException('Nama pengguna atau kata sandi salah');
      }
      const token = this.jwt.sign({ username: user.username, role: user.role });
      return { token, username: user.username, role: user.role };
    }

    // Fallback to env admin credentials only when Auth table is empty
    const authCount = await this.prisma.auth.count();
    if (authCount === 0) {
      const expectedUser = process.env.ADMIN_USERNAME ?? 'admin';
      const expectedPass = process.env.ADMIN_PASSWORD ?? 'broadcast';
      if (this.same(trimmedUser, expectedUser) && this.same(password, expectedPass)) {
        const token = this.jwt.sign({ username: expectedUser, role: 'ADMIN' });
        return { token, username: expectedUser, role: 'ADMIN' };
      }
    }

    throw new UnauthorizedException('Nama pengguna atau kata sandi salah');
  }

  private verifyPassword(input: string, stored: string): boolean {
    if (stored.startsWith('scrypt$')) {
      const parts = stored.split('$');
      if (parts.length !== 3) return false;
      const [, salt, hashHex] = parts;
      const derived = scryptSync(input, salt, 64);
      const expected = Buffer.from(hashHex, 'hex');
      if (derived.length !== expected.length) return false;
      return timingSafeEqual(derived, expected);
    }
    return this.same(input, stored);
  }

  private same(input: string, expected: string) {
    const left = createHash('sha256').update(input).digest();
    const right = createHash('sha256').update(expected).digest();
    return timingSafeEqual(left, right);
  }
}
