import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateAcademicTermDto } from './dto/create-academic-term.dto.js';
import { UpdateAcademicTermDto } from './dto/update-academic-term.dto.js';

@Injectable()
export class AcademicTermsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateAcademicTermDto) {
    if (dto.endDate <= dto.startDate) {
      throw new BadRequestException(
        'La fecha de fin de semestre debe ser posterior a la fecha de inicio de semestre',
      );
    }

    if (
      dto.enrollmentStartDate &&
      dto.enrollmentEndDate &&
      dto.enrollmentEndDate <= dto.enrollmentStartDate
    ) {
      throw new BadRequestException(
        'La fecha de fin de inscripciones debe ser posterior a la fecha de inicio de inscripciones',
      );
    }

    const term = await this.prisma.academicTerm.create({
      data: {
        isActive: false,
        ...dto,
      },
    });

    return term;
  }

  async update(id: number, dto: UpdateAcademicTermDto) {
    const existing = await this.isNotHistoricoValidation(id);

    const nextStart = dto.startDate ?? existing.startDate;
    const nextEnd = dto.endDate ?? existing.endDate;
    if (nextEnd <= nextStart) {
      throw new BadRequestException(
        'La fecha de fin de semestre debe ser posterior a la fecha de inicio de semestre',
      );
    }

    const nextEnrollmentStart = dto.enrollmentStartDate ?? existing.enrollmentStartDate;
    const nextEnrollmentEnd = dto.enrollmentEndDate ?? existing.enrollmentEndDate;
    if (
      nextEnrollmentStart &&
      nextEnrollmentEnd &&
      nextEnrollmentEnd <= nextEnrollmentStart
    ) {
      throw new BadRequestException(
        'La fecha de fin de inscripciones debe ser posterior a la fecha de inicio de inscripciones',
      );
    }

    return await this.prisma.academicTerm.update({ where: { id }, data: dto });
  }

  async activate(id: number) {
    await this.isNotHistoricoValidation(id);

    return this.prisma.$transaction(async (tx) => {
      await tx.academicTerm.updateMany({
        where: { isActive: true },
        data: { isActive: false },
      });

      return await tx.academicTerm.update({
        where: { id },
        data: { isActive: true },
      });
    });
  }

  async findAll() {
    return await this.prisma.academicTerm.findMany({
      where: { name: { not: 'HISTORICO' } },
      orderBy: { startDate: 'desc' },
    });
  }

  async findActive() {
    return (await this.prisma.academicTerm.findFirst({ where: { isActive: true } })) || null;
  }

  protected async isNotHistoricoValidation(id: number) {
    const term = await this.prisma.academicTerm.findUniqueOrThrow({ where: { id } });

    if (term.name === 'HISTORICO') {
      throw new BadRequestException('No se puede modificar el semestre historico');
    }

    return term;
  }
}
