import {
  Body,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { Response } from 'express';
import { canManageMaintenance } from '../common/auth-roles';
import { SkipMaintenance } from '../maintenance/maintenance.guard';
import { AuthService } from './auth.service';
import { LoginDto } from './dto/login.dto';
import { UpdateAuthUserDto } from './dto/update-auth.dto';
import { AUTH_COOKIE, JwtAuthGuard } from './jwt-auth.guard';
import type { AuthRequest } from './jwt-auth.guard';

const cookieOptions = {
  httpOnly: true,
  sameSite: 'lax' as const,
  secure: false,
  path: '/',
  maxAge: 7 * 24 * 60 * 60 * 1000,
};

@Controller('auth')
@SkipMaintenance()
export class AuthController {
  constructor(private readonly auth: AuthService) { }

  @Post('login')
  @HttpCode(200)
  async login(
    @Body() dto: LoginDto,
    @Res({ passthrough: true }) response: Response,
  ) {
    const result = await this.auth.login(dto.username, dto.password);
    response.cookie(AUTH_COOKIE, result.token, cookieOptions);
    return { username: result.username, role: result.role };
  }

  @Post('logout')
  @HttpCode(200)
  logout(@Res({ passthrough: true }) response: Response) {
    response.clearCookie(AUTH_COOKIE, { path: '/' });
    return { ok: true };
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  me(@Req() request: AuthRequest) {
    return {
      username: request.user?.username ?? 'admin',
      role: request.user?.role ?? 'ADMIN',
    };
  }

  @Get('users')
  @UseGuards(JwtAuthGuard)
  listUsers(@Req() request: AuthRequest) {
    if (!canManageMaintenance(request.user?.username)) {
      throw new ForbiddenException(
        'Hanya admin atau darren yang dapat mengakses menu Authentication',
      );
    }
    return this.auth.listUsers();
  }

  @Patch('users/:id')
  @UseGuards(JwtAuthGuard)
  updateUser(
    @Param('id') id: string,
    @Body() dto: UpdateAuthUserDto,
    @Req() request: AuthRequest,
  ) {
    if (!canManageMaintenance(request.user?.username)) {
      throw new ForbiddenException(
        'Hanya admin atau darren yang dapat mengubah akun Authentication',
      );
    }
    return this.auth.updateUser(id, dto);
  }

  @Delete('users/:id')
  @UseGuards(JwtAuthGuard)
  deleteUser(@Param('id') id: string, @Req() request: AuthRequest) {
    if (!canManageMaintenance(request.user?.username)) {
      throw new ForbiddenException(
        'Hanya admin atau darren yang dapat menghapus akun Authentication',
      );
    }
    return this.auth.deleteUser(id, request.user?.username);
  }
}
