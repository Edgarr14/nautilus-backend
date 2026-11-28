import 'multer';
import { BadRequestException, Injectable } from '@nestjs/common';
import { MediaType, Prisma } from '@prisma/client';
import { randomUUID } from 'crypto';
import * as fs from 'fs/promises';
import * as path from 'path';
import { PrismaService } from '../prisma/prisma.service.js';

export type MediaFolder = 'posts' | 'submissions' | 'feedback' | 'news' | 'avatars';

export interface SaveMediaOptions {
    folder: MediaFolder;
    allowedTypes?: MediaType[];
    durationSec?: number;
}

export interface PreparedMediaData {
    fileName: string;
    fileUrl: string;
    mimeType: string;
    mediaType: MediaType;
    sizeInBytes: number;
    durationSec?: number;
}

const MIME_TO_MEDIA_TYPE: Record<string, MediaType> = {
    // Imágenes
    'image/jpeg': MediaType.IMAGE,
    'image/png': MediaType.IMAGE,
    'image/webp': MediaType.IMAGE,
    'image/svg+xml': MediaType.IMAGE,
    // Documentos
    'application/pdf': MediaType.DOCUMENT,
    // Audio (Notas de voz)
    'audio/webm': MediaType.AUDIO,
    'audio/mpeg': MediaType.AUDIO,
    'audio/mp3': MediaType.AUDIO,
    'audio/wav': MediaType.AUDIO,
    'audio/ogg': MediaType.AUDIO,
    'audio/mp4': MediaType.AUDIO,
    // Video
    'video/mp4': MediaType.VIDEO,
    'video/webm': MediaType.VIDEO,
};

const MAX_SIZE_BY_TYPE: Record<MediaType, number> = {
    [MediaType.IMAGE]: 5 * 1024 * 1024,     // 5 MB
    [MediaType.DOCUMENT]: 15 * 1024 * 1024, // 15 MB
    [MediaType.AUDIO]: 15 * 1024 * 1024,    // 15 MB
    [MediaType.VIDEO]: 50 * 1024 * 1024,    // 50 MB
};

const FALLBACK_EXT: Record<string, string> = {
    'image/jpeg': '.jpg',
    'image/png': '.png',
    'image/webp': '.webp',
    'image/svg+xml': '.svg',
    'application/pdf': '.pdf',
    'audio/webm': '.webm',
    'audio/mpeg': '.mp3',
    'audio/mp3': '.mp3',
    'audio/wav': '.wav',
    'audio/ogg': '.ogg',
    'audio/mp4': '.m4a',
    'video/mp4': '.mp4',
    'video/webm': '.webm',
};

@Injectable()
export class MediaService {
    constructor(private readonly prisma: PrismaService) {}

    private normalizeMime(rawMime: string): string {
        return rawMime.split(';')[0].trim().toLowerCase();
    }

    /**
     * Valida el archivo, lo escribe en uploads/<folder>/ y devuelve la metadata lista para Prisma.
     */
    async saveFileToDisk(file: Express.Multer.File, options: SaveMediaOptions): Promise<PreparedMediaData> {
        const mimeType = this.normalizeMime(file.mimetype);
        const mediaType = MIME_TO_MEDIA_TYPE[mimeType];

        if (!mediaType) throw new BadRequestException(`Tipo de archivo no soportado (${mimeType}). Formatos permitidos: imágenes, PDF, audio y video.`);

        if (options.allowedTypes && !options.allowedTypes.includes(mediaType)) throw new BadRequestException(`Este campo solo permite archivos de tipo: ${options.allowedTypes.join(', ')}.`);
        

        const maxBytes = MAX_SIZE_BY_TYPE[mediaType];
        if (file.size > maxBytes) {
            const maxMb = Math.round(maxBytes / (1024 * 1024));
            throw new BadRequestException(`El archivo "${file.originalname}" excede el límite de ${maxMb} MB para ${mediaType}.`);
        }

        const ext = path.extname(file.originalname).toLowerCase() || FALLBACK_EXT[mimeType] || '';
        const storedName = `${randomUUID()}${ext}`;
        const targetDir = path.join(process.cwd(), 'uploads', options.folder);

        await fs.mkdir(targetDir, { recursive: true });
        await fs.writeFile(path.join(targetDir, storedName), file.buffer);

        return {
            fileName: file.originalname,
            fileUrl: `/uploads/${options.folder}/${storedName}`,
            mimeType,
            mediaType,
            sizeInBytes: file.size,
            ...(options.durationSec !== undefined ? { durationSec: options.durationSec } : {}),
        };
    }

    /**
     * Guarda un archivo en disco y crea su registro en MediaAsset (compatible con $transaction).
     */
    async createAsset(file: Express.Multer.File,options: SaveMediaOptions,tx?: Prisma.TransactionClient) {
        const data = await this.saveFileToDisk(file, options);
        const client = tx ?? this.prisma;

        try {
            return await client.mediaAsset.create({ data });
        } catch (error) {
            await this.deleteFileQuietly(data.fileUrl);
            throw error;
        }
    }

    /**
     * Guarda múltiples archivos en disco de forma segura. Si alguno falla, limpia los ya escritos.
     */
    async saveManyToDisk(files: Express.Multer.File[],options: SaveMediaOptions): Promise<PreparedMediaData[]> {
        const saved: PreparedMediaData[] = [];

        try {
            for (const file of files) {
                const item = await this.saveFileToDisk(file, options);
                saved.push(item);
            }
            return saved;
        } catch (error) {
            await this.deleteFilesQuietly(saved.map((s) => s.fileUrl));
            throw error;
        }
    }

    async deleteFileQuietly(fileUrl: string): Promise<void> {
        try {
            const relativePath = fileUrl.replace(/^\/+/, '');
            await fs.unlink(path.join(process.cwd(), relativePath));
        } catch {
        // Ignoramos si el archivo ya fue eliminado físicamente
        }
    }

    async deleteFilesQuietly(fileUrls: string[]): Promise<void> {
        await Promise.all(fileUrls.map((url) => this.deleteFileQuietly(url)));
    }
}