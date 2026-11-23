import { BadRequestException, Injectable, UnauthorizedException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { JwtService } from '@nestjs/jwt';
import { RegisterDto } from './dto/register.dto.js';
import * as bcrypt from 'bcrypt';
import { LoginDto } from './dto/login.dto.js';
import { RecordStatus, Role } from '@prisma/client';

@Injectable()
export class AuthService {

    constructor(private readonly prisma: PrismaService, private readonly jwtService: JwtService) {}

    async registerUser(userData: RegisterDto){
        const [careerCode,nationalId]= userData.studentCode.split("-")
        
        const passwordHash = await bcrypt.hash(userData.password,10);

        const user = await this.prisma.$transaction(async(tx) =>{
            const {id: careerId} = await tx.career.findUniqueOrThrow({where:{code: careerCode},select:{id: true}})

            if(userData.mentionId){
                await tx.mention.findFirstOrThrow({where:{id: userData.mentionId,careerId}})
            }

            const newUser = await tx.user.create({data:{
                nationalId,
                email: userData.email,
                phoneNumber: userData.phoneNumber,
                passwordHash,
                firstName: userData.firstName,
                lastName: userData.lastName,
                birthDate: userData.birthDate,
                careerId,
                mentionId: userData.mentionId
            }, omit:{
                passwordHash:true
            }})

            if(newUser && userData.approvedSubjectsIds && userData.approvedSubjectsIds.length > 0){
                const {id: historicTermId} = await tx.academicTerm.findUniqueOrThrow({where:{name:"HISTORICO"},select:{id:true}})

                const approvedSubjects = await tx.subject.findMany({where:{careerId, id:{in: userData.approvedSubjectsIds}},select:{id:true}})

                if(userData.approvedSubjectsIds.length !== approvedSubjects.length){
                    throw new BadRequestException('Una o más materias seleccionadas no pertenecen a esta carrera');
                }

                const onboardingData = approvedSubjects.map((subject) => ({userId: newUser.id, subjectId: subject.id, academicTermId: historicTermId, status: RecordStatus.PASSED}))

                await tx.academicRecord.createMany({data: onboardingData,skipDuplicates:true})

            }

            return newUser;
        })


        const payload = {sub: user.id, role: user.role, email: user.email};
        const accessToken = await this.jwtService.signAsync(payload)

        return {user,accessToken}
    }

    async loginUser(loginData: LoginDto){
        const [careerCode,nationalId]= loginData.studentCode.split("-")

        const user = await this.prisma.user.findUnique({where:{nationalId},include:{career: true}})
        
        if((!user || !(await bcrypt.compare(loginData.password,user.passwordHash))))
        {
            throw new UnauthorizedException('Credenciales inválidas')
        }

        const isValidPrefix = 
            (user.role === Role.ADMIN && careerCode === 'ADMIN') ||
            (user.role === Role.TEACHER && careerCode === 'PROF') ||
            (user.role === Role.STUDENT && user.career?.code === careerCode);

        if (!isValidPrefix) {
            throw new UnauthorizedException('Credenciales inválidas')
        }

        const payload = {sub: user.id, role: user.role, email: user.email};
        const accessToken = await this.jwtService.signAsync(payload)
        const {passwordHash, ...userWithoutPassword} = user
        
        return {user: userWithoutPassword,accessToken}
    }

    async getProfile(userId: string){
        return this.prisma.user.findUniqueOrThrow({where:{id:userId},include:{mention:true, career:true,academicRecords:{include:{subject:true}}}, omit: {passwordHash: true}})
    }

}
