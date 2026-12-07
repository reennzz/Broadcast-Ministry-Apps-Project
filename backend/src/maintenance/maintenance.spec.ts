import {
  ExecutionContext,
  ForbiddenException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { canManageMaintenance } from '../common/auth-roles';

jest.mock('@nestjs/jwt', () => ({
  JwtService: class {},
}));

import { MaintenanceController } from './maintenance.controller';
import { MaintenanceGuard } from './maintenance.guard';
import { MaintenanceService } from './maintenance.service';

describe('Maintenance mode', () => {
  describe('canManageMaintenance', () => {
    it('allows admin and darren (case-insensitive, trimmed)', () => {
      expect(canManageMaintenance('admin')).toBe(true);
      expect(canManageMaintenance('ADMIN')).toBe(true);
      expect(canManageMaintenance('darren')).toBe(true);
      expect(canManageMaintenance(' Darren ')).toBe(true);
    });

    it('rejects other usernames and empty values', () => {
      expect(canManageMaintenance('pic_barat')).toBe(false);
      expect(canManageMaintenance('user')).toBe(false);
      expect(canManageMaintenance('')).toBe(false);
      expect(canManageMaintenance(null)).toBe(false);
      expect(canManageMaintenance(undefined)).toBe(false);
    });
  });

  describe('MaintenanceController', () => {
    it('allows admin and darren to toggle maintenance', async () => {
      const upsert = jest.fn().mockResolvedValue({ key: 'maintenance_mode', value: 'true' });
      const prisma = { appSetting: { upsert } } as unknown as ConstructorParameters<
        typeof MaintenanceService
      >[0];
      const service = new MaintenanceService(prisma);
      const controller = new MaintenanceController(service);

      await expect(
        controller.setStatus({ enabled: true }, { user: { username: 'darren', role: 'ADMIN' } } as never),
      ).resolves.toEqual({ enabled: true });
      expect(controller.status()).toEqual({ enabled: true });
      expect(upsert).toHaveBeenCalledTimes(1);
    });

    it('forbids other usernames from toggling maintenance', async () => {
      const prisma = { appSetting: { upsert: jest.fn() } } as unknown as ConstructorParameters<
        typeof MaintenanceService
      >[0];
      const service = new MaintenanceService(prisma);
      const controller = new MaintenanceController(service);

      await expect(
        controller.setStatus({ enabled: true }, { user: { username: 'pic_barat', role: 'PIC Barat' } } as never),
      ).rejects.toThrow(ForbiddenException);
    });
  });

  describe('MaintenanceGuard', () => {
    function makeContext(token?: string): ExecutionContext {
      const req = {
        headers: token ? { authorization: `Bearer ${token}` } : {},
        cookies: {},
      };
      return {
        getHandler: () => ({}),
        getClass: () => ({}),
        switchToHttp: () => ({
          getRequest: () => req,
        }),
      } as unknown as ExecutionContext;
    }

    it('blocks unauthenticated and non-privileged users with 503 Under Maintenance', async () => {
      const service = { isEnabled: () => true } as unknown as MaintenanceService;
      const reflector = {
        getAllAndOverride: () => false,
      } as unknown as Reflector;
      const jwt = {
        verify: jest.fn((token: string) => ({ username: token })),
      };
      const prisma = {
        auth: {
          findUnique: jest.fn().mockResolvedValue({
            username: 'pic_barat',
            role: 'PIC Barat',
            active: true,
          }),
        },
      };
      const guard = new MaintenanceGuard(
        service,
        reflector,
        jwt as never,
        prisma as never,
      );

      await expect(guard.canActivate(makeContext())).rejects.toThrow(
        ServiceUnavailableException,
      );

      await expect(guard.canActivate(makeContext('pic_barat'))).rejects.toThrow(
        ServiceUnavailableException,
      );
    });

    it('allows admin and darren through when maintenance is enabled', async () => {
      const service = { isEnabled: () => true } as unknown as MaintenanceService;
      const reflector = {
        getAllAndOverride: () => false,
      } as unknown as Reflector;
      const jwt = {
        verify: jest.fn((token: string) => ({ username: token })),
      };
      const prisma = {
        auth: {
          findUnique: jest.fn().mockResolvedValue({
            username: 'darren',
            role: 'ADMIN',
            active: true,
          }),
        },
      };
      const guard = new MaintenanceGuard(
        service,
        reflector,
        jwt as never,
        prisma as never,
      );

      await expect(guard.canActivate(makeContext('darren'))).resolves.toBe(
        true,
      );
    });
  });
});
