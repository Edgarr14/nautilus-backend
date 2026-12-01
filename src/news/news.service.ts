import 'multer';
import { Injectable, NotFoundException } from '@nestjs/common';
import { MediaType, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateNewsDto } from './dto/create-news.dto.js';
import { QueryNewsDto } from './dto/query-news.dto.js';
import { UpdateNewsDto } from './dto/update-news.dto.js';
import { MediaService } from '../media/media.service.js';

const ALLOWED_IMAGE_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB

@Injectable()
export class NewsService {
  constructor(private readonly prisma: PrismaService, private readonly mediaService: MediaService) {}

  private readonly newsInclude = {
    user: { select: { id: true, firstName: true, lastName: true, role: true } },
    mediaAsset: true,
  };

  async create(userId: string, dto: CreateNewsDto, file: Express.Multer.File) {
    const assetData = await this.mediaService.saveFileToDisk(file,{folder: 'news', allowedTypes: [MediaType.IMAGE]});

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
      await this.mediaService.deleteFileQuietly(assetData.fileUrl);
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

    const newAssetData = await this.mediaService.saveFileToDisk(file,{folder: 'news', allowedTypes: [MediaType.IMAGE]});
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

      await this.mediaService.deleteFileQuietly(oldFileUrl);
      return updated;
    } catch (error) {
      await this.mediaService.deleteFileQuietly(newAssetData.fileUrl);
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

    await this.mediaService.deleteFileQuietly(existing.mediaAsset.fileUrl);
    return { message: `Noticia #${id} eliminada exitosamente.` };
  }
}