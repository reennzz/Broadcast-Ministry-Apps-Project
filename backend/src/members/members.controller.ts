import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import type { AuthRequest } from '../auth/jwt-auth.guard';
import { AUTH_ROLES } from '../common/auth-roles';
import { CreateMemberDto, UpdateMemberDto } from './dto/member.dto';
import { MembersService } from './members.service';

function assertAdminCanManageMembers(role?: string) {
  if (role !== AUTH_ROLES.ADMIN) {
    throw new ForbiddenException('Hanya admin yang dapat mengubah data anggota');
  }
}

@Controller('members')
export class MembersController {
  constructor(private readonly members: MembersService) {}

  @Get()
  list(@Query('year') year?: string) {
    return this.members.list(this.parseYear(year));
  }

  @Post()
  @UseGuards(JwtAuthGuard)
  create(@Req() request: AuthRequest, @Body() dto: CreateMemberDto) {
    assertAdminCanManageMembers(request.user?.role);
    return this.members.create(dto);
  }

  @Patch(':id')
  @UseGuards(JwtAuthGuard)
  update(
    @Req() request: AuthRequest,
    @Param('id') id: string,
    @Body() dto: UpdateMemberDto,
  ) {
    assertAdminCanManageMembers(request.user?.role);
    return this.members.update(id, dto);
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard)
  remove(@Req() request: AuthRequest, @Param('id') id: string) {
    assertAdminCanManageMembers(request.user?.role);
    return this.members.remove(id);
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
