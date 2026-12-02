import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateSectionDto } from './dto/create-section.dto.js';
import { DayOfWeek, Role } from '@prisma/client';
import { UpdateSectionDto } from './dto/update-section.dto.js';
import ExcelJS from 'exceljs';

const DAY_MAP: Record<string, DayOfWeek> = {
  LUNES: DayOfWeek.MONDAY,
  MONDAY: DayOfWeek.MONDAY,
  MARTES: DayOfWeek.TUESDAY,
  TUESDAY: DayOfWeek.TUESDAY,
  MIERCOLES: DayOfWeek.WEDNESDAY,
  WEDNESDAY: DayOfWeek.WEDNESDAY,
  JUEVES: DayOfWeek.THURSDAY,
  THURSDAY: DayOfWeek.THURSDAY,
  VIERNES: DayOfWeek.FRIDAY,
  FRIDAY: DayOfWeek.FRIDAY,
  SABADO: DayOfWeek.SATURDAY,
  SATURDAY: DayOfWeek.SATURDAY,
};

@Injectable()
export class SectionsService {
    constructor(private readonly prisma: PrismaService){}

    async create(dto: CreateSectionDto){
        await this.prisma.academicTerm.findFirstOrThrow({where: {id: dto.academicTermId,name:{not: "HISTORICO"}}})

        await this.prisma.subject.findUniqueOrThrow({where:{id: dto.subjectId}})

        if(dto.userId){
            await this.prisma.user.findFirstOrThrow({where:{id: dto.userId, role: Role.TEACHER}})
        }

        dto.scheduleBlocks.forEach((block) => {
            if(block.startTime >= block.endTime){
                throw new BadRequestException('La hora de fin debe ser posterior a la hora de inicio.')
            }
        })

        return this.prisma.section.create({
            data:{
                code: dto.code.toUpperCase(),
                subjectId: dto.subjectId,
                academicTermId: dto.academicTermId,
                userId: dto.userId,
                capacity: dto.capacity,
                colorHex: dto.colorHex,
                scheduleBlocks: {
                    create: dto.scheduleBlocks
                }
            },
            include: {
                subject: true,
                user: {select: {id:true, firstName: true, lastName: true, nationalId: true}},
                scheduleBlocks: true
            }
        })
        
    }

    async findAll(filters: { academicTermId?: number; careerCode?: string; subjectId?: number}){
        return this.prisma.section.findMany({
            where:{
                academicTermId: filters.academicTermId,
                subjectId: filters.subjectId,
                subject: filters.careerCode ? {career: {code: filters.careerCode.toUpperCase()}} : undefined
            },
            include:{
                subject:{
                    include:{
                        career: true
                    }
                },
                user:{
                    select: {id:true, firstName: true, lastName: true, nationalId: true}
                },
                scheduleBlocks: true,
                _count: {
                    select: { enrollments:true}
                }
            }
        })
    }

    async update(id: number, dto:UpdateSectionDto){
        if(dto.userId){
            await this.prisma.user.findFirstOrThrow({where: {id:dto.userId, role: Role.TEACHER}})
        }

        const {scheduleBlocks, ...rest} = dto;

        if(scheduleBlocks){
            scheduleBlocks.forEach((block) => {
                if(block.startTime >= block.endTime){
                    throw new BadRequestException('La hora de fin debe ser posterior a la hora de inicio.')
                }
            })

            return await this.prisma.$transaction(async (tx) =>{
                await tx.scheduleBlock.deleteMany({where: {sectionId: id}})

                return await tx.section.update({
                    where: {id},
                    data:{
                        ...rest,
                        scheduleBlocks: {create: scheduleBlocks},
                        code: rest.code?.toUpperCase(),
                    },
                    include:{
                        subject:{
                            include:{
                                career: true
                            }
                        },
                        user:{
                            select: {id:true, firstName: true, lastName: true, nationalId: true}
                        },
                        scheduleBlocks: true,
                        _count: {
                            select: { enrollments:true}
                        }
                    }
                })
            })
        }

        return await this.prisma.section.update({
            where: {id},
            data: {
                ...rest,
                code: rest.code?.toUpperCase()
            },
            include:{
                subject:{
                    include:{
                        career: true
                    }
                },
                user:{
                    select: {id:true, firstName: true, lastName: true, nationalId: true}
                },
                scheduleBlocks: true,
                _count: {
                    select: { enrollments:true}
                }
            }
        })
    }

    async remove(id:number){
        return this.prisma.section.delete({where: {id}})
    }

    async generateImportTemplate(): Promise<Buffer> {
        const workbook = new ExcelJS.Workbook();
        const sheet = workbook.addWorksheet('Horarios');

        sheet.columns = [
            { header: 'careerCode', key: 'careerCode', width: 15 },
            { header: 'subjectCode', key: 'subjectCode', width: 15 },
            { header: 'sectionCode', key: 'sectionCode', width: 15 },
            { header: 'dayOfWeek', key: 'dayOfWeek', width: 15 },
            { header: 'startTime', key: 'startTime', width: 12 },
            { header: 'endTime', key: 'endTime', width: 12 },
            { header: 'classroom', key: 'classroom', width: 18 },
            { header: 'capacity', key: 'capacity', width: 12 },
            { header: 'teacherNationalId', key: 'teacherNationalId', width: 20 },
        ];

        // Fila de ejemplo
        sheet.addRow({
            careerCode: 'INGINF',
            subjectCode: 'CAL-114',
            sectionCode: 'A',
            dayOfWeek: 'LUNES',
            startTime: '08:45',
            endTime: '10:15',
            classroom: 'Aula 3',
            capacity: 40,
            teacherNationalId: '',
        });

        const arrayBuffer = await workbook.xlsx.writeBuffer();
        return Buffer.from(arrayBuffer);
    }

    async importFromExcel(academicTermId: number, fileBuffer: Buffer) {
        // 1. Validar que el semestre exista y no sea HISTORICO
        await this.prisma.academicTerm.findFirstOrThrow({
            where: { id: academicTermId, name: { not: 'HISTORICO' } },
        });

        const workbook = new ExcelJS.Workbook();
        await workbook.xlsx.load(fileBuffer as any);
        const sheet = workbook.worksheets[0];

        if (!sheet) {
            throw new BadRequestException('El archivo Excel no contiene hojas válidas.');
        }

        // 2. Precargar materias y docentes para validar sin hacer N+1 queries
        const [subjects, teachers] = await Promise.all([
            this.prisma.subject.findMany({ include: { career: true } }),
            this.prisma.user.findMany({
            where: { role: Role.TEACHER },
            select: { id: true, nationalId: true },
            }),
        ]);

        const subjectMap = new Map(
            subjects.map((s) => [`${s.career.code.toUpperCase()}::${s.code.toUpperCase()}`, s.id]),
        );
        const teacherMap = new Map(teachers.map((t) => [t.nationalId, t.id]));

        const errors: string[] = [];
        const groupedSections = new Map<
            string,
            {
            subjectId: number;
            code: string;
            capacity: number;
            userId?: string;
            blocks: { dayOfWeek: DayOfWeek; startTime: string; endTime: string; classroom: string }[];
            }
        >();

        const timeRegex = /^([01]\d|2[0-3]):([0-5]\d)$/;

        // 3. Leer fila por fila (saltando el encabezado en fila 1)
        sheet.eachRow((row, rowNumber) => {
            if (rowNumber === 1) return;

            const getCellText = (col: number) => String(row.getCell(col).text || '').trim();

            const careerCode = getCellText(1).toUpperCase();
            const subjectCode = getCellText(2).toUpperCase();
            const sectionCode = getCellText(3).toUpperCase();
            const rawDay = getCellText(4)
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .toUpperCase();
            const startTime = getCellText(5);
            const endTime = getCellText(6);
            const rawClassroom = getCellText(7);
            const rawCapacity = getCellText(8);
            const teacherNationalId = getCellText(9);

            // Ignorar filas completamente vacías
            if (!careerCode && !subjectCode && !sectionCode) return;

            const subjectId = subjectMap.get(`${careerCode}::${subjectCode}`);
            if (!subjectId) {
            errors.push(`Fila ${rowNumber}: La materia ${subjectCode} no existe en la carrera ${careerCode}.`);
            return;
            }

            const dayOfWeek = DAY_MAP[rawDay];
            if (!dayOfWeek) {
            errors.push(`Fila ${rowNumber}: Día inválido "${rawDay}".`);
            return;
            }

            if (!timeRegex.test(startTime) || !timeRegex.test(endTime) || startTime >= endTime) {
            errors.push(`Fila ${rowNumber}: Rango horario inválido (${startTime} - ${endTime}).`);
            return;
            }

            let userId: string | undefined;
            if (teacherNationalId) {
            userId = teacherMap.get(teacherNationalId);
            if (!userId) {
                errors.push(`Fila ${rowNumber}: No existe un profesor con cédula ${teacherNationalId}.`);
                return;
            }
            }

            // Normalizar Aula 0 -> Virtual
            const classroom =
            !rawClassroom || rawClassroom === '0' || rawClassroom.toUpperCase() === 'AULA 0'
                ? 'Virtual'
                : rawClassroom;

            const capacity = rawCapacity ? Number(rawCapacity) : 40;
            const key = `${subjectId}::${sectionCode}`;

            if (!groupedSections.has(key)) {
            groupedSections.set(key, {
                subjectId,
                code: sectionCode,
                capacity: Number.isNaN(capacity) || capacity < 1 ? 40 : capacity,
                userId,
                blocks: [],
            });
            }

            groupedSections.get(key)!.blocks.push({
            dayOfWeek,
            startTime,
            endTime,
            classroom,
            });
        });

        if (errors.length > 0) {
            throw new BadRequestException({
            message: 'El archivo contiene errores de validación. No se importó ningún registro.',
            errors,
            });
        }

        if (groupedSections.size === 0) {
            throw new BadRequestException('El archivo no contiene filas con horarios para importar.');
        }

        // 4. Guardado atómico en PostgreSQL (upsert + reemplazo de bloques)
        let totalBlocks = 0;

        await this.prisma.$transaction(async (tx) => {
            for (const sec of groupedSections.values()) {
            const section = await tx.section.upsert({
                where: {
                subjectId_academicTermId_code: {
                    subjectId: sec.subjectId,
                    academicTermId,
                    code: sec.code,
                },
                },
                update: {
                capacity: sec.capacity,
                ...(sec.userId ? { userId: sec.userId } : {}),
                },
                create: {
                subjectId: sec.subjectId,
                academicTermId,
                code: sec.code,
                capacity: sec.capacity,
                userId: sec.userId,
                },
            });

            await tx.scheduleBlock.deleteMany({ where: { sectionId: section.id } });
            await tx.scheduleBlock.createMany({
                data: sec.blocks.map((b) => ({ ...b, sectionId: section.id })),
            });

            totalBlocks += sec.blocks.length;
            }
        });

        return {
            message: 'Horarios importados exitosamente',
            sectionsProcessed: groupedSections.size,
            scheduleBlocksCreated: totalBlocks,
        };
    }
}
