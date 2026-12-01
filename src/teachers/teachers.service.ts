import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateTeacherDto } from './dto/create-teacher.dto.js';
import * as bcrypt from 'bcrypt';
import { Role } from '@prisma/client';
import { UpdateTeacherDto } from './dto/update-teacher.dto.js';

@Injectable()
export class TeachersService {
    constructor(private readonly prisma: PrismaService) {}

    async create(dto: CreateTeacherDto) {
        const {password, ...rest} = dto
        const rawPassword = password || rest.nationalId + rest.firstName.trim()[0].toUpperCase() + rest.lastName.trim()[0].toUpperCase()
        const passwordHash = await bcrypt.hash(rawPassword,10);

        const teacher = await this.prisma.user.create({
            data: {
                passwordHash,
                role: Role.TEACHER,
                ...rest
            },
            omit: { passwordHash:true }
        })

        return teacher;
    }

    async findAll() {
        return await this.prisma.user.findMany({
             where: {role: Role.TEACHER},
             omit: {passwordHash: true},
             orderBy: {lastName: 'asc'},
             include: {
                 _count: {select: { sections: true}}
             }
        })
    }

    async findOne(id: string){
        return await this.prisma.user.findFirstOrThrow({
            where: {id, role: Role.TEACHER},
            omit: {passwordHash: true},
            include: {sections: {
                include: {subject: true, academicTerm: true}
            }}
        })
    }

    async update(id:string, dto: UpdateTeacherDto) {
        const teacher = await this.prisma.user.findFirstOrThrow({
            where: {id, role:Role.TEACHER}
        })

        const { password, ...rest} = dto
        
        const passwordHash = password ? await bcrypt.hash(password,10) : undefined

        return await this.prisma.user.update({
            where: {id},
            data:{
                passwordHash,
                ...rest
            },
            omit: {passwordHash: true}
        })
    }

    async remove(id: string) {  
        const teacher = await this.prisma.user.findFirstOrThrow({
            where: {id, role: Role.TEACHER}
        })

        return await this.prisma.user.delete({where: {id},omit:{passwordHash: true}})
    }
}
