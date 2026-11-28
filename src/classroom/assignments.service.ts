import 'multer';
import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Role } from '@prisma/client';
import { MediaService } from '../media/media.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { ClassroomService } from './classroom.service.js';
import { CreateAssignmentDto } from './dto/create-assignment.dto.js';
import { CreateSubmissionDto } from './dto/create-submission.dto.js';
import { UpdateAssignmentDto } from './dto/update-assignment.dto.js';

@Injectable()
export class AssignmentsService {
    constructor(private readonly prisma: PrismaService, private readonly classroomService: ClassroomService, private readonly mediaService: MediaService) {}

    private readonly submissionInclude = {
        user: {
            select: { id: true, firstName: true, lastName: true, nationalId: true },
        },
        submissionAttachments: {
            include: { mediaAsset: true },
        },
        teacherFeedback: {
            include: {
                voiceNoteMediaAsset: true,
                annotatedImageMediaAsset: true,
            },
        },
    };

    private async assertWeightLimit(sectionId: number, newWeight: number, excludeAssignmentId?: number) {
        const agg = await this.prisma.assignment.aggregate({
            where: {
                sectionId,
                ...(excludeAssignmentId ? { id: { not: excludeAssignmentId } } : {}),
            },
            _sum: { weightPct: true },
        });

        const currentTotal = agg._sum.weightPct ?? 0;
        if (currentTotal + newWeight > 100) {
            const available = Number((100 - currentTotal).toFixed(2));
            throw new BadRequestException(`La ponderación total excede el 100%. Porcentaje disponible en esta sección: ${available}%.`);
        }
    }

    // ==========================================
    // EVALUACIONES (ASSIGNMENTS)
    // ==========================================

    async createAssignment(sectionId: number, userId: string, role: Role, dto: CreateAssignmentDto) {
        await this.classroomService.assertSectionAccess(sectionId, userId, role, true);
        await this.assertWeightLimit(sectionId, dto.weightPct);

        return this.prisma.assignment.create({
            data: {
                sectionId,
                title: dto.title,
                description: dto.description,
                dueDate: dto.dueDate,
                maxScore: dto.maxScore ?? 20,
                weightPct: dto.weightPct,
            },
        });
    }

    async getAssignments(sectionId: number, userId: string, role: Role) {
        await this.classroomService.assertSectionAccess(sectionId, userId, role);

        const assignments = await this.prisma.assignment.findMany({
            where: { sectionId },
            include: {
                _count: { select: { submissions: true } },
                ...(role === Role.STUDENT
                ? {
                    submissions: {
                        where: { userId },
                        include: this.submissionInclude,
                    },
                    }
                : {}),
            },
            orderBy: { dueDate: 'asc' },
        });

        const totalWeightPct = assignments.reduce((acc, a) => acc + a.weightPct, 0);

        return {
            totalWeightPct,
            remainingWeightPct: Number((100 - totalWeightPct).toFixed(2)),
            data: assignments.map((a) => {
                if (role === Role.STUDENT) {
                    const { submissions, ...rest } = a as typeof a & { submissions?: any[] };
                    return { ...rest, mySubmission: submissions?.[0] ?? null };
                }
                return a;
            }),
        };
    }

    async getAssignmentDetail(sectionId: number,assignmentId: number,userId: string,role: Role) {
        await this.classroomService.assertSectionAccess(sectionId, userId, role);

        const assignment = await this.prisma.assignment.findFirst({
            where: { id: assignmentId, sectionId },
            include: {
                _count: { select: { submissions: true } },
                ...(role === Role.STUDENT
                ? {
                    submissions: {
                        where: { userId },
                        include: this.submissionInclude,
                    },
                    }
                : {}),
            },
        });

        if (!assignment) throw new NotFoundException(`Evaluación #${assignmentId} no encontrada en esta sección.`);

        if (role === Role.STUDENT) {
            const { submissions, ...rest } = assignment as typeof assignment & { submissions?: any[] };
            return { ...rest, mySubmission: submissions?.[0] ?? null };
        }

        return assignment;
    }

    async updateAssignment(sectionId: number, assignmentId: number, userId: string, role: Role, dto: UpdateAssignmentDto) {
        await this.classroomService.assertSectionAccess(sectionId, userId, role, true);

        const existing = await this.prisma.assignment.findFirst({where: { id: assignmentId, sectionId }});
        if (!existing) throw new NotFoundException(`Evaluación #${assignmentId} no encontrada en esta sección.`);

        if (dto.weightPct !== undefined) {
            await this.assertWeightLimit(sectionId, dto.weightPct, assignmentId);
        }

        return this.prisma.assignment.update({
            where: { id: assignmentId },
            data: {
                ...(dto.title !== undefined ? { title: dto.title } : {}),
                ...(dto.description !== undefined ? { description: dto.description } : {}),
                ...(dto.dueDate !== undefined ? { dueDate: new Date(dto.dueDate) } : {}),
                ...(dto.maxScore !== undefined ? { maxScore: dto.maxScore } : {}),
                ...(dto.weightPct !== undefined ? { weightPct: dto.weightPct } : {}),
            },
        });
    }

    async deleteAssignment(sectionId: number, assignmentId: number, userId: string, role: Role) {
        await this.classroomService.assertSectionAccess(sectionId, userId, role, true);

        const existing = await this.prisma.assignment.findFirst({
            where: { id: assignmentId, sectionId },
            include: {
                submissions: {
                    include: {
                        submissionAttachments: { include: { mediaAsset: true } },
                        teacherFeedback: {
                            include: {
                                voiceNoteMediaAsset: true,
                                annotatedImageMediaAsset: true,
                            },
                        },
                    },
                },
        },
        });

        if (!existing) throw new NotFoundException(`Evaluación #${assignmentId} no encontrada en esta sección.`);

        const assetIds: number[] = [];
        const fileUrls: string[] = [];

        for (const sub of existing.submissions) {
            for (const att of sub.submissionAttachments) {
                assetIds.push(att.mediaAssetId);
                fileUrls.push(att.mediaAsset.fileUrl);
            }
            if (sub.teacherFeedback?.voiceNoteMediaAsset) {
                assetIds.push(sub.teacherFeedback.voiceNoteMediaAsset.id);
                fileUrls.push(sub.teacherFeedback.voiceNoteMediaAsset.fileUrl);
            }
            if (sub.teacherFeedback?.annotatedImageMediaAsset) {
                assetIds.push(sub.teacherFeedback.annotatedImageMediaAsset.id);
                fileUrls.push(sub.teacherFeedback.annotatedImageMediaAsset.fileUrl);
            }
        }

        await this.prisma.$transaction(async (tx) => {
            await tx.assignment.delete({ where: { id: assignmentId } });
            if (assetIds.length > 0) {
                await tx.mediaAsset.deleteMany({ where: { id: { in: assetIds } } });
            }
        });

        await this.mediaService.deleteFilesQuietly(fileUrls);
        return { message: `Evaluación #${assignmentId} eliminada exitosamente.` };
    }

    // ==========================================
    // ENTREGAS (SUBMISSIONS)
    // ==========================================

    async submitAssignment(sectionId: number, assignmentId: number, userId: string, role: Role, dto: CreateSubmissionDto, files: Express.Multer.File[] = []) {
        await this.classroomService.assertSectionAccess(sectionId, userId, role, false);

        if (!dto.comment?.trim() && files.length === 0)throw new BadRequestException('Debes incluir al menos un comentario o un archivo adjunto.');

        const assignment = await this.prisma.assignment.findFirst({where: { id: assignmentId, sectionId }});
        if (!assignment) throw new NotFoundException(`Evaluación #${assignmentId} no encontrada en esta sección.`);

        if (new Date() > assignment.dueDate) throw new BadRequestException('La fecha límite de entrega ya venció.');

        const existing = await this.prisma.submission.findUnique({where: { assignmentId_userId: { assignmentId, userId } }});
        if (existing) throw new ConflictException('Ya realizaste una entrega para esta evaluación. Elimínala antes de la fecha límite si deseas reenviar.');

        const preparedFiles = files.length > 0 ? await this.mediaService.saveManyToDisk(files, { folder: 'submissions' }) : [];

        try {
            return await this.prisma.$transaction(async (tx) => {
                const submission = await tx.submission.create({data: {assignmentId, userId, comment: dto.comment?.trim() || null}});

                for (const fileData of preparedFiles) {
                    const asset = await tx.mediaAsset.create({ data: fileData });
                    await tx.submissionAttachment.create({data: { submissionId: submission.id, mediaAssetId: asset.id },});
                }

                return tx.submission.findUniqueOrThrow({where: { id: submission.id }, include: this.submissionInclude});
            });
        } catch (error) {
            await this.mediaService.deleteFilesQuietly(preparedFiles.map((f) => f.fileUrl));
            throw error;
        }
    }

    async getSubmissionsForTeacher(sectionId: number, assignmentId: number, userId: string, role: Role) {
        await this.classroomService.assertSectionAccess(sectionId, userId, role, true);

        const assignment = await this.prisma.assignment.findFirst({where: { id: assignmentId, sectionId }});
        if (!assignment) throw new NotFoundException(`Evaluación #${assignmentId} no encontrada en esta sección.`);

        return this.prisma.submission.findMany({
            where: { assignmentId },
            include: this.submissionInclude,
            orderBy: { submittedAt: 'asc' },
        });
    }

    async getMySubmission(sectionId: number, assignmentId: number, userId: string, role: Role) {
        await this.classroomService.assertSectionAccess(sectionId, userId, role, false);

        const submission = await this.prisma.submission.findUnique({
            where: { assignmentId_userId: { assignmentId, userId } },
            include: this.submissionInclude,
        });

        if (!submission) throw new NotFoundException('Aún no has realizado una entrega para esta evaluación.')

        return submission;
    }

    async deleteMySubmission(sectionId: number, assignmentId: number, userId: string, role: Role) {
        await this.classroomService.assertSectionAccess(sectionId, userId, role, false);

        const submission = await this.prisma.submission.findUnique({
            where: { assignmentId_userId: { assignmentId, userId } },
            include: {
                assignment: true,
                teacherFeedback: true,
                submissionAttachments: { include: { mediaAsset: true } },
            },
        });

        if (!submission || submission.assignment.sectionId !== sectionId) throw new NotFoundException('No tienes una entrega registrada para esta evaluación.');

        if (submission.teacherFeedback) throw new BadRequestException('No puedes eliminar una entrega que ya fue calificada.');

        if (new Date() > submission.assignment.dueDate) throw new BadRequestException('No puedes retirar tu entrega después de la fecha límite.');

        const assetIds = submission.submissionAttachments.map((a) => a.mediaAssetId);
        const fileUrls = submission.submissionAttachments.map((a) => a.mediaAsset.fileUrl);

        await this.prisma.$transaction(async (tx) => {
            await tx.submission.delete({ where: { id: submission.id } });
            if (assetIds.length > 0) {
                await tx.mediaAsset.deleteMany({ where: { id: { in: assetIds } } });
            }
        });

        await this.mediaService.deleteFilesQuietly(fileUrls);
        return { message: 'Entrega eliminada exitosamente.' };
    }
}