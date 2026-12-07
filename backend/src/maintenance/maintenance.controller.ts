import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  HttpCode,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { IsBoolean } from 'class-validator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import type { AuthRequest } from '../auth/jwt-auth.guard';
import { canManageMaintenance } from '../common/auth-roles';
import { SkipMaintenance } from './maintenance.guard';
import { MaintenanceService } from './maintenance.service';

class SetMaintenanceDto {
  @IsBoolean()
  enabled!: boolean;
}

@Controller('maintenance')
export class MaintenanceController {
  constructor(private readonly maintenance: MaintenanceService) {}

  @Get()
  @SkipMaintenance()
  status() {
    return { enabled: this.maintenance.isEnabled() };
  }

  @Post()
  @HttpCode(200)
  @UseGuards(JwtAuthGuard)
  @SkipMaintenance()
  async setStatus(
    @Body() dto: SetMaintenanceDto,
    @Req() request: AuthRequest,
  ) {
    if (!canManageMaintenance(request.user?.username)) {
      throw new ForbiddenException(
        'Hanya admin atau darren yang dapat mengubah mode maintenance',
      );
    }
    return this.maintenance.setEnabled(dto.enabled);
  }
}
