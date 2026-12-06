import { Controller, Get, Post, Query, Req, UseGuards } from '@nestjs/common';
import { JwtAuthGuard, OptionalJwtAuthGuard } from '../auth/jwt-auth.guard';
import type { AuthRequest } from '../auth/jwt-auth.guard';
import { DashboardService, parseYearMonth } from './dashboard.service';

@Controller('dashboard')
export class DashboardController {
  constructor(private readonly dashboard: DashboardService) {}

  @Get()
  @UseGuards(OptionalJwtAuthGuard)
  summary(
    @Req() request: AuthRequest,
    @Query('year') year?: string,
    @Query('month') month?: string,
  ) {
    const parsed = parseYearMonth(year, month);
    return this.dashboard.summary(parsed.year, parsed.month, request.user?.role);
  }

  @Post('sync')
  @UseGuards(JwtAuthGuard)
  sync(
    @Req() request: AuthRequest,
    @Query('year') year?: string,
    @Query('month') month?: string,
  ) {
    const parsed = parseYearMonth(year, month);
    return this.dashboard.syncFromSpreadsheet(
      parsed.year,
      parsed.month,
      request.user?.role,
    );
  }
}
