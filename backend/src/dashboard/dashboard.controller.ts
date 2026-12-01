import { Controller, Get, Post, Query, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { DashboardService, parseYearMonth } from './dashboard.service';

@Controller('dashboard')
export class DashboardController {
  constructor(private readonly dashboard: DashboardService) {}

  @Get()
  summary(@Query('year') year?: string, @Query('month') month?: string) {
    const parsed = parseYearMonth(year, month);
    return this.dashboard.summary(parsed.year, parsed.month);
  }

  @Post('sync')
  @UseGuards(JwtAuthGuard)
  sync(@Query('year') year?: string, @Query('month') month?: string) {
    const parsed = parseYearMonth(year, month);
    return this.dashboard.syncFromSpreadsheet(parsed.year, parsed.month);
  }
}
