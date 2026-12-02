import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import type { Content, TableCell, TDocumentDefinitions } from 'pdfmake/interfaces.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { buildPdfBuffer, formatLongDate, formatShortDate, getUmcLogoBase64, gradeToWords, NAUTILUS_TABLE_LAYOUT, semesterToLabel, UMC_COLORS } from '../documents/utils/pdf-helpers.js';
import { CreateOnboardingVoucherDto } from './dto/create-onboarding-voucher.dto.js';

@Injectable()
export class OnboardingService {
    constructor(private readonly prisma: PrismaService) {}

    async createVoucher(adminUserId: string, dto: CreateOnboardingVoucherDto) {
        const normalizedEmail = dto.email.trim().toLowerCase();
        const normalizedNationalId = dto.nationalId.trim();

        // 1. Verificar que el estudiante no esté ya registrado en el sistema
        const existingUser = await this.prisma.user.findFirst({
            where: {
                OR: [
                    { email: normalizedEmail },
                    { nationalId: normalizedNationalId },
                ],
            },
            select: { id: true, email: true, nationalId: true },
        });

        if (existingUser) throw new ConflictException('Ya existe un usuario registrado con esa cédula o correo electrónico.');
        

        // 2. Evitar duplicar un voucher activo (no usado) para el mismo estudiante
        const existingVoucher = await this.prisma.onboardingVoucher.findFirst({
            where: {
                isUsed: false,
                OR: [
                    { email: normalizedEmail },
                    { nationalId: normalizedNationalId },
                ],
            },
            select: { id: true, verificationCode: true },
        });

        if (existingVoucher) throw new ConflictException(`Ya existe un voucher pendiente sin usar para este estudiante (Código: ${existingVoucher.verificationCode}).`);

        // 3. Validar carrera y mención
        const career = await this.prisma.career.findUnique({
            where: { id: dto.careerId },
            select: { id: true, code: true, name: true },
        });

        if (!career) throw new NotFoundException(`Carrera con ID ${dto.careerId} no encontrada.`)

        if (dto.mentionId) {
            const mention = await this.prisma.mention.findFirst({
                where: { id: dto.mentionId, careerId: dto.careerId },
                select: { id: true },
            });

            if (!mention) throw new BadRequestException('La mención seleccionada no pertenece a la carrera indicada.');
        }

        // 4. Validar materias aprobadas (si el estudiante no es nuevo ingreso)
        const subjectsInput = dto.subjects ?? [];
        if (subjectsInput.length > 0) {
            const uniqueSubjectIds = [...new Set(subjectsInput.map((s) => s.subjectId))];

            const validSubjects = await this.prisma.subject.findMany({
                where: {
                    id: { in: uniqueSubjectIds },
                    careerId: dto.careerId,
                    OR: [
                        { mentionId: null },
                        ...(dto.mentionId ? [{ mentionId: dto.mentionId }] : []),
                    ],
                },
                select: { id: true },
            });

            if (validSubjects.length !== uniqueSubjectIds.length) throw new BadRequestException('Una o más materias no existen o no pertenecen a la carrera/mención indicada.');
        }

        // 5. Crear el voucher con sus materias validadas
        return this.prisma.onboardingVoucher.create({
            data: {
                nationalId: normalizedNationalId,
                email: normalizedEmail,
                firstName: dto.firstName.trim(),
                lastName: dto.lastName.trim(),
                careerId: dto.careerId,
                mentionId: dto.mentionId ?? null,
                createdById: adminUserId,
                subjects: {
                    create: subjectsInput.map((s) => ({
                        subjectId: s.subjectId,
                        finalGrade: s.finalGrade,
                    })),
                },
            },
            include: {
                career: { select: { id: true, code: true, name: true } },
                mention: { select: { id: true, name: true } },
                subjects: {
                    include: {
                        subject: {
                            select: { id: true, code: true, name: true, semester: true, credits: true },
                        },
                    },
                    orderBy: { subject: { semester: 'asc' } },
                },
            },
        });
    }

    async findAllVouchers(isUsed?: boolean) {
        return this.prisma.onboardingVoucher.findMany({
            where: isUsed !== undefined ? { isUsed } : undefined,
            orderBy: { createdAt: 'desc' },
            include: {
                career: { select: { id: true, code: true, name: true } },
                mention: { select: { id: true, name: true } },
                createdBy: { select: { id: true, firstName: true, lastName: true } },
                _count: { select: { subjects: true } },
            },
        });
    }

    async findOneVoucher(id: number) {
        const voucher = await this.prisma.onboardingVoucher.findUnique({
            where: { id },
            include: {
                career: { select: { id: true, code: true, name: true } },
                mention: { select: { id: true, name: true } },
                createdBy: { select: { id: true, firstName: true, lastName: true } },
                subjects: {
                    include: {
                        subject: {
                            select: { id: true, code: true, name: true, semester: true, credits: true },
                        },
                    },
                    orderBy: { subject: { semester: 'asc' } },
                },
            },
        });

        if (!voucher) throw new NotFoundException(`Voucher con ID ${id} no encontrado.`)

        return voucher;
    }

    async deleteVoucher(id: number) {
        const voucher = await this.prisma.onboardingVoucher.findUnique({
            where: { id },
            select: { id: true, isUsed: true },
        });

        if (!voucher) throw new NotFoundException(`Voucher con ID ${id} no encontrado.`)

        if (voucher.isUsed) throw new BadRequestException('No se puede eliminar un voucher que ya fue utilizado por un estudiante.');

        await this.prisma.onboardingVoucher.delete({ where: { id } });
        return { message: 'Voucher eliminado correctamente.' };
    }

    async verifyVoucherByCode(code: string) {
        const voucher = await this.prisma.onboardingVoucher.findUnique({
            where: { verificationCode: code.trim() },
            select: {
                verificationCode: true,
                firstName: true,
                lastName: true,
                isUsed: true,
                usedAt: true,
                createdAt: true,
                career: { select: { code: true, name: true } },
                mention: { select: { name: true } },
                _count: { select: { subjects: true } },
            },
        });

        if (!voucher) throw new NotFoundException('Código de validación no encontrado.');

        return {
            valid: !voucher.isUsed,
            status: voucher.isUsed ? 'USED' : 'AVAILABLE',
            studentName: `${voucher.firstName} ${voucher.lastName}`,
            career: voucher.career,
            mention: voucher.mention,
            approvedSubjectsCount: voucher._count.subjects,
            createdAt: voucher.createdAt,
            usedAt: voucher.usedAt,
        };
    }

    async generateVoucherPdf(id: number) {
        const voucher = await this.findOneVoucher(id);
        const logo = getUmcLogoBase64();
        const now = new Date();
        const longDate = formatLongDate(now);
        const studentCode = `${voucher.career.code}-${voucher.nationalId}`;

        // Agrupar materias por semestre (igual que Notas Certificadas)
        const groupedBySemester = new Map<number, typeof voucher.subjects>();
        for (const item of voucher.subjects) {
            const sem = item.subject.semester;
            if (!groupedBySemester.has(sem)) {
                groupedBySemester.set(sem, []);
            }
            groupedBySemester.get(sem)!.push(item);
        }

        const sortedSemesters = Array.from(groupedBySemester.keys()).sort((a, b) => a - b);

        // Cálculos de resumen académico (el índice incluye aprobadas y reprobadas)
        const approvedItems = voucher.subjects.filter((s) => s.finalGrade >= 10);
        const failedItems = voucher.subjects.filter((s) => s.finalGrade < 10);

        const approvedCredits = approvedItems.reduce((acc, s) => acc + s.subject.credits, 0);
        const totalAttemptedCredits = voucher.subjects.reduce((acc, s) => acc + s.subject.credits, 0);
        const weightedSum = voucher.subjects.reduce(
            (acc, s) => acc + s.finalGrade * s.subject.credits,
            0,
        );
        const weightedAverage =
            totalAttemptedCredits > 0 ? (weightedSum / totalAttemptedCredits).toFixed(2) : 'N/A';

        // Construir bloques de tablas por semestre
        const subjectsContent: Content[] = [];

        if (sortedSemesters.length === 0) {
            subjectsContent.push({
                table: {
                    widths: ['*'],
                    body: [
                        [
                            {
                                text: 'Estudiante de Nuevo Ingreso — Sin asignaturas históricas aprobadas registradas.',
                                italics: true,
                                fontSize: 9,
                                color: UMC_COLORS.slateMuted,
                                alignment: 'center',
                                fillColor: UMC_COLORS.bgCard,
                                margin: [0, 8, 0, 8],
                            },
                        ],
                    ],
                },
                layout: 'noBorders',
                margin: [0, 4, 0, 14],
            });
        } else {
            for (const semester of sortedSemesters) {
                const items = groupedBySemester.get(semester)!;

                const headerRow: TableCell[] = [
                    { text: 'CÓDIGO', bold: true, color: '#FFFFFF', fillColor: UMC_COLORS.navy, fontSize: 8 },
                    { text: 'ASIGNATURA', bold: true, color: '#FFFFFF', fillColor: UMC_COLORS.navy, fontSize: 8 },
                    { text: 'UC', bold: true, color: '#FFFFFF', fillColor: UMC_COLORS.navy, fontSize: 8, alignment: 'center' },
                    { text: 'NOTA', bold: true, color: '#FFFFFF', fillColor: UMC_COLORS.navy, fontSize: 8, alignment: 'center' },
                    { text: 'EN LETRAS', bold: true, color: '#FFFFFF', fillColor: UMC_COLORS.navy, fontSize: 8 },
                    { text: 'ESTADO', bold: true, color: '#FFFFFF', fillColor: UMC_COLORS.navy, fontSize: 8, alignment: 'center' },
                ];

                const rows: TableCell[][] = items.map((item, idx) => {
                    const fillColor = idx % 2 === 1 ? UMC_COLORS.bgZebra : '#FFFFFF';
                    const isPassed = item.finalGrade >= 10;
                    return [
                        { text: item.subject.code, bold: true, fontSize: 8, fillColor },
                        { text: item.subject.name, fontSize: 8, fillColor },
                        { text: String(item.subject.credits), fontSize: 8, alignment: 'center', fillColor },
                        {
                            text: item.finalGrade.toFixed(0).padStart(2, '0'),
                            bold: true,
                            fontSize: 8.5,
                            color: isPassed ? UMC_COLORS.navy : UMC_COLORS.danger,
                            alignment: 'center',
                            fillColor,
                        },
                        { text: gradeToWords(item.finalGrade), fontSize: 8, fillColor },
                        {
                            text: isPassed ? 'APROBADA' : 'REPROBADA',
                            bold: true,
                            fontSize: 7.5,
                            color: isPassed ? UMC_COLORS.success : UMC_COLORS.danger,
                            alignment: 'center',
                            fillColor,
                        },
                    ];
                });

                subjectsContent.push(
                    {
                        text: semesterToLabel(semester),
                        bold: true,
                        fontSize: 8.5,
                        color: UMC_COLORS.navy,
                        margin: [0, 8, 0, 4],
                    },
                    {
                        table: {
                            headerRows: 1,
                            widths: [62, '*', 26, 34, 85, 62],
                            body: [headerRow, ...rows],
                        },
                        layout: NAUTILUS_TABLE_LAYOUT,
                        margin: [0, 0, 0, 6],
                    },
                );
            }
        }

        const docDefinition: TDocumentDefinitions = {
            pageSize: 'LETTER',
            pageOrientation: 'portrait',
            pageMargins: [36, 32, 36, 36],
            content: [
                // Encabezado institucional centrado
                {
                    columns: [
                        logo ? { image: logo, width: 46 } : { text: '', width: 46 },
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
                                    text: 'NOTAS PARA EL ONBOARDING ESTUDIANTIL',
                                    bold: true,
                                    fontSize: 10,
                                    color: UMC_COLORS.gold,
                                    margin: [0, 3, 0, 0],
                                },
                                {
                                    text: `Sistema Académico Nautilus  |  Emitido: ${formatShortDate(now)}`,
                                    fontSize: 8,
                                    color: UMC_COLORS.slateMuted,
                                    margin: [0, 2, 0, 0],
                                },
                            ],
                        },
                        { text: '', width: 46 },
                    ],
                    margin: [0, 0, 0, 12],
                },

                // Ficha de datos del estudiante
                {
                    table: {
                        widths: ['*', '*'],
                        body: [
                            [
                                {
                                    text: [
                                        { text: 'Estudiante: ', bold: true, color: UMC_COLORS.navy },
                                        `${voucher.firstName} ${voucher.lastName}`,
                                    ],
                                    fontSize: 8.5,
                                    fillColor: UMC_COLORS.bgCard,
                                },
                                {
                                    text: [
                                        { text: 'Código de Estudiante: ', bold: true, color: UMC_COLORS.navy },
                                        studentCode,
                                    ],
                                    fontSize: 8.5,
                                    fillColor: UMC_COLORS.bgCard,
                                },
                            ],
                            [
                                {
                                    text: [
                                        { text: 'Cédula: ', bold: true, color: UMC_COLORS.navy },
                                        voucher.nationalId,
                                    ],
                                    fontSize: 8.5,
                                    fillColor: UMC_COLORS.bgCard,
                                },
                                {
                                    text: [
                                        { text: 'Correo Electrónico: ', bold: true, color: UMC_COLORS.navy },
                                        voucher.email,
                                    ],
                                    fontSize: 8.5,
                                    fillColor: UMC_COLORS.bgCard,
                                },
                            ],
                            [
                                {
                                    text: [
                                        { text: 'Carrera: ', bold: true, color: UMC_COLORS.navy },
                                        voucher.career.name,
                                    ],
                                    fontSize: 8.5,
                                    fillColor: UMC_COLORS.bgCard,
                                },
                                {
                                    text: [
                                        { text: 'Mención: ', bold: true, color: UMC_COLORS.navy },
                                        voucher.mention?.name ?? 'Sin mención / Tronco común',
                                    ],
                                    fontSize: 8.5,
                                    fillColor: UMC_COLORS.bgCard,
                                },
                            ],
                        ],
                    },
                    layout: {
                        hLineWidth: () => 0.5,
                        vLineWidth: () => 0.5,
                        hLineColor: () => UMC_COLORS.border,
                        vLineColor: () => UMC_COLORS.border,
                        paddingLeft: () => 8,
                        paddingRight: () => 8,
                        paddingTop: () => 5,
                        paddingBottom: () => 5,
                    },
                    margin: [0, 0, 0, 10],
                },

                // Bloque destacado del Código de Validación (SIN QR)
                {
                    table: {
                        widths: ['*'],
                        body: [
                            [
                                {
                                    stack: [
                                        {
                                            text: 'CÓDIGO DE VERIFICACIÓN PARA REGISTRO EN NAUTILUS',
                                            bold: true,
                                            fontSize: 8,
                                            color: UMC_COLORS.slateMuted,
                                            alignment: 'center',
                                        },
                                        {
                                            text: voucher.verificationCode,
                                            bold: true,
                                            fontSize: 14,
                                            color: UMC_COLORS.navy,
                                            alignment: 'center',
                                            margin: [0, 4, 0, 4],
                                        },
                                        {
                                            text: 'Este código es personal y de un solo uso. Introdúcelo en el formulario de registro junto a tu código de estudiante y correo electrónico exactamente como figuran en este documento.',
                                            fontSize: 7.5,
                                            color: UMC_COLORS.slateDark,
                                            alignment: 'center',
                                        },
                                    ],
                                    fillColor: '#EEF2FF',
                                    margin: [10, 6, 10, 6],
                                },
                            ],
                        ],
                    },
                    layout: {
                        hLineWidth: () => 1,
                        vLineWidth: () => 1,
                        hLineColor: () => UMC_COLORS.navy,
                        vLineColor: () => UMC_COLORS.navy,
                    },
                    margin: [0, 0, 0, 10],
                },

                // Tablas de materias aprobadas agrupadas por semestre
                ...subjectsContent,

                // Resumen numérico
                {
                    table: {
                        widths: ['*', '*', '*', '*'],
                        body: [
                            [
                                {
                                    text: `Aprobadas: ${approvedItems.length}`,
                                    bold: true,
                                    fontSize: 8,
                                    color: UMC_COLORS.success,
                                    alignment: 'center',
                                    fillColor: UMC_COLORS.bgCard,
                                },
                                {
                                    text: `Reprobadas: ${failedItems.length}`,
                                    bold: true,
                                    fontSize: 8,
                                    color: UMC_COLORS.danger,
                                    alignment: 'center',
                                    fillColor: UMC_COLORS.bgCard,
                                },
                                {
                                    text: `UC Aprobadas: ${approvedCredits}`,
                                    bold: true,
                                    fontSize: 8,
                                    color: UMC_COLORS.navy,
                                    alignment: 'center',
                                    fillColor: UMC_COLORS.bgCard,
                                },
                                {
                                    text: `Índice Ponderado: ${weightedAverage}`,
                                    bold: true,
                                    fontSize: 8,
                                    color: UMC_COLORS.navy,
                                    alignment: 'center',
                                    fillColor: UMC_COLORS.bgCard,
                                },
                            ],
                        ],
                    },
                    layout: {
                        hLineWidth: () => 0.5,
                        vLineWidth: () => 0.5,
                        hLineColor: () => UMC_COLORS.border,
                        vLineColor: () => UMC_COLORS.border,
                        paddingTop: () => 6,
                        paddingBottom: () => 6,
                    },
                    margin: [0, 6, 0, 18],
                },

                // Pie de emisión + espacio para Firma y Sello (unbreakable para no partirse entre hojas)
                {
                    unbreakable: true,
                    stack: [
                        {
                            text: `Documento emitido el ${longDate.day} de ${longDate.month} de ${longDate.year} como aval presencial para el proceso de registro e incorporación histórica en la plataforma Nautilus.`,
                            fontSize: 8,
                            italics: true,
                            color: UMC_COLORS.slateMuted,
                            alignment: 'center',
                            margin: [0, 0, 0, 22],
                        },
                        {
                            columns: [
                                {
                                    width: '*',
                                    alignment: 'center',
                                    margin: [10, 38, 10, 0],
                                    stack: [
                                        {
                                            canvas: [
                                                {
                                                    type: 'line',
                                                    x1: 20,
                                                    y1: 0,
                                                    x2: 200,
                                                    y2: 0,
                                                    lineWidth: 0.8,
                                                    lineColor: UMC_COLORS.slateDark,
                                                },
                                            ],
                                        },
                                        {
                                            text: `${voucher.createdBy.firstName} ${voucher.createdBy.lastName}`,
                                            bold: true,
                                            fontSize: 8.5,
                                            color: UMC_COLORS.slateDark,
                                            margin: [0, 5, 0, 0],
                                        },
                                        {
                                            text: 'Administrador / Control de Estudios',
                                            fontSize: 7.5,
                                            color: UMC_COLORS.slateMuted,
                                        },
                                    ],
                                },
                                {
                                    width: 170,
                                    table: {
                                        widths: ['*'],
                                        heights: [76],
                                        body: [
                                            [
                                                {
                                                    text: 'ESPACIO PARA SELLO OFICIAL',
                                                    fontSize: 7.5,
                                                    bold: true,
                                                    color: UMC_COLORS.slateMuted,
                                                    alignment: 'center',
                                                    margin: [0, 30, 0, 0],
                                                },
                                            ],
                                        ],
                                    },
                                    layout: {
                                        hLineWidth: () => 0.8,
                                        vLineWidth: () => 0.8,
                                        hLineColor: () => UMC_COLORS.border,
                                        vLineColor: () => UMC_COLORS.border,
                                        hLineStyle: () => ({ dash: { length: 4, space: 3 } }),
                                        vLineStyle: () => ({ dash: { length: 4, space: 3 } }),
                                    },
                                },
                            ],
                        },
                    ],
                },
            ],
        };

        const buffer = await buildPdfBuffer(docDefinition);
        return {
            buffer,
            filename: `notas_onboarding_${studentCode}.pdf`,
        };
    }
}