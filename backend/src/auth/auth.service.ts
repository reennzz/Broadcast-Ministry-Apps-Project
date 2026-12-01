import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { createHash, timingSafeEqual } from 'crypto';

@Injectable()
export class AuthService {
  constructor(private readonly jwt: JwtService) {}

  login(username: string, password: string) {
    const expectedUser = process.env.ADMIN_USERNAME ?? 'admin';
    const expectedPass = process.env.ADMIN_PASSWORD ?? 'broadcast';
    if (
      !this.same(username, expectedUser) ||
      !this.same(password, expectedPass)
    ) {
      throw new UnauthorizedException('Nama pengguna atau kata sandi salah');
    }
    const token = this.jwt.sign({ username: expectedUser });
    return { token, username: expectedUser };
  }

  private same(input: string, expected: string) {
    const left = createHash('sha256').update(input).digest();
    const right = createHash('sha256').update(expected).digest();
    return timingSafeEqual(left, right);
  }
}
