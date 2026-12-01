import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  UploadedFile,
  UseFilters,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { MulterError } from 'multer';
import { ArgumentsHost, Catch, ExceptionFilter } from '@nestjs/common';
import { Response } from 'express';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { GearDto } from './dto/gear.dto';
import { assertGearImage, gearImageOptions } from './gear-upload';
import { GearService } from './gear.service';

@Catch(MulterError)
class GearUploadFilter implements ExceptionFilter {
  catch(exception: MulterError, host: ArgumentsHost) {
    const response = host.switchToHttp().getResponse<Response>();
    const message =
      exception.code === 'LIMIT_FILE_SIZE'
        ? 'Ukuran gambar maksimal 5 MB'
        : 'Gagal mengunggah gambar';
    response.status(400).json({ statusCode: 400, message });
  }
}

type Uploaded = { filename: string; mimetype: string };

@Controller('gear')
@UseFilters(GearUploadFilter)
export class GearController {
  constructor(private readonly gear: GearService) {}

  @Get()
  list() {
    return this.gear.list();
  }

  @Post()
  @UseGuards(JwtAuthGuard)
  @UseInterceptors(FileInterceptor('image', gearImageOptions))
  create(@Body() dto: GearDto, @UploadedFile() file?: Uploaded) {
    assertGearImage(file);
    return this.gear.create(dto, file);
  }

  @Patch(':id')
  @UseGuards(JwtAuthGuard)
  @UseInterceptors(FileInterceptor('image', gearImageOptions))
  update(
    @Param('id') id: string,
    @Body() dto: GearDto,
    @UploadedFile() file?: Uploaded,
  ) {
    if (!id) throw new BadRequestException('Gear tidak ditemukan');
    assertGearImage(file);
    return this.gear.update(id, dto, file);
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard)
  remove(@Param('id') id: string) {
    return this.gear.remove(id);
  }
}
