import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { MediaType, Prisma } from '@prisma/client';
import { randomUUID } from 'crypto';
import * as fs from 'fs/promises';
import * as path from 'path';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateNewsDto } from './dto/create-news.dto.js';
import { QueryNewsDto } from './dto/query-news.dto.js';
import { UpdateNewsDto } from './dto/update-news.dto.js';

const ALLOWED_IMAGE_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB

@Injectable()
export class NewsService {
  constructor(private readonly prisma: PrismaService) {}

  private readonly newsInclude = {
    user: { select: { id: true, firstName: true, lastName: true, role: true } },
    mediaAsset: true,
  };

  private async saveImageToDisk(file: Express.Multer.File) {
    if (!ALLOWED_IMAGE_MIMES.has(file.mimetype)) {
      throw new BadRequestException('Formato inválido. Solo se permiten imágenes JPG, PNG o WEBP.');
    }
    if (file.size > MAX_IMAGE_BYTES) {
      throw new BadRequestException('La imagen excede el tamaño máximo permitido de 5 MB.');
    }

    const ext = path.extname(file.originalname) || `.${file.mimetype.split('/')[1]}`;
    const storedName = `${randomUUID()}${ext}`;
    const dir = path.join(process.cwd(), 'uploads', 'news');

    await fs.mkdir(dir, { recursive: true });
    await fs.writeFile(path.join(dir, storedName), file.buffer);

    return {
      fileName: file.originalname,
      fileUrl: `/uploads/news/${storedName}`,
      mimeType: file.mimetype,
      mediaType: MediaType.IMAGE,
      sizeInBytes: file.size,
    };
  }

  private async deleteFileQuietly(fileUrl: string) {
    try {
      const relativePath = fileUrl.replace(/^\/+/, '');
      await fs.unlink(path.join(process.cwd(), relativePath));
    } catch {
      // Si el archivo ya no existe en disco, no bloqueamos la operación
    }
  }

  async create(userId: string, dto: CreateNewsDto, file: Express.Multer.File) {
    const assetData = await this.saveImageToDisk(file);

    try {
      return await this.prisma.$transaction(async (tx) => {
        const mediaAsset = await tx.mediaAsset.create({ data: assetData });

        return tx.institutionalNews.create({
          data: {
            title: dto.title,
            summary: dto.summary,
            isPublished: dto.isPublished ?? true,
            userId,
            mediaAssetId: mediaAsset.id,
          },
          include: this.newsInclude,
        });
      });
    } catch (error) {
      await this.deleteFileQuietly(assetData.fileUrl);
      throw error;
    }
  }

  async findAll(query: QueryNewsDto, includeUnpublished = false) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 10;
    const skip = (page - 1) * limit;

    const where: Prisma.InstitutionalNewsWhereInput = {
      ...(includeUnpublished ? {} : { isPublished: true }),
      ...(query.search
        ? {
            OR: [
              { title: { contains: query.search, mode: 'insensitive' } },
              { summary: { contains: query.search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const [data, total] = await this.prisma.$transaction([
      this.prisma.institutionalNews.findMany({
        where,
        include: this.newsInclude,
        orderBy: { publishedAt: 'desc' },
        skip,
        take: limit,
      }),
      this.prisma.institutionalNews.count({ where }),
    ]);

    return {
      data,
      meta: { total, page, limit, totalPages: Math.ceil(total / limit) },
    };
  }

  async findOne(id: number, includeUnpublished = false) {
    const news = await this.prisma.institutionalNews.findFirst({
      where: {
        id,
        ...(includeUnpublished ? {} : { isPublished: true }),
      },
      include: this.newsInclude,
    });

    if (!news) {
      throw new NotFoundException(`Noticia #${id} no encontrada.`);
    }

    return news;
  }

  async update(id: number, dto: UpdateNewsDto, file?: Express.Multer.File) {
    const existing = await this.findOne(id, true);

    if (!file) {
      return this.prisma.institutionalNews.update({
        where: { id },
        data: dto,
        include: this.newsInclude,
      });
    }

    const newAssetData = await this.saveImageToDisk(file);
    const oldFileUrl = existing.mediaAsset.fileUrl;
    const oldAssetId = existing.mediaAssetId;

    try {
      const updated = await this.prisma.$transaction(async (tx) => {
        const newAsset = await tx.mediaAsset.create({ data: newAssetData });

        const news = await tx.institutionalNews.update({
          where: { id },
          data: { ...dto, mediaAssetId: newAsset.id },
          include: this.newsInclude,
        });

        await tx.mediaAsset.delete({ where: { id: oldAssetId } });
        return news;
      });

      await this.deleteFileQuietly(oldFileUrl);
      return updated;
    } catch (error) {
      await this.deleteFileQuietly(newAssetData.fileUrl);
      throw error;
    }
  }

  async remove(id: number) {
    const existing = await this.findOne(id, true);

    await this.prisma.$transaction(async (tx) => {
      // Primero eliminamos la noticia (por onDelete: Restrict en mediaAsset)
      await tx.institutionalNews.delete({ where: { id } });
      await tx.mediaAsset.delete({ where: { id: existing.mediaAssetId } });
    });

    await this.deleteFileQuietly(existing.mediaAsset.fileUrl);
    return { message: `Noticia #${id} eliminada exitosamente.` };
  }
}