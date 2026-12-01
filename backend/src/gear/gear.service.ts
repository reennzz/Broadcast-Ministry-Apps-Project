import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { GearDto } from './dto/gear.dto';
import { publicImagePath, removeStoredImage } from './gear-upload';

type Uploaded = { filename: string; mimetype: string };

@Injectable()
export class GearService {
  constructor(private readonly prisma: PrismaService) {}

  list() {
    return this.prisma.gear.findMany({ orderBy: { name: 'asc' } });
  }

  async create(dto: GearDto, file?: Uploaded) {
    return this.prisma.gear.create({
      data: {
        name: dto.name.trim(),
        description: dto.description?.trim() ?? '',
        serialNumber: dto.serialNumber?.trim() ?? '',
        imagePath: file ? publicImagePath(file.filename) : null,
      },
    });
  }

  async update(id: string, dto: GearDto, file?: Uploaded) {
    const current = await this.ensure(id);
    if (file && current.imagePath) removeStoredImage(current.imagePath);
    return this.prisma.gear.update({
      where: { id },
      data: {
        name: dto.name.trim(),
        description: dto.description?.trim() ?? '',
        serialNumber: dto.serialNumber?.trim() ?? '',
        imagePath: file ? publicImagePath(file.filename) : current.imagePath,
      },
    });
  }

  async remove(id: string) {
    const current = await this.ensure(id);
    removeStoredImage(current.imagePath);
    await this.prisma.gear.delete({ where: { id } });
    return { ok: true };
  }

  private async ensure(id: string) {
    const gear = await this.prisma.gear.findUnique({ where: { id } });
    if (!gear) throw new NotFoundException('Gear tidak ditemukan');
    return gear;
  }
}
