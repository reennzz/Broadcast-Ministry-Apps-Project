import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

const MAINTENANCE_KEY = 'maintenance_mode';

@Injectable()
export class MaintenanceService implements OnModuleInit {
  private readonly logger = new Logger(MaintenanceService.name);
  private enabled = false;

  constructor(private readonly prisma: PrismaService) {}

  async onModuleInit() {
    try {
      await this.prisma.$executeRawUnsafe(`
        CREATE TABLE IF NOT EXISTS "AppSetting" (
          "key" TEXT NOT NULL,
          "value" TEXT NOT NULL,
          "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          CONSTRAINT "AppSetting_pkey" PRIMARY KEY ("key")
        );
      `);
      const setting = await this.prisma.appSetting.findUnique({
        where: { key: MAINTENANCE_KEY },
      });
      this.enabled = setting?.value === 'true';
    } catch (error) {
      this.logger.warn(
        `Failed to load maintenance state from database, defaulting to false: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
      this.enabled = false;
    }
  }

  isEnabled(): boolean {
    return this.enabled;
  }

  async setEnabled(enabled: boolean): Promise<{ enabled: boolean }> {
    this.enabled = enabled;
    await this.prisma.appSetting.upsert({
      where: { key: MAINTENANCE_KEY },
      create: { key: MAINTENANCE_KEY, value: String(enabled) },
      update: { value: String(enabled) },
    });
    return { enabled: this.enabled };
  }
}
