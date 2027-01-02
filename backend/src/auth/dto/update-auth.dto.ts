import { IsIn, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { AUTH_ROLES } from '../../common/auth-roles';

const ALLOWED_ROLES = [
  AUTH_ROLES.ADMIN,
  AUTH_ROLES.PIC_BARAT,
  AUTH_ROLES.PIC_UTARA,
];

export class UpdateAuthUserDto {
  @IsString()
  @MinLength(1, { message: 'Username wajib diisi' })
  @MaxLength(100)
  username!: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  email?: string | null;

  @IsString()
  @IsIn(ALLOWED_ROLES, {
    message: 'Role harus salah satu dari: ADMIN, PIC Barat, PIC Utara',
  })
  role!: string;
}
