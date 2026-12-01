import 'multer';
import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { EnrollmentStatus, Role } from '@prisma/client';
import { MediaService } from '../media/media.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreatePostDto } from './dto/create-post.dto.js';
import { QueryPostsDto } from './dto/query-posts.dto.js';
import { UpdatePostDto } from './dto/update-post.dto.js';

@Injectable()
export class ClassroomService {
    constructor(private readonly prisma: PrismaService, private readonly mediaService: MediaService) {}

    private readonly postInclude = {
        user: {
        select: { id: true, firstName: true, lastName: true, role: true },
        },
        postAttachments: {
        include: { mediaAsset: true },
        },
    };

    /**
     * Valida que el usuario pertenezca al aula (reutilizable en Fases 10 y 11).
     */
    async assertSectionAccess(sectionId: number, userId: string, role: Role, requireTeacher = false) {
        const section = await this.prisma.section.findUnique({
            where: { id: sectionId },
            include: {
                subject: true,
                academicTerm: true,
                user: { select: { id: true, firstName: true, lastName: true, email: true } },
                scheduleBlocks: true,
            },
        });

        if (!section) throw new NotFoundException(`Sección #${sectionId} no encontrada.`);

        if (role === Role.ADMIN) return section;

        if (role === Role.TEACHER) {
            if (section.userId !== userId) throw new ForbiddenException('No eres el docente asignado a esta sección.');
            return section;
        }

        if (requireTeacher) throw new ForbiddenException('Solo el docente de la sección puede realizar esta acción.');

        const enrollment = await this.prisma.enrollment.findUnique({where: { userId_sectionId: { userId, sectionId } }});

        if (!enrollment || enrollment.status !== EnrollmentStatus.ENROLLED) throw new ForbiddenException('No estás inscrito activamente en esta sección.');

        return section;
    }

    // 1. LISTAR MIS AULAS (Período activo)
    async getMySections(userId: string, role: Role) {
        const activeTerm = await this.prisma.academicTerm.findFirst({where: { isActive: true }});

        if (!activeTerm) return [];

        if (role === Role.STUDENT) {
            const enrollments = await this.prisma.enrollment.findMany({
                where: {
                    userId,
                    status: EnrollmentStatus.ENROLLED,
                    section: { academicTermId: activeTerm.id },
                },
                include: {
                    section: {
                        include: {
                            subject: true,
                            user: { select: { id: true, firstName: true, lastName: true } },
                            _count: { select: { classroomPosts: true, assignments: true } },
                        },
                    },
                },
                orderBy: { section: { subject: { name: 'asc' } } },
            });

            return enrollments.map((e) => e.section);
        }

        return this.prisma.section.findMany({
            where: {
                academicTermId: activeTerm.id,
                ...(role === Role.TEACHER ? { userId } : {}),
            },
            include: {
                subject: true,
                user: { select: { id: true, firstName: true, lastName: true } },
                _count: {
                    select: {
                        enrollments: { where: { status: EnrollmentStatus.ENROLLED } },
                        classroomPosts: true,
                        assignments: true,
                    },
                },
            },
            orderBy: { subject: { name: 'asc' } },
        });
    }

    // 2. DETALLE DEL AULA
    async getSectionDetail(sectionId: number, userId: string, role: Role) {
        const section = await this.assertSectionAccess(sectionId, userId, role);

        const studentsCount = await this.prisma.enrollment.count({where: { sectionId, status: EnrollmentStatus.ENROLLED }});

        return { ...section, studentsCount };
    }

    // 3. LISTAR PUBLICACIONES DEL TABLÓN
    async getPosts(sectionId: number, userId: string, role: Role, query: QueryPostsDto) {
        await this.assertSectionAccess(sectionId, userId, role);

        const page = query.page ?? 1;
        const limit = query.limit ?? 10;
        const skip = (page - 1) * limit;

        const [data, total] = await this.prisma.$transaction([
            this.prisma.classroomPost.findMany({
                where: { sectionId },
                include: this.postInclude,
                orderBy: { createdAt: 'desc' },
                skip,
                take: limit,
            }),
            this.prisma.classroomPost.count({ where: { sectionId } }),
        ]);

        return {
            data,
            meta: { total, page, limit, totalPages: Math.ceil(total / limit) },
        };
    }

    // 4. CREAR PUBLICACIÓN CON ADJUNTOS MULTIMEDIA
    async createPost(sectionId: number, userId: string, role: Role, dto: CreatePostDto, files: Express.Multer.File[] = []) {
        await this.assertSectionAccess(sectionId, userId, role, true);

        const preparedFiles = files.length > 0 ? await this.mediaService.saveManyToDisk(files, { folder: 'posts' }): [];

        try {
            return await this.prisma.$transaction(async (tx) => {
                const post = await tx.classroomPost.create({
                    data: {
                        sectionId,
                        userId,
                        title: dto.title,
                        content: dto.content,
                    }
                });

                for (const fileData of preparedFiles) {
                    const asset = await tx.mediaAsset.create({ data: fileData });
                    await tx.postAttachment.create({data: { classroomPostId: post.id, mediaAssetId: asset.id }});
                }

                return tx.classroomPost.findUniqueOrThrow({
                    where: { id: post.id },
                    include: this.postInclude,
                });
            });
        } catch (error) {
            await this.mediaService.deleteFilesQuietly(preparedFiles.map((f) => f.fileUrl));
            throw error;
        }
    }

    // 5. EDITAR PUBLICACIÓN (Título y contenido)
    async updatePost(sectionId: number, postId: number, userId: string, role: Role, dto: UpdatePostDto,) {
        await this.assertSectionAccess(sectionId, userId, role, true);

        const existing = await this.prisma.classroomPost.findFirst({where: { id: postId, sectionId }});
        if (!existing) throw new NotFoundException(`Publicación #${postId} no encontrada en esta sección.`)

        return this.prisma.classroomPost.update({
            where: { id: postId },
            data: dto,
            include: this.postInclude,
        });
    }

    // 6. ELIMINAR PUBLICACIÓN Y SUS ADJUNTOS
    async deletePost(sectionId: number, postId: number, userId: string, role: Role) {
        await this.assertSectionAccess(sectionId, userId, role, true);

        const existing = await this.prisma.classroomPost.findFirst({
            where: { id: postId, sectionId },
            include: { postAttachments: { include: { mediaAsset: true } } },
        });

        if (!existing) throw new NotFoundException(`Publicación #${postId} no encontrada en esta sección.`);
        
        const assetIds = existing.postAttachments.map((a) => a.mediaAssetId);
        const fileUrls = existing.postAttachments.map((a) => a.mediaAsset.fileUrl);

        await this.prisma.$transaction(async (tx) => {
            await tx.classroomPost.delete({ where: { id: postId } });
            if (assetIds.length > 0) {
                await tx.mediaAsset.deleteMany({ where: { id: { in: assetIds } } });
            }
        });

        await this.mediaService.deleteFilesQuietly(fileUrls);
        
        return { message: `Publicación #${postId} eliminada exitosamente.` };
    }
}