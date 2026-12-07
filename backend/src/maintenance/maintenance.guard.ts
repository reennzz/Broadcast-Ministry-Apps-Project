import {
  CanActivate,
  ExecutionContext,
  Injectable,
  ServiceUnavailableException,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import {
  type AuthRequest,
  extractToken,
  resolveAuthUser,
} from '../auth/jwt-auth.guard';
import { canManageMaintenance } from '../common/auth-roles';
import { PrismaService } from '../prisma/prisma.service';
import { MaintenanceService } from './maintenance.service';

export const SKIP_MAINTENANCE_KEY = 'skipMaintenance';
export const SkipMaintenance = () => SetMetadata(SKIP_MAINTENANCE_KEY, true);

@Injectable()
export class MaintenanceGuard implements CanActivate {
  constructor(
    private readonly maintenance: MaintenanceService,
    private readonly reflector: Reflector,
    private readonly jwt: JwtService,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    if (!this.maintenance.isEnabled()) {
      return true;
    }

    const skip = this.reflector.getAllAndOverride<boolean>(
      SKIP_MAINTENANCE_KEY,
      [context.getHandler(), context.getClass()],
    );
    if (skip) {
      return true;
    }

    const request = context.switchToHttp().getRequest<AuthRequest>();
    const token = extractToken(request);
    if (token) {
      try {
        const user = await resolveAuthUser(this.jwt, this.prisma, token);
        if (user && canManageMaintenance(user.username)) {
          request.user = user;
          return true;
        }
      } catch {
        // Invalid/expired token is treated as non-privileged during maintenance.
      }
    }

    throw new ServiceUnavailableException({
      statusCode: 503,
      message: 'Under Maintenance',
      maintenance: true,
    });
  }
}
