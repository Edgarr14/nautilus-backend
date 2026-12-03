import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateEnrollmentDto } from './dto/create-enrollment.dto.js';
import { EnrollmentStatus, RecordStatus, SubjectType , DayOfWeek } from '@prisma/client';

const MAX_CREDITS_PER_TERM = 25;
const MAX_WITHDRAWALS_PER_TERM = 2;
const WITHDRAWAL_WINDOW_DAYS = 21; // 3 semanas desde el inicio del semestre

const DAY_LABELS: Record<DayOfWeek, string> = {
  [DayOfWeek.MONDAY]: 'Lunes',
  [DayOfWeek.TUESDAY]: 'Martes',
  [DayOfWeek.WEDNESDAY]: 'Miércoles',
  [DayOfWeek.THURSDAY]: 'Jueves',
  [DayOfWeek.FRIDAY]: 'Viernes',
  [DayOfWeek.SATURDAY]: 'Sábado',
};

@Injectable()
export class EnrollmentsService {
    constructor(private readonly prisma: PrismaService) {}

    //Funcion Helper que valida si dos bloques de horario chocan.
    private hasTimeOverlap(
        a: {dayOfWeek: string; startTime: string, endTime: string},
        b: {dayOfWeek: string; startTime: string, endTime: string}
    ): boolean {
        if(a.dayOfWeek !== b.dayOfWeek) return false;
        return a.startTime < b.endTime && b.startTime < a.endTime
    }

    //Funcion Helper que obtiene el semestre activo y verifica si las inscripciones están abiertas
    private async getActiveTermOrThrow(requireOpenWindow = false){
        const activeTerm = await this.prisma.academicTerm.findFirst({
            where: {isActive: true},
        });

        if(!activeTerm){
            throw new NotFoundException('No existe un semestre activo en este momento.')
        }

        const now = new Date();
        const isEnrollmentOpen = Boolean(
            activeTerm.enrollmentStartDate &&
            activeTerm.enrollmentEndDate && 
            now >= activeTerm.enrollmentStartDate &&  
            now <= activeTerm.enrollmentEndDate
        );

        if(requireOpenWindow && !isEnrollmentOpen){
            throw new BadRequestException('El período de inscripciones se encuentra cerrado actualmente');
        }

        return {activeTerm, isEnrollmentOpen};
    }

    async getElegibleOffer(userId: string){
        const {activeTerm, isEnrollmentOpen} = await this.getActiveTermOrThrow(false)

        //Trae al estudiante con sus materias aprobadas y sus inscripciones en el semestre activo
        const student = await this.prisma.user.findUniqueOrThrow({
            where: { id: userId },
            include: {
                academicRecords: {
                    where: { status: RecordStatus.PASSED },
                    select: { 
                        subjectId: true,
                        subject: {select : {semester: true, type: true, credits: true}}
                     },
                },
                enrollments: {
                    where: {
                        status: EnrollmentStatus.ENROLLED,
                        section: { academicTermId: activeTerm.id },
                    },
                    select: { 
                        section: { 
                            select: { 
                                subjectId: true,
                                subject: {select : {semester: true, type: true}}
                            }
                        } 
                    },
                },
            },
        });

        if(!student.careerId){
            throw new BadRequestException('El usuario no tiene una carrera asignada')
        }

        const passedIds = new Set(student.academicRecords.map((r) => r.subjectId))
        const enrolledSubjectIds = new Set(student.enrollments.map((e) => e.section.subjectId))

        const passedCredits = student.academicRecords.reduce(
            (acc, r) => acc + r.subject.credits,
            0,
        );

        const coveredElectiveSemesters = new Set<number>();

        for (const r of student.academicRecords) {
            if (r.subject.type === SubjectType.ELECTIVE) {
                coveredElectiveSemesters.add(r.subject.semester);
            }
        }
        for (const e of student.enrollments) {
            if (e.section.subject.type === SubjectType.ELECTIVE) {
                coveredElectiveSemesters.add(e.section.subject.semester);
            }
        }

        // Trae materias de la carrera del estudiante (comunes o con mención) que tengan secciones en el semestre activo
        const subjects = await this.prisma.subject.findMany({
            where: {
                careerId: student.careerId,
                OR: [{ mentionId: null }, { mentionId: student.mentionId }],
                id: { notIn: [...passedIds, ...enrolledSubjectIds] },
                sections: { some: { academicTermId: activeTerm.id } },
            },
            include: {
                prerequisites: { select: { prerequisiteSubjectId: true } },
                sections: {
                    where: { academicTermId: activeTerm.id },
                    include: {
                        user: { select: { id: true, firstName: true, lastName: true } },
                        scheduleBlocks: true,
                        _count: {
                            select: {
                                enrollments: { where: { status: EnrollmentStatus.ENROLLED } },
                            },
                        },
                    },
                },
            },
            orderBy: [{ semester: 'asc' }, { code: 'asc' }],
        });

        //Filtra solo las materias cuyas prelaciones estén todas aprobadas
        const eligibleSubjects = subjects.filter(
            (subj) => {
                if(subj.type === SubjectType.ELECTIVE && coveredElectiveSemesters.has(subj.semester)) return false
                if(passedCredits < subj.minCreditsRequired) return false
                return subj.prerequisites.every((p) => passedIds.has(p.prerequisiteSubjectId))
            }
        ).map(
            (subj) => ({
                id: subj.id,
                code: subj.code,
                name: subj.name,
                credits: subj.credits,
                semester: subj.semester,
                type: subj.type,
                sections: subj.sections.map((sec) => ({
                    id: sec.id,
                    code: sec.code,
                    capacity: sec.capacity,
                    enrolledCount: sec._count.enrollments,
                    availableSeats: Math.max(sec.capacity - sec._count.enrollments, 0),
                    colorHex: sec.colorHex,
                    teacher: sec.user,
                    scheduleBlocks: sec.scheduleBlocks,
                }))
            })
        );

        const hasAlreadyEnrolled = (await this.prisma.enrollment.count({where: { userId, section: { academicTermId: activeTerm.id } }})) > 0;

        return {
            academicTerm: activeTerm,
            isEnrollmentOpen,
            hasAlreadyEnrolled,
            maxCredits: MAX_CREDITS_PER_TERM,
            eligibleSubjects
        }
    }

    async getMyEnrollments(userId: string){
        const {activeTerm} = await this.getActiveTermOrThrow(false);

        return await this.prisma.enrollment.findMany({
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
                        scheduleBlocks: true,
                    },
                },
            },
            orderBy: { enrolledAt: 'asc' },
        });
    }

    async enroll(userId: string, dto: CreateEnrollmentDto){
        const { activeTerm } = await this.getActiveTermOrThrow(true);
        const uniqueSectionIds = [...new Set(dto.sectionIds)];

        return this.prisma.$transaction(async (tx) => {
            const existingTermEnrollments = await tx.enrollment.count({
                where:{
                    userId,
                    section: { academicTermId: activeTerm.id}
                }
            })

            if (existingTermEnrollments > 0) {
                throw new ConflictException('Ya realizaste tu proceso de inscripción para este período académico. Solo se permite una inscripción por semestre.');
            }

            const student = await tx.user.findUniqueOrThrow({
                where: { id: userId },
                include: {
                    academicRecords: {
                        where: { status: RecordStatus.PASSED },
                        select: { 
                            subjectId: true,
                            subject: { select: { semester: true, type: true, credits: true } }
                        },
                    },
                    enrollments: {
                        where: {
                            status: EnrollmentStatus.ENROLLED,
                            section: { academicTermId: activeTerm.id },
                        },
                        include: {
                            section: {
                                include: { subject: true, scheduleBlocks: true },
                            },
                        },
                    },
                },
            });

            if (!student.careerId) {
                throw new BadRequestException('El estudiante no tiene carrera asignada.');
            }

            const sections = await tx.section.findMany({
                where: {
                    id: { in: uniqueSectionIds },
                    academicTermId: activeTerm.id,
                },
                include: {
                    subject: { include: { prerequisites: true } },
                    scheduleBlocks: true,
                    _count: {
                        select: {
                            enrollments: { where: { status: EnrollmentStatus.ENROLLED } },
                        },
                    },
                },
            });

            const totalCredits = sections.reduce((sum,sec) => sum + sec.subject.credits, 0)

            if (totalCredits > MAX_CREDITS_PER_TERM) {
                throw new BadRequestException(`Has seleccionado ${totalCredits} UC. El límite máximo permitido por semestre es de ${MAX_CREDITS_PER_TERM} UC.`);
            }

            if (sections.length !== uniqueSectionIds.length) {
                throw new BadRequestException('Una o más secciones no existen o no pertenecen al período académico activo.');
            }

            const passedIds = new Set(student.academicRecords.map((r) => r.subjectId));
            const passedCredits = student.academicRecords.reduce(
                (acc, r) => acc + r.subject.credits,
                0,
            );
            const coveredElectiveSemesters = new Set<number>(
                student.academicRecords
                    .filter((r) => r.subject.type === SubjectType.ELECTIVE)
                    .map((r) => r.subject.semester),
            );
            const alreadyEnrolledSubjectIds = new Set(student.enrollments.map((e) => e.section.subjectId));
            const requestedSubjectIds = new Set<number>();

            // 1. Validaciones académicas y de cupo por sección
            for (const sec of sections) {
                const subj = sec.subject;

                if (subj.careerId !== student.careerId || (subj.mentionId !== null && subj.mentionId !== student.mentionId)) {
                    throw new BadRequestException(`La materia ${subj.code} no pertenece a tu carrera o mención.`);
                }

                if (passedIds.has(subj.id)) {
                    throw new BadRequestException(`Ya tienes aprobada la materia ${subj.code}.`);
                }

                if (alreadyEnrolledSubjectIds.has(subj.id) || requestedSubjectIds.has(subj.id)) {
                    throw new ConflictException(`No puedes inscribir más de una sección de la materia ${subj.code}.`);
                }

                if (subj.type === SubjectType.ELECTIVE) {
                    if (coveredElectiveSemesters.has(subj.semester)) {
                        throw new BadRequestException(
                            `Ya tienes aprobada o seleccionada una electiva para el semestre ${subj.semester} (${subj.code}).`,
                        );
                    }
                    coveredElectiveSemesters.add(subj.semester);
                }

                if (passedCredits < subj.minCreditsRequired) {
                    throw new BadRequestException(
                        `Necesitas al menos ${subj.minCreditsRequired} UC aprobadas para inscribir ${subj.code} (actualmente tienes ${passedCredits} UC).`,
                    );
                }

                const missingPrereqs = subj.prerequisites.filter((p) => !passedIds.has(p.prerequisiteSubjectId));

                if (missingPrereqs.length > 0) {
                    throw new BadRequestException(`No cumples con las prelaciones requeridas para inscribir ${subj.code}.`);
                }

                if (sec._count.enrollments >= sec.capacity) {
                    throw new ConflictException(`La sección ${sec.code} de ${subj.code} no tiene cupos disponibles.`);
                }

                requestedSubjectIds.add(subj.id);
            }

            // 2. Validación de choques de horario (existentes + nuevas)
            const allBlocks = [
                ...student.enrollments.flatMap((e) => e.section.scheduleBlocks.map((b) => ({
                    ...b,
                    label: `${e.section.subject.code} (Sec. ${e.section.code})`,
                }))),
                ...sections.flatMap((sec) => sec.scheduleBlocks.map((b) => ({
                    ...b,
                    label: `${sec.subject.code} (Sec. ${sec.code})`,
                })))
            ];

            for (let i = 0; i < allBlocks.length; i++) {
                for (let j = i + 1; j < allBlocks.length; j++) {
                    if (this.hasTimeOverlap(allBlocks[i], allBlocks[j])) {
                        const dayLabel = DAY_LABELS[allBlocks[i].dayOfWeek] ?? allBlocks[i].dayOfWeek;
                        throw new ConflictException(`Choque de horario detectado el día ${dayLabel} entre ${allBlocks[i].label} y ${allBlocks[j].label}.`);
                    }
                }
            }

            // 3. Registrar inscripciones y expedientes IN_PROGRESS
            const createdEnrollments = [];
            for (const sec of sections) {
                const enrollment = await tx.enrollment.upsert({
                    where: {
                        userId_sectionId: { userId, sectionId: sec.id },
                    },
                    update: { status: EnrollmentStatus.ENROLLED },
                    create: {
                        userId,
                        sectionId: sec.id,
                        status: EnrollmentStatus.ENROLLED,
                    },
                    include: {
                        section: {
                            include: { subject: true, scheduleBlocks: true },
                        },
                    },
                });

                await tx.academicRecord.upsert({
                    where: {
                        userId_subjectId_academicTermId_attempt: {
                            userId,
                            subjectId: sec.subjectId,
                            academicTermId: activeTerm.id,
                            attempt: 1,
                        },
                    },
                    update: { status: RecordStatus.IN_PROGRESS },
                    create: {
                        userId,
                        subjectId: sec.subjectId,
                        academicTermId: activeTerm.id,
                        attempt: 1,
                        status: RecordStatus.IN_PROGRESS,
                    },
                });

                createdEnrollments.push(enrollment);
            }

            return {
                message: 'Inscripción procesada exitosamente',
                enrollments: createdEnrollments,
            };
        });
    }

    async withdraw(userId: string, sectionId: number){
        const { activeTerm } = await this.getActiveTermOrThrow(false);

        const now = new Date();
        const withdrawalDeadline = new Date(activeTerm.startDate);
        withdrawalDeadline.setDate(withdrawalDeadline.getDate() + WITHDRAWAL_WINDOW_DAYS);

        if (now > withdrawalDeadline) {
            throw new BadRequestException('El plazo para retirar materias (3 semanas desde el inicio del semestre) ha finalizado.');
        }

        // 3. Validar límite máximo de 2 retiros en el semestre activo
        const withdrawnCount = await this.prisma.enrollment.count({
            where: {
                userId,
                status: EnrollmentStatus.WITHDRAWN,
                section: { academicTermId: activeTerm.id },
            },
        });

        if (withdrawnCount >= MAX_WITHDRAWALS_PER_TERM) {
            throw new BadRequestException(`Ya alcanzaste el límite máximo de ${MAX_WITHDRAWALS_PER_TERM} materias retiradas en este semestre.`);
        }

        // 4. Buscar la inscripción activa y procesarla
        const enrollment = await this.prisma.enrollment.findFirst({
            where: {
                userId,
                sectionId,
                status: EnrollmentStatus.ENROLLED,
                section: { academicTermId: activeTerm.id },
            },
            include: { section: true },
        });

        if (!enrollment) {
            throw new NotFoundException('No estás inscrito en esta sección en el período activo.');
        }

        return this.prisma.$transaction(async (tx) => {
            const updated = await tx.enrollment.update({
                where: { id: enrollment.id },
                data: { status: EnrollmentStatus.WITHDRAWN },
            });

            await tx.academicRecord.deleteMany({
                where: {
                    userId,
                    subjectId: enrollment.section.subjectId,
                    academicTermId: activeTerm.id,
                    status: RecordStatus.IN_PROGRESS,
                },
            });

            return { message: 'Materia retirada exitosamente', enrollment: updated };
        });
    }
}
