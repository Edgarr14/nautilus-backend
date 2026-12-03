import 'multer';
import { BadRequestException, ForbiddenException, Injectable, NotFoundException} from '@nestjs/common';
import { EnrollmentStatus, MediaType, RecordStatus, Role } from '@prisma/client';
import { MediaService, type PreparedMediaData } from '../media/media.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { ClassroomService } from './classroom.service.js';
import { GradeSubmissionDto } from './dto/grade-submission.dto.js';

export interface FeedbackFiles {
  voiceNote?: Express.Multer.File[];
  annotatedImage?: Express.Multer.File[];
}

@Injectable()
export class GradingService {
    constructor(
        private readonly prisma: PrismaService,
        private readonly classroomService: ClassroomService,
        private readonly mediaService: MediaService,
    ) {}

    private readonly feedbackInclude = {
        user: { select: { id: true, firstName: true, lastName: true } },
        voiceNoteMediaAsset: true,
        annotatedImageMediaAsset: true,
    };

    // ==========================================
    // 1. CALIFICAR / EDITAR FEEDBACK MULTIMEDIA
    // ==========================================
    async gradeSubmission(sectionId: number, assignmentId: number, submissionId: number, teacherId: string, role: Role, dto: GradeSubmissionDto, files: FeedbackFiles = {}) {
        await this.classroomService.assertSectionAccess(sectionId, teacherId, role, true);

        const submission = await this.prisma.submission.findFirst({
            where: {
                id: submissionId,
                assignmentId,
                assignment: { sectionId },
            },
            include: {
                assignment: true,
                teacherFeedback: {
                    include: {
                        voiceNoteMediaAsset: true,
                        annotatedImageMediaAsset: true,
                    },
                },
            },
        });

        if (!submission)throw new NotFoundException(`Entrega #${submissionId} no encontrada en la evaluación #${assignmentId}.`);
        
        if (dto.score > submission.assignment.maxScore) throw new BadRequestException(`La calificación (${dto.score}) no puede superar el puntaje máximo de la evaluación (${submission.assignment.maxScore}).`);

        const voiceFile = files.voiceNote?.[0];
        const imageFile = files.annotatedImage?.[0];

        let preparedVoice: PreparedMediaData | null = null;
        let preparedImage: PreparedMediaData | null = null;
        const newlyWrittenUrls: string[] = [];

        try {
            if (voiceFile) {
                preparedVoice = await this.mediaService.saveFileToDisk(voiceFile, {
                    folder: 'feedback',
                    allowedTypes: [MediaType.AUDIO],
                    durationSec: dto.voiceNoteDurationSec,
                });
                newlyWrittenUrls.push(preparedVoice.fileUrl);
            }

            if (imageFile) {
                preparedImage = await this.mediaService.saveFileToDisk(imageFile, {
                    folder: 'feedback',
                    allowedTypes: [MediaType.IMAGE],
                });
                newlyWrittenUrls.push(preparedImage.fileUrl);
            }
        } catch (error) {
            await this.mediaService.deleteFilesQuietly(newlyWrittenUrls);
            throw error;
        }

        const existing = submission.teacherFeedback;
        const oldAssetIdsToDelete: number[] = [];
        const oldFileUrlsToDelete: string[] = [];

        try {
            const result = await this.prisma.$transaction(async (tx) => {
                let nextVoiceId: number | null | undefined = undefined;
                let nextImageId: number | null | undefined = undefined;

                if (preparedVoice) {
                    const created = await tx.mediaAsset.create({ data: preparedVoice });
                    nextVoiceId = created.id;

                    if (existing?.voiceNoteMediaAsset) {
                        oldAssetIdsToDelete.push(existing.voiceNoteMediaAsset.id);
                        oldFileUrlsToDelete.push(existing.voiceNoteMediaAsset.fileUrl);
                    }
                } else if (dto.removeVoiceNote && existing?.voiceNoteMediaAsset) {
                    nextVoiceId = null;
                    oldAssetIdsToDelete.push(existing.voiceNoteMediaAsset.id);
                    oldFileUrlsToDelete.push(existing.voiceNoteMediaAsset.fileUrl);
                }

                if (preparedImage) {
                    const created = await tx.mediaAsset.create({ data: preparedImage });
                    nextImageId = created.id;
                    if (existing?.annotatedImageMediaAsset) {
                        oldAssetIdsToDelete.push(existing.annotatedImageMediaAsset.id);
                        oldFileUrlsToDelete.push(existing.annotatedImageMediaAsset.fileUrl);
                    }
                } else if (dto.removeAnnotatedImage && existing?.annotatedImageMediaAsset) {
                    nextImageId = null;
                    oldAssetIdsToDelete.push(existing.annotatedImageMediaAsset.id);
                    oldFileUrlsToDelete.push(existing.annotatedImageMediaAsset.fileUrl);
                }

                const feedback = existing ? await tx.teacherFeedback.update({
                    where: { id: existing.id },
                    data: {
                        userId: teacherId,
                        score: dto.score,
                        ...(dto.textComment !== undefined ? { textComment: dto.textComment.trim() || null } : {}),
                        ...(nextVoiceId !== undefined ? { voiceNoteMediaAssetId: nextVoiceId } : {}),
                        ...(nextImageId !== undefined ? { annotatedImageMediaAssetId: nextImageId } : {}),
                    },
                    include: this.feedbackInclude,
                }) : await tx.teacherFeedback.create({
                    data: {
                        submissionId,
                        userId: teacherId,
                        score: dto.score,
                        textComment: dto.textComment?.trim() || null,
                        voiceNoteMediaAssetId: nextVoiceId ?? null,
                        annotatedImageMediaAssetId: nextImageId ?? null,
                    },
                    include: this.feedbackInclude,
                });

                if (oldAssetIdsToDelete.length > 0) {
                    await tx.mediaAsset.deleteMany({where: { id: { in: oldAssetIdsToDelete } }});
                }

                return feedback;
            });

            if (oldFileUrlsToDelete.length > 0) {
                await this.mediaService.deleteFilesQuietly(oldFileUrlsToDelete);
            }

            return result;
        } catch (error) {
            await this.mediaService.deleteFilesQuietly(newlyWrittenUrls);
            throw error;
        }
    }

    // ==========================================
    // 2. LIBRETA DE CALIFICACIONES (GRADEBOOK)
    // ==========================================
    async getGradebook(sectionId: number, userId: string, role: Role) {
        const section = await this.prisma.section.findUnique({
            where: { id: sectionId },
            include: { subject: true, academicTerm: true },
        });

        if (!section) throw new NotFoundException(`Sección #${sectionId} no encontrada.`);

        if (role === Role.TEACHER && section.userId !== userId) throw new ForbiddenException('No eres el docente asignado a esta sección.');

        if (role === Role.STUDENT) {
            const enrollment = await this.prisma.enrollment.findUnique({where: { userId_sectionId: { userId, sectionId } }
            });

            if (!enrollment || (enrollment.status !== EnrollmentStatus.ENROLLED && enrollment.status !== EnrollmentStatus.COMPLETED)) throw new ForbiddenException('No tienes acceso a las calificaciones de esta sección.');
        }

        const assignments = await this.prisma.assignment.findMany({
            where: { sectionId },
            orderBy: { dueDate: 'asc' },
        });

        const enrollments = await this.prisma.enrollment.findMany({
            where: {
                sectionId,
                status: { in: [EnrollmentStatus.ENROLLED, EnrollmentStatus.COMPLETED] },
                ...(role === Role.STUDENT ? { userId } : {}),
            },
            include: {
                user: {
                    select: { id: true, firstName: true, lastName: true, nationalId: true },
                },
            },
            orderBy: [{ user: { lastName: 'asc' } }, { user: { firstName: 'asc' } }],
        });

        const submissions = await this.prisma.submission.findMany({
            where: {
                assignment: { sectionId },
                ...(role === Role.STUDENT ? { userId } : {}),
            },
            include: { teacherFeedback: true },
        });

        // Mapa rápido: `${userId}:${assignmentId}` -> score
        const scoreMap = new Map<string, number | null>();
        for (const sub of submissions) {
            scoreMap.set(`${sub.userId}:${sub.assignmentId}`, sub.teacherFeedback?.score ?? null);
        }

        const totalWeightPct = assignments.reduce((acc, a) => acc + a.weightPct, 0);

        const students = enrollments.map((enr) => {
            let accumulated = 0;

            const grades = assignments.map((a) => {
                const score = scoreMap.get(`${enr.userId}:${a.id}`) ?? null;
                const weightedPoints =
                score !== null ? Number(((score / a.maxScore) * 20 * (a.weightPct / 100)).toFixed(2)) : 0;
                accumulated += weightedPoints;

                return {
                    assignmentId: a.id,
                    title: a.title,
                    maxScore: a.maxScore,
                    weightPct: a.weightPct,
                    score,
                    weightedPoints,
                };
            });

            const rawGrade = Number(accumulated.toFixed(2));
            const roundedGrade = Math.round(rawGrade);

            return {
                student: enr.user,
                enrollmentStatus: enr.status,
                grades,
                accumulatedGrade: rawGrade,
                projectedFinalGrade: roundedGrade,
                projectedStatus: roundedGrade >= 12 ? RecordStatus.PASSED : RecordStatus.FAILED,
            };
        });

        return {
            section: {
                id: section.id,
                code: section.code,
                subject: section.subject,
                academicTerm: section.academicTerm,
            },
            totalWeightPct,
            isReadyToClose: totalWeightPct === 100,
            students,
        };
    }

    // ==========================================
    // 3. CIERRE OFICIAL DE NOTAS DE LA SECCIÓN
    // ==========================================
    async closeSectionGrades(sectionId: number, teacherId: string, role: Role) {
        const section = await this.classroomService.assertSectionAccess(sectionId, teacherId, role, true);

        const assignments = await this.prisma.assignment.findMany({
        where: { sectionId },
        });

        const totalWeightPct = assignments.reduce((acc, a) => acc + a.weightPct, 0);
        if (totalWeightPct !== 100) throw new BadRequestException(`No se puede cerrar la sección: la suma de ponderaciones es ${totalWeightPct}% y debe ser exactamente 100%.`);

        const activeEnrollments = await this.prisma.enrollment.findMany({
            where: { sectionId, status: EnrollmentStatus.ENROLLED },
            include: {
                user: { select: { id: true, firstName: true, lastName: true, nationalId: true } },
            },
        });

        if (activeEnrollments.length === 0) throw new BadRequestException('No hay estudiantes activos (ENROLLED) pendientes por cerrar en esta sección.');

        const submissions = await this.prisma.submission.findMany({
            where: { assignment: { sectionId } },
            include: { teacherFeedback: true },
        });

        const scoreMap = new Map<string, number>();
        for (const sub of submissions) {
            if (sub.teacherFeedback) {
                scoreMap.set(`${sub.userId}:${sub.assignmentId}`, sub.teacherFeedback.score);
            }
        }

        const results: Array<{
            studentId: string;
            fullName: string;
            nationalId: string;
            finalGrade: number;
            status: RecordStatus;
        }> = [];

        await this.prisma.$transaction(async (tx) => {
            for (const enr of activeEnrollments) {
                let total = 0;
                for (const a of assignments) {
                    const score = scoreMap.get(`${enr.userId}:${a.id}`) ?? 0;
                    total += (score / a.maxScore) * 20 * (a.weightPct / 100);
                }

                const finalGrade = Math.round(total);
                const status = finalGrade >= 12 ? RecordStatus.PASSED : RecordStatus.FAILED;

                await tx.academicRecord.upsert({
                    where: {
                        userId_subjectId_academicTermId_attempt: {
                            userId: enr.userId,
                            subjectId: section.subjectId,
                            academicTermId: section.academicTermId,
                            attempt: 1,
                        },
                    },
                    update: { finalGrade, status },
                    create: {
                        userId: enr.userId,
                        subjectId: section.subjectId,
                        academicTermId: section.academicTermId,
                        attempt: 1,
                        finalGrade,
                        status,
                    },
                });

                await tx.enrollment.update({
                    where: { id: enr.id },
                    data: { status: EnrollmentStatus.COMPLETED },
                });

                results.push({
                    studentId: enr.userId,
                    fullName: `${enr.user.lastName}, ${enr.user.firstName}`,
                    nationalId: enr.user.nationalId,
                    finalGrade,
                    status,
                });
            }
        });

        const passedCount = results.filter((r) => r.status === RecordStatus.PASSED).length;
        const failedCount = results.length - passedCount;

        return {
            message: `Cierre de actas completado para la sección ${section.code}.`,
            sectionId: section.id,
            subject: section.subject.name,
            academicTerm: section.academicTerm.name,
            summary: {
                totalClosed: results.length,
                passed: passedCount,
                failed: failedCount,
            },
            results,
        };
    }
}
