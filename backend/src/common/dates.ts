import { BadRequestException } from '@nestjs/common';

export function assertIsoDate(value: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) {
    throw new BadRequestException('Tanggal tidak valid');
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    throw new BadRequestException('Tanggal tidak valid');
  }
}

export function monthPrefix(year: number, month: number) {
  return `${year}-${String(month).padStart(2, '0')}`;
}

export function yearPrefix(year: number) {
  return `${year}-`;
}
