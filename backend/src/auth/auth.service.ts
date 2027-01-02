import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { createHash, scryptSync, timingSafeEqual } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import type { UpdateAuthUserDto } from './dto/update-auth.dto';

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

  async listUsers() {
    return this.prisma.auth.findMany({
      select: {
        id: true,
        username: true,
        email: true,
        role: true,
      },
      orderBy: { username: 'asc' },
    });
  }

  async updateUser(id: string, dto: UpdateAuthUserDto) {
    const existing = await this.prisma.auth.findUnique({
      where: { id },
      select: { id: true, username: true },
    });
    if (!existing) {
      throw new NotFoundException('Akun tidak ditemukan');
    }

    const username = dto.username.trim();
    if (!username) {
      throw new BadRequestException('Username wajib diisi');
    }

    const rawEmail = typeof dto.email === 'string' ? dto.email.trim() : '';
    if (rawEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawEmail)) {
      throw new BadRequestException('Format email tidak valid');
    }

    if (username !== existing.username) {
      const duplicate = await this.prisma.auth.findUnique({
        where: { username },
        select: { id: true },
      });
      if (duplicate) {
        throw new ConflictException('Username sudah digunakan');
      }
    }

    return this.prisma.auth.update({
      where: { id },
      data: {
        username,
        email: rawEmail || null,
        role: dto.role,
      },
      select: {
        id: true,
        username: true,
        email: true,
        role: true,
      },
    });
  }

  async deleteUser(id: string, currentUsername?: string) {
    const existing = await this.prisma.auth.findUnique({
      where: { id },
      select: { id: true, username: true },
    });
    if (!existing) {
      throw new NotFoundException('Akun tidak ditemukan');
    }
    if (
      currentUsername &&
      existing.username.toLowerCase() === currentUsername.trim().toLowerCase()
    ) {
      throw new BadRequestException(
        'Tidak dapat menghapus akun yang sedang digunakan',
      );
    }

    await this.prisma.auth.delete({ where: { id } });
    return { ok: true, id };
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
