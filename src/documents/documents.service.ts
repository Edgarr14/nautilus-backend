import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { DocumentType, EnrollmentStatus, RecordStatus } from '@prisma/client';
import type { Content, TableCell, TDocumentDefinitions } from 'pdfmake/interfaces.js';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  buildPdfBuffer,
  formatLongDate,
  formatShortDate,
  gradeToWords,
  semesterToLabel,
  UMC_COLORS,
  NAUTILUS_TABLE_LAYOUT,
  getUmcLogoBase64,
} from './utils/pdf-helpers.js';

@Injectable()
export class DocumentsService {
  constructor(private readonly prisma: PrismaService) {}

  // Encabezado reutilizable para los 3 formatos oficiales
  private buildInstitutionalHeader(formCode: string, title: string): Content {
    const logo = getUmcLogoBase64();

    return {
      stack: [
        {
          columns: [
            logo
              ? { image: logo, width: 52, alignment: 'left' }
              : { width: 85, text: '' },
            {
              width: '*',
              text: [
                'REPÚBLICA BOLIVARIANA DE VENEZUELA\n',
                { text: 'UNIVERSIDAD NACIONAL EXPERIMENTAL MARÍTIMA DEL CARIBE\n', color: UMC_COLORS.navy },
                'SECRETARÍA GENERAL\n',
                'COORDINACIÓN DE REGISTRO ESTUDIANTIL\n',
                'UNIDAD DE PROSECUCIÓN ESTUDIANTIL',
              ],
              bold: true,
              fontSize: 8.5,
              alignment: 'center',
              lineHeight: 1.2,
              color: UMC_COLORS.slateDark,
            },
            {
              width: 85,
              stack: [
                { text: `REG-SEG-CRE-${formCode}`, bold: true, fontSize: 6.5, color: UMC_COLORS.navy },
                { text: `Formulario: ${formCode}`, fontSize: 7, color: UMC_COLORS.slateMuted },
                { text: 'Sistema Nautilus', fontSize: 7, italics: true, color: UMC_COLORS.slateMuted },
              ],
              alignment: 'right',
            },
          ],
        },
        // Línea divisoria institucional (azul marino + acento dorado)
        {
          canvas: [
            { type: 'line', x1: 0, y1: 6, x2: 515, y2: 6, lineWidth: 1.5, lineColor: UMC_COLORS.navy },
            { type: 'line', x1: 0, y1: 9, x2: 515, y2: 9, lineWidth: 0.6, lineColor: UMC_COLORS.gold },
          ],
          margin: [0, 4, 0, 12],
        },
        // Banner del título del documento
        {
          table: {
            widths: ['*'],
            body: [
              [
                {
                  text: title,
                  bold: true,
                  fontSize: 12,
                  color: '#FFFFFF',
                  fillColor: UMC_COLORS.navy,
                  alignment: 'center',
                  margin: [0, 5, 0, 5],
                },
              ],
            ],
          },
          layout: 'noBorders',
          margin: [0, 0, 0, 14],
        },
      ],
    };
  }

  private buildVerificationBlock(verificationCode: string, issuedAt: Date): Content {
    const baseUrl = (process.env.FRONTEND_URL ?? 'http://localhost:5173')
      .split(',')[0]
      .trim()
      .replace(/\/+$/, '');
    const verifyUrl = `${baseUrl}/verificar/${verificationCode}`;

    return {
      unbreakable: true,
      margin: [0, 22, 0, 0],
      table: {
        dontBreakRows: true,
        widths: [62, '*'],
        body: [
          [
            {
              qr: verifyUrl,
              fit: 56,
              foreground: UMC_COLORS.navy,
              alignment: 'center',
              margin: [2, 2, 2, 2],
            },
            {
              stack: [
                {
                  text: 'DOCUMENTO EMITIDO ELECTRÓNICAMENTE — SISTEMA NAUTILUS',
                  bold: true,
                  fontSize: 7.5,
                  color: UMC_COLORS.navy,
                },
                {
                  text: `Código de verificación: ${verificationCode}`,
                  fontSize: 8,
                  bold: true,
                  color: UMC_COLORS.slateDark,
                  margin: [0, 2, 0, 2],
                },
                {
                  text: `Fecha de emisión: ${formatShortDate(issuedAt)} • Verifique la autenticidad escaneando el código QR.`,
                  fontSize: 7,
                  color: UMC_COLORS.slateMuted,
                },
              ],
              margin: [6, 6, 4, 4],
            },
          ],
        ],
      },
      layout: {
        hLineWidth: () => 0.5,
        vLineWidth: () => 0.5,
        hLineColor: () => UMC_COLORS.border,
        vLineColor: () => UMC_COLORS.border,
        fillColor: () => UMC_COLORS.bgCard,
      },
    };
  }

  private buildStudentCard(leftLines: Content[], rightLines: Content[]): Content {
    return {
      margin: [0, 0, 0, 14],
      table: {
        widths: ['55%', '45%'],
        body: [
          [
            { stack: leftLines, fontSize: 9, lineHeight: 1.35, margin: [8, 6, 6, 6] },
            { stack: rightLines, fontSize: 9, lineHeight: 1.35, margin: [6, 6, 8, 6] },
          ],
        ],
      },
      layout: {
        hLineWidth: () => 0.6,
        vLineWidth: (i) => (i === 0 ? 3 : 0.6), // Borde izquierdo grueso en azul marino
        hLineColor: () => UMC_COLORS.border,
        vLineColor: (i) => (i === 0 ? UMC_COLORS.navy : UMC_COLORS.border),
        fillColor: () => UMC_COLORS.bgCard,
      },
    };
  }

  // 1. CONSTANCIA DE ESTUDIOS (UPE-010)
  async generateStudyCertificate(userId: string) {
    const activeTerm = await this.prisma.academicTerm.findFirst({
      where: { isActive: true },
    });
    if (!activeTerm) {
      throw new BadRequestException('No existe un período académico activo para emitir la constancia.');
    }

    const student = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      include: { career: true },
    });

    const activeEnrollments = await this.prisma.enrollment.count({
      where: {
        userId,
        status: EnrollmentStatus.ENROLLED,
        section: { academicTermId: activeTerm.id },
      },
    });

    if (activeEnrollments === 0 || !student.career) {
      throw new BadRequestException(
        'Debes tener al menos una materia inscrita en el período activo para generar la Constancia de Estudios.',
      );
    }

    const docRecord = await this.prisma.officialDocument.create({
      data: {
        userId,
        academicTermId: activeTerm.id,
        type: DocumentType.STUDY_CERTIFICATE,
      },
    });

    const now = new Date();
    const { day, month, year } = formatLongDate(now);
    const fullName = `${student.lastName} ${student.firstName}`.toUpperCase();

    const docDefinition: TDocumentDefinitions = {
      pageMargins: [48, 40, 48, 55],
      content: [
        this.buildInstitutionalHeader('UPE-010', 'CONSTANCIA DE ESTUDIOS'),
        {
          text: [
            'La Coordinación de Registro Estudiantil de la Universidad Nacional Experimental Marítima del Caribe hace constar por medio de la presente que el(la) ciudadano(a) ',
            { text: fullName, bold: true },
            ', titular de la Cédula de Identidad N.º ',
            { text: `V-${student.nationalId}`, bold: true },
            ', es estudiante Regular de esta casa de estudios, cursando el Programa de Formación de ',
            { text: student.career.name, bold: true },
            ` durante el período académico ${activeTerm.name}, comprendido desde el ${formatShortDate(activeTerm.startDate)} hasta el ${formatShortDate(activeTerm.endDate)}.`,
          ],
          alignment: 'justify',
          lineHeight: 1.5,
          margin: [0, 10, 0, 18],
        },
        {
          text: `Constancia expedida a solicitud de la parte interesada en Catia La Mar, a los ${day} días del mes de ${month} de ${year}.`,
          alignment: 'justify',
          lineHeight: 1.5,
          margin: [0, 0, 0, 55],
        },
        {
          text: '________________________________________\nCoordinación de Registro Estudiantil\nUniversidad Nacional Experimental Marítima del Caribe',
          alignment: 'center',
          bold: true,
          fontSize: 9.5,
        },
        this.buildVerificationBlock(docRecord.verificationCode, now),
      ],
      footer: {
        margin: [55, 0, 55, 20],
        columns: [
          {
            text: `Av. El Ejército, Catia La Mar, Estado La Guaira — RIF: G-20003807-1`,
            fontSize: 7.5,
            color: UMC_COLORS.navy,
            alignment: 'center',
          },
        ],
      },
    };

    const buffer = await buildPdfBuffer(docDefinition);
    return {
      buffer,
      filename: `Constancia_${student.career.code}-${student.nationalId}.pdf`,
    };
  }

  // 2. REGISTRO DE INSCRIPCIÓN (UPE-002)
  async generateEnrollmentRecord(userId: string) {
    const activeTerm = await this.prisma.academicTerm.findFirst({
      where: { isActive: true },
    });
    if (!activeTerm) {
      throw new BadRequestException('No existe un período académico activo.');
    }

    const student = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      include: { career: true },
    });

    const enrollments = await this.prisma.enrollment.findMany({
      where: {
        userId,
        status: EnrollmentStatus.ENROLLED,
        section: { academicTermId: activeTerm.id },
      },
      include: {
        section: { include: { subject: true } },
      },
      orderBy: [
        { section: { subject: { semester: 'asc' } } },
        { section: { subject: { code: 'asc' } } },
      ],
    });

    if (enrollments.length === 0 || !student.career) {
      throw new BadRequestException(
        'No tienes materias inscritas en el período académico activo.',
      );
    }

    const docRecord = await this.prisma.officialDocument.create({
      data: {
        userId,
        academicTermId: activeTerm.id,
        type: DocumentType.ENROLLMENT_RECORD,
      },
    });

    const totalCredits = enrollments.reduce((sum, e) => sum + e.section.subject.credits, 0);
    const studentCode = `${student.career.code}-${student.nationalId}`;

    const tableBody: TableCell[][] = [
      [
        { text: 'Semestre', bold: true, alignment: 'center', color: '#FFFFFF', fillColor: UMC_COLORS.navy },
        { text: 'Unidad Curricular', bold: true, color: '#FFFFFF', fillColor: UMC_COLORS.navy },
        { text: 'Sección', bold: true, alignment: 'center', color: '#FFFFFF', fillColor: UMC_COLORS.navy },
        { text: 'Créditos', bold: true, alignment: 'center', color: '#FFFFFF', fillColor: UMC_COLORS.navy },
      ],
      ...enrollments.map((e, idx): TableCell[] => [
        {
          text: String(e.section.subject.semester).padStart(2, '0'),
          alignment: 'center',
          fillColor: idx % 2 === 1 ? UMC_COLORS.bgZebra : undefined,
        },
        {
          text: `${e.section.subject.code} - ${e.section.subject.name}`,
          fillColor: idx % 2 === 1 ? UMC_COLORS.bgZebra : undefined,
        },
        {
          text: e.section.code,
          alignment: 'center',
          fillColor: idx % 2 === 1 ? UMC_COLORS.bgZebra : undefined,
        },
        {
          text: e.section.subject.credits.toFixed(1),
          alignment: 'center',
          fillColor: idx % 2 === 1 ? UMC_COLORS.bgZebra : undefined,
        },
      ]),
      [
        { text: '', border: [false, true, false, false] },
        { text: '', border: [false, true, false, false] },
        { text: 'Total Créditos:', bold: true, alignment: 'right' },
        { text: totalCredits.toFixed(1), bold: true, alignment: 'center' },
      ],
    ];

    const docDefinition: TDocumentDefinitions = {
      pageMargins: [45, 45, 45, 60],
      content: [
        this.buildInstitutionalHeader('UPE-002', 'REGISTRO DE INSCRIPCIÓN'),
        this.buildStudentCard(
          [
            { text: 'Nombre: ', bold: true },
            `${student.lastName}, ${student.firstName}\n`,
            { text: 'Cédula de Identidad: ', bold: true },
            `V-${student.nationalId}\n`,
            { text: 'Código de Estudiante: ', bold: true },
            `${studentCode}`,
          ],
          [
            { text: 'Programa de Formación: ', bold: true },
            `${student.career.name}\n`,
            { text: 'Período Académico: ', bold: true },
            `${activeTerm.name}\n`,
            { text: 'Año: ', bold: true },
            `${activeTerm.startDate.getFullYear()}`,
          ],
        ),
        {
          table: {
            headerRows: 1,
            widths: [60, '*', 65, 65],
            body: tableBody,
          },
          layout: NAUTILUS_TABLE_LAYOUT,
        },
        {
          text: '\n\n\n________________________________________\n(Sello) Coordinación de Registro Estudiantil',
          alignment: 'center',
          fontSize: 9,
          margin: [0, 25, 0, 0],
        },
        this.buildVerificationBlock(docRecord.verificationCode, new Date()),
      ],
      footer: {
        margin: [45, 0, 45, 20],
        columns: [
          {
            text: `Av. El Ejército, Catia La Mar, Estado La Guaira — RIF: G-20003807-1`,
            fontSize: 7.5,
            color: UMC_COLORS.navy,
            alignment: 'center',
          },
        ],
      },
    };

    const buffer = await buildPdfBuffer(docDefinition);
    return {
      buffer,
      filename: `Inscripcion_${studentCode}_${activeTerm.name}.pdf`,
    };
  }

  // 3. CONSTANCIA DE CALIFICACIONES (UPE-011)
  async generateGradeTranscript(userId: string) {
    const student = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      include: { career: true, mention: true },
    });

    if (!student.career) {
      throw new BadRequestException('El estudiante no tiene una carrera asignada.');
    }

    const records = await this.prisma.academicRecord.findMany({
      where: {
        userId,
        status: { in: [RecordStatus.PASSED, RecordStatus.FAILED] },
      },
      include: {
        subject: true,
        academicTerm: true,
      },
      orderBy: [
        { subject: { semester: 'asc' } },
        { subject: { name: 'asc' } },
        { academicTerm: { startDate: 'asc' } },
      ],
    });

    if (records.length === 0) {
      throw new BadRequestException(
        'No posees calificaciones cerradas (aprobadas o reprobadas) para generar el historial.',
      );
    }

    // Usar semestre activo o fallback a HISTORICO para registrar auditoría
    const termForAudit =
      (await this.prisma.academicTerm.findFirst({ where: { isActive: true } })) ??
      (await this.prisma.academicTerm.findUniqueOrThrow({ where: { name: 'HISTORICO' } }));

    const docRecord = await this.prisma.officialDocument.create({
      data: {
        userId,
        academicTermId: termForAudit.id,
        type: DocumentType.GRADE_TRANSCRIPT,
      },
    });

    // Agrupar por semestre
    const grouped = new Map<number, typeof records>();
    for (const rec of records) {
      const sem = rec.subject.semester;
      if (!grouped.has(sem)) grouped.set(sem, []);
      grouped.get(sem)!.push(rec);
    }

    // Construir tabla multipágina
    const tableBody: any[] = [
      [
        { text: 'Asignatura', bold: true, fillColor: UMC_COLORS.navy, color: '#FFFFFF' },
        { text: 'UC', bold: true, alignment: 'center', fillColor: UMC_COLORS.navy, color: '#FFFFFF' },
        { text: 'Calificación', bold: true, alignment: 'center', fillColor: UMC_COLORS.navy, color: '#FFFFFF' },
        { text: 'Núm.', bold: true, alignment: 'center', fillColor: UMC_COLORS.navy, color: '#FFFFFF' },
        { text: 'Período', bold: true, alignment: 'center', fillColor: UMC_COLORS.navy, color: '#FFFFFF' },
        { text: 'Estatus', bold: true, alignment: 'center', fillColor: UMC_COLORS.navy, color: '#FFFFFF' },
      ],
    ];
    const countedSubjectIds = new Set<number>();
    let attemptedCredits = 0;
    let passedCredits = 0;
    let weightedSum = 0;
    let gradedCredits = 0;

    for (const [semester, semRecords] of grouped.entries()) {
      tableBody.push([
        {
          text: semesterToLabel(semester),
          bold: true,
          colSpan: 6,
          fillColor: '#E2E8F0',
          color: UMC_COLORS.navy,
          fontSize: 9,
        },
        {},
        {},
        {},
        {},
        {},
      ]);

      for (const rec of semRecords) {
        if (!countedSubjectIds.has(rec.subjectId)) {
          countedSubjectIds.add(rec.subjectId);
          attemptedCredits += rec.subject.credits;
        }

        // Solo las materias APROBADAS suman a UC aprobadas y al Índice (IRA)
        if (rec.status === RecordStatus.PASSED) {
          passedCredits += rec.subject.credits;

          if (rec.finalGrade !== null) {
            weightedSum += rec.finalGrade * rec.subject.credits;
            gradedCredits += rec.subject.credits;
          }
        }

        tableBody.push([
          { text: rec.subject.name, fontSize: 8.5 },
          { text: String(rec.subject.credits), alignment: 'center', fontSize: 8.5 },
          { text: gradeToWords(rec.finalGrade), alignment: 'center', fontSize: 8.5 },
          { text: rec.finalGrade !== null ? String(rec.finalGrade) : '—', alignment: 'center', fontSize: 8.5 },
          { text: rec.academicTerm.name, alignment: 'center', fontSize: 8.5 },
          {
            text: rec.status === RecordStatus.PASSED ? 'APROBADA' : 'REPROBADA',
            alignment: 'center',
            fontSize: 8.5,
            bold: true,
            color: rec.status === RecordStatus.PASSED ? UMC_COLORS.success : UMC_COLORS.danger,
          },
        ]);
      }
    }

    const ira = gradedCredits > 0 ? (weightedSum / gradedCredits).toFixed(2).replace('.', ',') : 'N/A';
    const studentCode = `${student.career.code}-${student.nationalId}`;
    const now = new Date();
    const { day, month, year } = formatLongDate(now);

    const docDefinition: TDocumentDefinitions = {
      pageMargins: [40, 40, 40, 65],
      content: [
        this.buildInstitutionalHeader('UPE-011', 'CONSTANCIA DE CALIFICACIONES'),
        this.buildStudentCard(
          [
            { text: 'Apellidos y Nombres: ', bold: true },
            `${student.lastName.toUpperCase()} ${student.firstName}\n`,
            { text: 'Cédula de Identidad: ', bold: true },
            `V-${student.nationalId}\n`,
            { text: 'Código de Estudiante: ', bold: true },
            `${studentCode}`,
          ],
          [
            { text: 'Programa de Formación: ', bold: true },
            `${student.career.name}\n`,
            { text: 'Mención: ', bold: true },
            `${student.mention?.name ?? 'Sin mención asignada'}`,
          ],
        ),
        {
          text: 'Calificaciones obtenidas en la escala del uno (01) al veinte (20), siendo doce (12) la calificación mínima aprobatoria:',
          fontSize: 9,
          margin: [0, 0, 0, 8],
        },
        {
          table: {
            headerRows: 1,
            widths: ['*', 26, 65, 32, 62, 65],
            body: tableBody,
          },
          layout: NAUTILUS_TABLE_LAYOUT,
        },
        {
          margin: [0, 14, 0, 12],
          table: {
            widths: ['*', 70],
            body: [
              [
                { text: 'Unidades de Créditos Cursadas:', bold: true, fontSize: 9 },
                { text: String(attemptedCredits), alignment: 'right', fontSize: 9 },
              ],
              [
                { text: 'Unidades de Créditos Aprobadas:', bold: true, fontSize: 9 },
                { text: String(passedCredits), alignment: 'right', fontSize: 9 },
              ],
              [
                { text: 'Índice de Rendimiento Académico Acumulado:', bold: true, fontSize: 9 },
                { text: ira, alignment: 'right', bold: true, fontSize: 9 },
              ],
            ],
          },
          layout: 'noBorders',
        },
        {
          unbreakable: true,
          stack: [
            {
              text: `Expedida en Catia La Mar, a los ${day} días del mes de ${month} de ${year}.`,
              fontSize: 9,
              margin: [0, 6, 0, 24],
            },
            {
              text: '________________________________________\nCoordinación de Registro Estudiantil',
              alignment: 'center',
              bold: true,
              fontSize: 9,
            },
            this.buildVerificationBlock(docRecord.verificationCode, now),
          ],
        },
      ],
      footer: (currentPage, pageCount) => ({
        margin: [40, 20, 40, 15],
        columns: [
          {
            text: `Av. El Ejército, Catia La Mar, Estado La Guaira — RIF: G-20003807-1`,
            fontSize: 7.5,
            color: UMC_COLORS.navy,
            alignment: 'center',
          },
        ],
      }),
    };

    const buffer = await buildPdfBuffer(docDefinition);
    return {
      buffer,
      filename: `Notas_${studentCode}.pdf`,
    };
  }

  // 4. VERIFICACIÓN PÚBLICA POR CÓDIGO
  async verifyDocument(verificationCode: string) {
    const doc = await this.prisma.officialDocument.findUnique({
      where: { verificationCode },
      include: {
        user: {
          select: {
            firstName: true,
            lastName: true,
            nationalId: true,
            career: { select: { code: true, name: true } },
          },
        },
        academicTerm: { select: { name: true } },
      },
    });

    if (!doc) {
      throw new NotFoundException('Código de verificación inválido o documento no encontrado.');
    }

    return {
      valid: true,
      verificationCode: doc.verificationCode,
      type: doc.type,
      generatedAt: doc.generatedAt,
      academicTerm: doc.academicTerm.name,
      student: {
        fullName: `${doc.user.lastName}, ${doc.user.firstName}`,
        nationalId: doc.user.nationalId,
        career: doc.user.career,
      },
    };
  }
}
