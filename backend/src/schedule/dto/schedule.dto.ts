import {
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
} from 'class-validator';
import { Role, Site } from '@prisma/client';

const SITES: Site[] = ['BARAT', 'UTARA'];
const ROLES: Role[] = [
  'PIC',
  'MOVING_CAM',
  'RIGHT_CAM',
  'WIDE_CAM',
  'CENTRE_CAM',
  'SWITCHER',
];

export class SetSlotDto {
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  date!: string;

  @IsIn(SITES)
  site!: Site;

  @IsIn(ROLES)
  role!: Role;

  @IsOptional()
  @IsInt()
  @IsIn([1, 2])
  position?: 1 | 2;

  @IsOptional()
  @IsString()
  memberId?: string | null;
}

export class SetLinkDto {
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  date!: string;

  @IsIn(SITES)
  site!: Site;

  @IsString()
  @MaxLength(500)
  spotifyUrl!: string;
}

export class CreateDateDto {
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  date!: string;
}

export class SetLitDto {
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  date!: string;

  @IsIn(SITES)
  site!: Site;

  @IsBoolean()
  enabled!: boolean;
}

export class SyncCalendarDto {
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  from?: string;

  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  to?: string;
}
