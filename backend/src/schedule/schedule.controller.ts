import {
  Body,
  Controller,
  Get,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import {
  CreateDateDto,
  SetLinkDto,
  SetLitDto,
  SetSlotDto,
  SyncCalendarDto,
} from './dto/schedule.dto';
import { ScheduleService } from './schedule.service';

@Controller('schedule')
export class ScheduleController {
  constructor(private readonly schedule: ScheduleService) {}

  @Get()
  list(@Query('from') from?: string, @Query('to') to?: string) {
    return this.schedule.list(from, to);
  }

  @Post('dates')
  @UseGuards(JwtAuthGuard)
  addDate(@Body() dto: CreateDateDto) {
    return this.schedule.addDate(dto.date);
  }

  @Post('sync-calendar')
  @UseGuards(JwtAuthGuard)
  syncCalendar(@Body() dto: SyncCalendarDto) {
    return this.schedule.syncFromCalendar(dto.from, dto.to);
  }

  @Put('slots')
  @UseGuards(JwtAuthGuard)
  setSlot(@Body() dto: SetSlotDto) {
    return this.schedule.setSlot(
      dto.date,
      dto.site,
      dto.role,
      dto.memberId,
      dto.position,
    );
  }

  @Put('links')
  @UseGuards(JwtAuthGuard)
  setLink(@Body() dto: SetLinkDto) {
    return this.schedule.setLink(dto.date, dto.site, dto.spotifyUrl);
  }

  @Put('lit')
  @UseGuards(JwtAuthGuard)
  setLit(@Body() dto: SetLitDto) {
    return this.schedule.setLit(dto.date, dto.site, dto.enabled);
  }
}
