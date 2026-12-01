import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CreateMemberDto, UpdateMemberDto } from './dto/member.dto';
import { MembersService } from './members.service';

@Controller('members')
export class MembersController {
  constructor(private readonly members: MembersService) {}

  @Get()
  list(@Query('year') year?: string) {
    return this.members.list(this.parseYear(year));
  }

  @Post()
  @UseGuards(JwtAuthGuard)
  create(@Body() dto: CreateMemberDto) {
    return this.members.create(dto);
  }

  @Patch(':id')
  @UseGuards(JwtAuthGuard)
  update(@Param('id') id: string, @Body() dto: UpdateMemberDto) {
    return this.members.update(id, dto);
  }

  private parseYear(year?: string) {
    if (!year) return new Date().getFullYear();
    const value = Number(year);
    if (!Number.isInteger(value) || value < 2000 || value > 2100) {
      throw new BadRequestException('Tahun tidak valid');
    }
    return value;
  }
}
