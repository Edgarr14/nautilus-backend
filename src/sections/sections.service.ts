import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateSectionDto } from './dto/create-section.dto.js';
import { Role } from '@prisma/client';
import { UpdateSectionDto } from './dto/update-section.dto.js';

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
}
