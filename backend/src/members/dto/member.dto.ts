import {
  IsBoolean,
  IsIn,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';
import { Location } from '@prisma/client';

const LOCATIONS: Location[] = ['BARAT', 'UTARA', 'BOTH'];

export class CreateMemberDto {
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  fullName!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(80)
  nickname!: string;

  @IsIn(LOCATIONS)
  location!: Location;

  @IsBoolean()
  canCamper!: boolean;

  @IsBoolean()
  canSwitcher!: boolean;

  @IsBoolean()
  isPic!: boolean;

  @IsOptional()
  @IsBoolean()
  active?: boolean;
}

export class UpdateMemberDto {
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  fullName?: string;

  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(80)
  nickname?: string;

  @IsOptional()
  @IsIn(LOCATIONS)
  location?: Location;

  @IsOptional()
  @IsBoolean()
  canCamper?: boolean;

  @IsOptional()
  @IsBoolean()
  canSwitcher?: boolean;

  @IsOptional()
  @IsBoolean()
  isPic?: boolean;

  @IsOptional()
  @IsBoolean()
  active?: boolean;
}
