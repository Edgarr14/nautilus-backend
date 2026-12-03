import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { DayOfWeek, EnrollmentStatus, RecordStatus, DocumentType, SubjectType } from '@prisma/client';
import type { Content, TableCell, TDocumentDefinitions } from 'pdfmake/interfaces.js';
import { PrismaService } from '../prisma/prisma.service.js';
import {
    buildPdfBuffer,
    formatShortDate,
    getUmcLogoBase64,
    NAUTILUS_TABLE_LAYOUT,
    semesterToLabel,
    UMC_COLORS,
} from '../documents/utils/pdf-helpers.js';
import { AdminScheduleQueryDto } from './dto/admin-schedule-query.dto.js';

const DAYS_ORDER: DayOfWeek[] = [
    DayOfWeek.MONDAY,
    DayOfWeek.TUESDAY,
    DayOfWeek.WEDNESDAY,
    DayOfWeek.THURSDAY,
    DayOfWeek.FRIDAY,
    DayOfWeek.SATURDAY,
];

const DAY_LABELS: Record<DayOfWeek, string> = {
    [DayOfWeek.MONDAY]: 'Lunes',
    [DayOfWeek.TUESDAY]: 'Martes',
    [DayOfWeek.WEDNESDAY]: 'Miércoles',
    [DayOfWeek.THURSDAY]: 'Jueves',
    [DayOfWeek.FRIDAY]: 'Viernes',
    [DayOfWeek.SATURDAY]: 'Sábado',
};

const UMC_TIME_SLOTS = [
    { start: '07:15', end: '08:00', label: '07:15\n08:00' },
    { start: '08:00', end: '08:45', label: '08:00\n08:45' },
    { start: '08:45', end: '09:30', label: '08:45\n09:30' },
    { start: '09:30', end: '10:15', label: '09:30\n10:15' },
    { start: '10:15', end: '11:00', label: '10:15\n11:00' },
    { start: '11:00', end: '11:45', label: '11:00\n11:45' },
    { start: '12:45', end: '13:30', label: '12:45\n01:30' },
    { start: '13:30', end: '14:15', label: '01:30\n02:15' },
    { start: '14:15', end: '15:00', label: '02:15\n03:00' },
    { start: '15:00', end: '15:45', label: '03:00\n03:45' },
    { start: '15:45', end: '16:30', label: '03:45\n04:30' },
    { start: '16:30', end: '17:15', label: '04:30\n05:15' },
    { start: '17:15', end: '18:00', label: '05:15\n06:00' },
    { start: '18:00', end: '18:45', label: '06:00\n06:45' },
    { start: '18:45', end: '19:30', label: '06:45\n07:30' },
    { start: '19:30', end: '20:15', label: '07:30\n08:15' },
    { start: '20:15', end: '21:00', label: '08:15\n09:00' },
];

function timeToMinutes(time: string): number {
    const [hours, minutes] = time.split(':').map(Number);
    return hours * 60 + minutes;
}

const SECTION_SCHEDULE_INCLUDE = {
    subject: {
        select: {
            id: true,
            code: true,
            name: true,
            credits: true,
            semester: true,
            type: true,
            mentionId: true,
        },
    },
    user: {
        select: {
            id: true,
            firstName: true,
            lastName: true,
        },
    },
    scheduleBlocks: {
        orderBy: [{ dayOfWeek: 'asc' as const }, { startTime: 'asc' as const }],
        select: {
            id: true,
            dayOfWeek: true,
            startTime: true,
            endTime: true,
            classroom: true,
        },
    },
    _count: {
        select: {
            enrollments: {
                where: { status: EnrollmentStatus.ENROLLED },
            },
        },
    },
};

@Injectable()
export class SchedulesService {
    constructor(private readonly prisma: PrismaService) {}

    private async getActiveTerm() {
        const term = await this.prisma.academicTerm.findFirst({
            where: { isActive: true },
            select: { id: true, name: true, startDate: true, endDate: true },
        });

        if (!term) throw new NotFoundException('No hay un período académico activo.');

        return term;
    }

    private formatSection(section: any) {
        return {
            sectionId: section.id,
            sectionCode: section.code,
            colorHex: section.colorHex,
            capacity: section.capacity,
            enrolledCount: section._count?.enrollments ?? 0,
            subject: section.subject,
            teacher: section.user
                ? {
                      id: section.user.id,
                      fullName: `${section.user.firstName} ${section.user.lastName}`,
                  }
                : null,
            blocks: section.scheduleBlocks,
        };
    }

    // ==========================================
    // ESTUDIANTE: Secciones disponibles para MAQUETA
    // ==========================================
    async getStudentAvailableSections(userId: string) {
        const term = await this.getActiveTerm();

        const activeEnrollmentsCount = await this.prisma.enrollment.count({
            where: {
                userId,
                status: EnrollmentStatus.ENROLLED,
                section: { academicTermId: term.id },
            },
        });

        if (activeEnrollmentsCount > 0) {
            return {
                academicTerm: term,
                isAlreadyEnrolled: true,
                sections: [],
            };
        }

        const student = await this.prisma.user.findUnique({
            where: { id: userId },
            select: { careerId: true, mentionId: true },
        });

        if (!student?.careerId) {
            throw new BadRequestException('El estudiante no tiene una carrera asignada.');
        }

        const passedRecords = await this.prisma.academicRecord.findMany({
            where: { userId, status: RecordStatus.PASSED },
            select: {
                subjectId: true,
                subject: { select: { semester: true, type: true, credits: true } },
            },
        });
        const passedSubjectIds = new Set(passedRecords.map((r) => r.subjectId));
        const passedCredits = passedRecords.reduce(
            (acc, r) => acc + r.subject.credits,
            0,
        );
        const passedElectiveSemesters = new Set(passedRecords.filter((r) => r.subject.type === SubjectType.ELECTIVE).map((r) => r.subject.semester));

        const careerSubjects = await this.prisma.subject.findMany({
            where: {
                careerId: student.careerId,
                OR: [
                    { mentionId: null },
                    ...(student.mentionId ? [{ mentionId: student.mentionId }] : []),
                ],
            },
            select: {
                id: true,
                semester: true,
                type: true,
                minCreditsRequired: true,
                prerequisites: {
                    select: { prerequisiteSubjectId: true },
                },
            },
        });

        const eligibleSubjectIds = careerSubjects
            .filter((subject) => {
                if (passedSubjectIds.has(subject.id)) return false;
                if (subject.type === SubjectType.ELECTIVE && passedElectiveSemesters.has(subject.semester)) return false;
                if (passedCredits < subject.minCreditsRequired) return false;
                
                return subject.prerequisites.every((p) => passedSubjectIds.has(p.prerequisiteSubjectId),);
            })
            .map((s) => s.id);

        if (eligibleSubjectIds.length === 0) return { academicTerm: term, sections: [] };

        const sections = await this.prisma.section.findMany({
            where: {
                academicTermId: term.id,
                subjectId: { in: eligibleSubjectIds },
            },
            include: SECTION_SCHEDULE_INCLUDE,
            orderBy: [
                { subject: { semester: 'asc' } },
                { subject: { code: 'asc' } },
                { code: 'asc' },
            ],
        });

        return {
            academicTerm: term,
            sections: sections.map((s) => this.formatSection(s)),
        };
    }

    // ==========================================
    // ESTUDIANTE: Horario de materias INSCRITAS
    // ==========================================
    async getStudentEnrolledSchedule(userId: string) {
        const term = await this.getActiveTerm();

        const enrollments = await this.prisma.enrollment.findMany({
            where: {
                userId,
                status: EnrollmentStatus.ENROLLED,
                section: { academicTermId: term.id },
            },
            include: {
                section: { include: SECTION_SCHEDULE_INCLUDE },
            },
            orderBy: [
                { section: { subject: { semester: 'asc' } } },
                { section: { subject: { code: 'asc' } } },
            ],
        });

        return {
            academicTerm: term,
            sections: enrollments.map((e) => this.formatSection(e.section)),
        };
    }

    // ==========================================
    // ESTUDIANTE: Descargar PDF de horario inscrito
    // ==========================================
    async generateStudentSchedulePdf(userId: string) {
        const [user, schedule] = await Promise.all([
            this.prisma.user.findUnique({
                where: { id: userId },
                select: {
                    firstName: true,
                    lastName: true,
                    nationalId: true,
                    career: { select: { name: true } },
                    mention: { select: { name: true } },
                },
            }),
            this.getStudentEnrolledSchedule(userId),
        ]);

        if (!user) throw new NotFoundException('Estudiante no encontrado.');

        if (schedule.sections.length === 0) {
            throw new BadRequestException(
                'No tienes materias inscritas en el período activo para generar un horario.',
            );
        }

        const subtitle = user.mention
            ? `${user.career?.name ?? 'N/A'} — Mención ${user.mention.name}`
            : (user.career?.name ?? 'N/A');

        const buffer = await this.buildSchedulePdf({
            title: 'HORARIO DE CLASES — ESTUDIANTE',
            ownerLabel: 'Estudiante',
            ownerName: `${user.firstName} ${user.lastName}`,
            ownerId: user.nationalId,
            subtitle,
            termName: schedule.academicTerm.name,
            sections: schedule.sections,
            isTeacher: false,
        });

        const safeTerm = schedule.academicTerm.name.replace(/\s+/g, '_');
        return {
            buffer,
            filename: `horario_estudiante_${user.nationalId}_${safeTerm}.pdf`,
        };
    }

    // ==========================================
    // PROFESOR: Horario de secciones asignadas
    // ==========================================
    async getTeacherSchedule(userId: string) {
        const term = await this.getActiveTerm();

        const sections = await this.prisma.section.findMany({
            where: {
                academicTermId: term.id,
                userId,
            },
            include: SECTION_SCHEDULE_INCLUDE,
            orderBy: [
                { subject: { semester: 'asc' } },
                { subject: { code: 'asc' } },
                { code: 'asc' },
            ],
        });

        return {
            academicTerm: term,
            sections: sections.map((s) => this.formatSection(s)),
        };
    }

    // ==========================================
    // PROFESOR: Descargar PDF de horario docente
    // ==========================================
    async generateTeacherSchedulePdf(userId: string) {
        const [user, schedule] = await Promise.all([
            this.prisma.user.findUnique({
                where: { id: userId },
                select: {
                    firstName: true,
                    lastName: true,
                    nationalId: true,
                },
            }),
            this.getTeacherSchedule(userId),
        ]);

        if (!user) throw new NotFoundException('Docente no encontrado.');

        if (schedule.sections.length === 0) {
            throw new BadRequestException(
                'No tienes secciones asignadas en el período activo para generar un horario.',
            );
        }

        const buffer = await this.buildSchedulePdf({
            title: 'HORARIO DE CLASES — DOCENTE',
            ownerLabel: 'Docente',
            ownerName: `${user.firstName} ${user.lastName}`,
            ownerId: user.nationalId,
            subtitle: `Secciones asignadas: ${schedule.sections.length}`,
            termName: schedule.academicTerm.name,
            sections: schedule.sections,
            isTeacher: true,
        });

        const safeTerm = schedule.academicTerm.name.replace(/\s+/g, '_');
        return {
            buffer,
            filename: `horario_docente_${user.nationalId}_${safeTerm}.pdf`,
        };
    }

    // ==========================================
    // ADMIN: Todos los horarios por carrera
    // ==========================================
    async getAdminCareerSchedule(careerId: number, query: AdminScheduleQueryDto) {
        const term = await this.getActiveTerm();

        const career = await this.prisma.career.findUnique({
            where: { id: careerId },
            select: { id: true, code: true, name: true },
        });

        if (!career) throw new NotFoundException(`Carrera con ID ${careerId} no encontrada.`);

        const sections = await this.prisma.section.findMany({
            where: {
                academicTermId: term.id,
                subject: {
                    careerId,
                    ...(query.semester ? { semester: query.semester } : {}),
                    ...(query.mentionId
                        ? { OR: [{ mentionId: null }, { mentionId: query.mentionId }] }
                        : {}),
                },
            },
            include: SECTION_SCHEDULE_INCLUDE,
            orderBy: [
                { subject: { semester: 'asc' } },
                { subject: { code: 'asc' } },
                { code: 'asc' },
            ],
        });

        return {
            academicTerm: term,
            career,
            sections: sections.map((s) => this.formatSection(s)),
        };
    }

    // ==========================================
    // ADMIN: Descargar PDF de horarios por carrera (Semestre + Sección + QR)
    // ==========================================
    async generateAdminCareerSchedulePdf(
        adminUserId: string,
        careerId: number,
        query: AdminScheduleQueryDto,
    ) {
        const schedule = await this.getAdminCareerSchedule(careerId, query);

        if (schedule.sections.length === 0) {
            throw new BadRequestException(
                'No hay secciones registradas para esta carrera en el período activo.',
            );
        }

        // 1. Registrar el documento oficial para validación por QR
        const officialDoc = await this.prisma.officialDocument.create({
            data: {
                userId: adminUserId,
                academicTermId: schedule.academicTerm.id,
                type: DocumentType.SCHEDULE_EXPORT,
            },
        });

        const baseUrl = (process.env.FRONTEND_URL ?? 'http://localhost:5173')
            .split(',')[0]
            .trim()
            .replace(/\/+$/, '');
        const verifyUrl = `${baseUrl}/verificar/${officialDoc.verificationCode}`;

        // 2. Agrupar secciones por Semestre (asc) -> Código de Sección (A, B, C...)
        const groupedMap = new Map<
            number,
            Map<string, ReturnType<SchedulesService['formatSection']>[]>
        >();

        for (const sec of schedule.sections) {
            const sem = sec.subject.semester;
            const code = sec.sectionCode.trim().toUpperCase();

            if (!groupedMap.has(sem)) {
                groupedMap.set(sem, new Map());
            }
            const sectionMap = groupedMap.get(sem)!;
            if (!sectionMap.has(code)) {
                sectionMap.set(code, []);
            }
            sectionMap.get(code)!.push(sec);
        }

        const sortedSemesters = Array.from(groupedMap.keys()).sort((a, b) => a - b);
        const logo = getUmcLogoBase64();
        const issuedDate = formatShortDate(new Date());
        const pagesContent: Content[] = [];
        let pageIndex = 0;

        // 3. Construir una página por cada combinación (Semestre, Sección)
        for (const semester of sortedSemesters) {
            const sectionMap = groupedMap.get(semester)!;
            const sortedSectionCodes = Array.from(sectionMap.keys()).sort((a, b) =>
                a.localeCompare(b, 'es', { numeric: true }),
            );

            for (const sectionCode of sortedSectionCodes) {
                const sectionsForPage = sectionMap.get(sectionCode)!;

                const headerSection: Content = {
                    columns: [
                        logo ? { image: logo, width: 40 } : { text: '', width: 40 },
                        {
                            width: '*',
                            alignment: 'center',
                            stack: [
                                {
                                    text: 'UNIVERSIDAD NACIONAL EXPERIMENTAL MARÍTIMA DEL CARIBE',
                                    bold: true,
                                    fontSize: 10.5,
                                    color: UMC_COLORS.navy,
                                },
                                {
                                    text: `HORARIO OFICIAL — ${schedule.career.name.toUpperCase()}`,
                                    bold: true,
                                    fontSize: 9,
                                    color: UMC_COLORS.gold,
                                    margin: [0, 2, 0, 0],
                                },
                                {
                                    text: `Período Académico: ${schedule.academicTerm.name}  |  Emitido: ${issuedDate}`,
                                    fontSize: 7.5,
                                    color: UMC_COLORS.slateMuted,
                                    margin: [0, 2, 0, 0],
                                },
                            ],
                        },
                        { text: '', width: 40 },
                    ],
                    margin: [0, 0, 0, 6],
                    ...(pageIndex > 0 ? { pageBreak: 'before' as const } : {}),
                };

                const bannerSection: Content = {
                    table: {
                        widths: ['*', '*'],
                        body: [
                            [
                                {
                                    text: semesterToLabel(semester),
                                    bold: true,
                                    fontSize: 9,
                                    color: UMC_COLORS.navy,
                                    fillColor: UMC_COLORS.bgCard,
                                },
                                {
                                    text: `SECCIÓN: ${sectionCode}`,
                                    bold: true,
                                    fontSize: 9,
                                    color: UMC_COLORS.navy,
                                    alignment: 'right',
                                    fillColor: UMC_COLORS.bgCard,
                                },
                            ],
                        ],
                    },
                    layout: 'noBorders',
                    margin: [0, 0, 0, 6],
                };

                // Altura de fila en 28 para que la grilla + bloque QR quepan exactos en 1 página
                const gridTable = this.buildScheduleGridTable(sectionsForPage, 28);

                const qrValidationBlock: Content = {
                    columns: [
                        {
                            width: 58,
                            qr: verifyUrl,
                            fit: 52,
                            foreground: UMC_COLORS.navy,
                        },
                        {
                            width: '*',
                            margin: [8, 4, 0, 0],
                            stack: [
                                {
                                    text: 'VALIDACIÓN ELECTRÓNICA DE HORARIO',
                                    bold: true,
                                    fontSize: 8,
                                    color: UMC_COLORS.navy,
                                },
                                {
                                    text: `Código de verificación: ${officialDoc.verificationCode}`,
                                    fontSize: 7.5,
                                    color: UMC_COLORS.slateDark,
                                    margin: [0, 2, 0, 0],
                                },
                                {
                                    text: `Escanea el código QR o verifica en: ${verifyUrl}`,
                                    fontSize: 7,
                                    color: UMC_COLORS.slateMuted,
                                    margin: [0, 2, 0, 0],
                                },
                            ],
                        },
                    ],
                    margin: [0, 8, 0, 0],
                };

                pagesContent.push(headerSection, bannerSection, gridTable, qrValidationBlock);
                pageIndex++;
            }
        }

        const docDefinition: TDocumentDefinitions = {
            pageSize: 'LETTER',
            pageOrientation: 'portrait',
            pageMargins: [24, 20, 24, 20],
            content: pagesContent,
        };

        const buffer = await buildPdfBuffer(docDefinition);
        const safeTerm = schedule.academicTerm.name.replace(/\s+/g, '_');
        const safeCareer = schedule.career.code.replace(/\s+/g, '_');

        return {
            buffer,
            filename: `horarios_${safeCareer}_${safeTerm}.pdf`,
        };
    }

    // ==========================================
    // HELPER REUTILIZABLE: Grilla semanal de 17 bloques
    // ==========================================
    private buildScheduleGridTable(
        sections: ReturnType<SchedulesService['formatSection']>[],
        rowHeight: number,
    ): Content {
        const allBlocks = sections.flatMap((sec) =>
            sec.blocks.map((b: any) => ({
                dayOfWeek: b.dayOfWeek as DayOfWeek,
                startMin: timeToMinutes(b.startTime),
                endMin: timeToMinutes(b.endTime),
                text: `${sec.subject.code} (${sec.sectionCode})\n${sec.subject.name}\nAula: ${b.classroom}`,
            })),
        );

        const gridHeader: TableCell[] = [
            {
                text: 'HORA',
                bold: true,
                color: '#FFFFFF',
                fillColor: UMC_COLORS.navy,
                alignment: 'center',
                fontSize: 8,
                margin: [0, 2, 0, 0],
            },
            ...DAYS_ORDER.map((day) => ({
                text: DAY_LABELS[day].toUpperCase(),
                bold: true,
                color: '#FFFFFF',
                fillColor: UMC_COLORS.navy,
                alignment: 'center' as const,
                fontSize: 8,
                margin: [0, 2, 0, 0] as [number, number, number, number],
            })),
        ];

        const coveredCells = new Set<string>();

        const gridRows: TableCell[][] = UMC_TIME_SLOTS.map((slot, rowIdx) => {
            const slotStart = timeToMinutes(slot.start);
            const slotEnd = timeToMinutes(slot.end);
            const zebra = rowIdx % 2 === 1 ? UMC_COLORS.bgZebra : '#FFFFFF';

            const row: TableCell[] = [
                {
                    text: slot.label,
                    bold: true,
                    fontSize: 7.5,
                    color: UMC_COLORS.navy,
                    alignment: 'center',
                    fillColor: UMC_COLORS.bgCard,
                    margin: [0, 4, 0, 0],
                },
            ];

            DAYS_ORDER.forEach((day) => {
                const cellKey = `${day}-${rowIdx}`;
                if (coveredCells.has(cellKey)) {
                    row.push({});
                    return;
                }

                const startingBlocks = allBlocks.filter(
                    (b) => b.dayOfWeek === day && b.startMin >= slotStart && b.startMin < slotEnd,
                );

                if (startingBlocks.length === 0) {
                    row.push({ text: '', fillColor: zebra });
                    return;
                }

                const maxEndMin = Math.max(...startingBlocks.map((b) => b.endMin));
                let span = 1;
                for (let nextIdx = rowIdx + 1; nextIdx < UMC_TIME_SLOTS.length; nextIdx++) {
                    const nextSlotStart = timeToMinutes(UMC_TIME_SLOTS[nextIdx].start);
                    if (nextSlotStart < maxEndMin) {
                        span++;
                        coveredCells.add(`${day}-${nextIdx}`);
                    } else {
                        break;
                    }
                }

                const totalCellHeight = span * rowHeight;
                const estimatedTextHeight = 32;
                const topMargin = Math.max(
                    0,
                    Math.floor((totalCellHeight - estimatedTextHeight) / 2),
                );

                row.push({
                    text: startingBlocks.map((b) => b.text).join('\n---\n'),
                    rowSpan: span > 1 ? span : undefined,
                    fontSize: 7.5,
                    color: UMC_COLORS.slateDark,
                    alignment: 'center',
                    fillColor: '#EEF2FF',
                    margin: [0, topMargin, 0, 0],
                });
            });

            return row;
        });

        return {
            table: {
                headerRows: 1,
                widths: [48, '*', '*', '*', '*', '*', '*'],
                heights: (row: number) => (row === 0 ? 18 : rowHeight),
                body: [gridHeader, ...gridRows],
            },
            layout: {
                hLineWidth: () => 0.5,
                vLineWidth: () => 0.5,
                hLineColor: () => UMC_COLORS.border,
                vLineColor: () => UMC_COLORS.border,
                paddingLeft: () => 3,
                paddingRight: () => 3,
                paddingTop: () => 2,
                paddingBottom: () => 2,
            },
        };
    }

    // ==========================================
    // HELPER INTERNO: Constructor de PDF del Horario
    // ==========================================
    private async buildSchedulePdf(params: {
        title: string;
        ownerLabel: string;
        ownerName: string;
        ownerId: string;
        subtitle: string;
        termName: string;
        sections: ReturnType<SchedulesService['formatSection']>[];
        isTeacher: boolean;
    }): Promise<Buffer> {
        const logo = getUmcLogoBase64();

        const ROW_HEIGHT = 32;

        // Aplanar todos los bloques con sus minutos de inicio y fin
        const allBlocks = params.sections.flatMap((sec) =>
            sec.blocks.map((b: any) => ({
                dayOfWeek: b.dayOfWeek as DayOfWeek,
                startMin: timeToMinutes(b.startTime),
                endMin: timeToMinutes(b.endTime),
                text: `${sec.subject.code} (${sec.sectionCode})\n${sec.subject.name}\nAula: ${b.classroom}`,
            })),
        );

        const gridHeader: TableCell[] = [
            {
                text: 'HORA',
                bold: true,
                color: '#FFFFFF',
                fillColor: UMC_COLORS.navy,
                alignment: 'center',
                fontSize: 7.5,
            },
            ...DAYS_ORDER.map((day) => ({
                text: DAY_LABELS[day].toUpperCase(),
                bold: true,
                color: '#FFFFFF',
                fillColor: UMC_COLORS.navy,
                alignment: 'center' as const,
                fontSize: 8.5,
                margin: [0, 3, 0, 0] as [number, number, number, number],
            })),
        ];

        // Control de celdas cubiertas por un rowSpan anterior
        const coveredCells = new Set<string>();

        const gridRows: TableCell[][] = UMC_TIME_SLOTS.map((slot, rowIdx) => {
            const slotStart = timeToMinutes(slot.start);
            const slotEnd = timeToMinutes(slot.end);
            const zebra = rowIdx % 2 === 1 ? UMC_COLORS.bgZebra : '#FFFFFF';

            const row: TableCell[] = [
                {
                    text: slot.label,
                    bold: true,
                    fontSize: 6.5,
                    color: UMC_COLORS.navy,
                    alignment: 'center',
                    fillColor: UMC_COLORS.bgCard,
                    margin: [0, 5, 0, 0],
                },
            ];

            DAYS_ORDER.forEach((day) => {
                const cellKey = `${day}-${rowIdx}`;
                if (coveredCells.has(cellKey)) {
                    row.push({});
                    return;
                }

                // Buscar materias que inicien dentro de este bloque de 45 min
                const startingBlocks = allBlocks.filter(
                    (b) => b.dayOfWeek === day && b.startMin >= slotStart && b.startMin < slotEnd,
                );

                if (startingBlocks.length === 0) {
                    row.push({ text: '', fillColor: zebra });
                    return;
                }

                // Calcular cuántos bloques consecutivos abarca la materia
                const maxEndMin = Math.max(...startingBlocks.map((b) => b.endMin));
                let span = 1;
                for (let nextIdx = rowIdx + 1; nextIdx < UMC_TIME_SLOTS.length; nextIdx++) {
                    const nextSlotStart = timeToMinutes(UMC_TIME_SLOTS[nextIdx].start);
                    if (nextSlotStart < maxEndMin) {
                        span++;
                        coveredCells.add(`${day}-${nextIdx}`);
                    } else {
                        break;
                    }
                }

                // Centrado vertical aproximado según la cantidad de bloques que ocupa la materia
                const totalCellHeight = span * ROW_HEIGHT;
                const estimatedTextHeight = 36;
                const topMargin = Math.max(
                    0,
                    Math.floor((totalCellHeight - estimatedTextHeight) / 2),
                );

                row.push({
                    text: startingBlocks.map((b) => b.text).join('\n---\n'),
                    rowSpan: span > 1 ? span : undefined,
                    fontSize: 8,
                    color: UMC_COLORS.slateDark,
                    alignment: 'center',
                    fillColor: '#EEF2FF',
                    margin: [0, topMargin, 0, 0],
                });
            });

            return row;
        });

        const summaryHeader: TableCell[] = [
            { text: 'CÓDIGO', bold: true, color: '#FFFFFF', fillColor: UMC_COLORS.navy, fontSize: 7.5 },
            { text: 'ASIGNATURA', bold: true, color: '#FFFFFF', fillColor: UMC_COLORS.navy, fontSize: 7.5 },
            { text: 'SECCIÓN', bold: true, color: '#FFFFFF', fillColor: UMC_COLORS.navy, fontSize: 7.5, alignment: 'center' },
            { text: 'UC', bold: true, color: '#FFFFFF', fillColor: UMC_COLORS.navy, fontSize: 7.5, alignment: 'center' },
            {
                text: params.isTeacher ? 'INSCRITOS' : 'DOCENTE',
                bold: true,
                color: '#FFFFFF',
                fillColor: UMC_COLORS.navy,
                fontSize: 7.5,
                alignment: params.isTeacher ? 'center' : 'left',
            },
        ];

        const summaryRows: TableCell[][] = params.sections.map((sec, idx) => {
            const fillColor = idx % 2 === 1 ? UMC_COLORS.bgZebra : '#FFFFFF';
            return [
                { text: sec.subject.code, bold: true, fontSize: 7.5, fillColor },
                { text: sec.subject.name, fontSize: 7.5, fillColor },
                { text: sec.sectionCode, fontSize: 7.5, alignment: 'center', fillColor },
                { text: String(sec.subject.credits), fontSize: 7.5, alignment: 'center', fillColor },
                {
                    text: params.isTeacher
                        ? `${sec.enrolledCount} / ${sec.capacity}`
                        : (sec.teacher?.fullName ?? 'Por asignar'),
                    fontSize: 7.5,
                    alignment: params.isTeacher ? 'center' : 'left',
                    fillColor,
                },
            ];
        });

        const headerSection: Content = {
            columns: [
                logo ? { image: logo, width: 42 } : { text: '', width: 42 },
                {
                    width: '*',
                    alignment: 'center',
                    stack: [
                        {
                            text: 'UNIVERSIDAD NACIONAL EXPERIMENTAL MARÍTIMA DEL CARIBE',
                            bold: true,
                            fontSize: 11,
                            color: UMC_COLORS.navy,
                        },
                        {
                            text: params.title,
                            bold: true,
                            fontSize: 9.5,
                            color: UMC_COLORS.gold,
                            margin: [0, 2, 0, 0],
                        },
                        {
                            text: `Período Académico: ${params.termName}  |  Emitido: ${formatShortDate(new Date())}`,
                            fontSize: 8,
                            color: UMC_COLORS.slateMuted,
                            margin: [0, 2, 0, 0],
                        },
                    ],
                },
                { text: '', width: 42 },
            ],
            margin: [0, 0, 0, 8],
        };

        const docDefinition: TDocumentDefinitions = {
            pageSize: 'LETTER',
            pageOrientation: 'portrait',
            pageMargins: [24, 22, 24, 22],
            content: [
                headerSection,
                {
                    table: {
                        widths: ['*', '*'],
                        body: [
                            [
                                {
                                    text: `${params.ownerLabel}: ${params.ownerName} (${params.ownerId})`,
                                    bold: true,
                                    fontSize: 8.5,
                                    color: UMC_COLORS.slateDark,
                                    fillColor: UMC_COLORS.bgCard,
                                },
                                {
                                    text: params.subtitle,
                                    fontSize: 8.5,
                                    color: UMC_COLORS.slateDark,
                                    alignment: 'right',
                                    fillColor: UMC_COLORS.bgCard,
                                },
                            ],
                        ],
                    },
                    layout: 'noBorders',
                    margin: [0, 0, 0, 8],
                },
                {
                    table: {
                        headerRows: 1,
                        widths: [48, '*', '*', '*', '*', '*', '*'],
                        heights: (row: number) => (row === 0 ? 20 : ROW_HEIGHT),
                        body: [gridHeader, ...gridRows],
                    },
                    layout: {
                        hLineWidth: () => 0.5,
                        vLineWidth: () => 0.5,
                        hLineColor: () => UMC_COLORS.border,
                        vLineColor: () => UMC_COLORS.border,
                        paddingLeft: () => 3,
                        paddingRight: () => 3,
                        paddingTop: () => 2,
                        paddingBottom: () => 2,
                    },
                    margin: [0, 0, 0, 0],
                },
                {
                    text: 'RESUMEN DE SECCIONES',
                    bold: true,
                    fontSize: 9.5,
                    color: UMC_COLORS.navy,
                    pageBreak: 'before',
                    margin: [0, 0, 0, 4],
                },
                {
                    table: {
                        headerRows: 1,
                        widths: [70, '*', 60, 32, 150],
                        body: [summaryHeader, ...summaryRows],
                    },
                    layout: NAUTILUS_TABLE_LAYOUT,
                },
            ],
        };

        return buildPdfBuffer(docDefinition);
    }
}
