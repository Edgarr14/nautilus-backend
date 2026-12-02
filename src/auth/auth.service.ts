import { BadRequestException, ConflictException, Injectable, UnauthorizedException } from '@nestjs/common';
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
        const normalizedEmail = userData.email.trim().toLowerCase();
        const normalizedCode = userData.verificationCode.trim();
        
        const passwordHash = await bcrypt.hash(userData.password,10);

        const user = await this.prisma.$transaction(async(tx) =>{
            // 1. Buscar el voucher con su carrera y materias validadas
            const voucher = await tx.onboardingVoucher.findUnique({
                where: { verificationCode: normalizedCode },
                include: {
                    career: { select: { id: true, code: true } },
                    subjects: {
                        select: { subjectId: true, finalGrade: true },
                    },
                },
            });

            if (!voucher) throw new BadRequestException('Código de verificación inválido.');

            if (voucher.isUsed) throw new BadRequestException('Este código de verificación ya fue utilizado.');
            

            // 2. Validar que el código de estudiante (carrera + cédula) y el correo coincidan
            const matchesStudentCode = voucher.career.code === careerCode && voucher.nationalId === nationalId;
            const matchesEmail = voucher.email.toLowerCase() === normalizedEmail;

            if (!matchesStudentCode || !matchesEmail) throw new BadRequestException('El código de estudiante o el correo no coinciden con el comprobante de validación.');

            // 3. Verificar que no exista ya un usuario con esa cédula o correo
            const existingUser = await tx.user.findFirst({
                where: {
                    OR: [{ nationalId }, { email: normalizedEmail }],
                },
                select: { id: true },
            });

            if (existingUser) throw new ConflictException('Ya existe una cuenta registrada con esta cédula o correo.');

            // 4. Crear el usuario con la carrera y mención del voucher
            const newUser = await tx.user.create({
                data: {
                    nationalId,
                    email: normalizedEmail,
                    phoneNumber: userData.phoneNumber.trim(),
                    passwordHash,
                    firstName: userData.firstName?.trim() || voucher.firstName,
                    lastName: userData.lastName?.trim() || voucher.lastName,
                    birthDate: userData.birthDate,
                    careerId: voucher.careerId,
                    mentionId: voucher.mentionId,
                },
                omit: {
                    passwordHash: true,
                },
            });

            // 5. Cargar el historial académico con aprobadas y reprobadas
            if (voucher.subjects.length > 0) {
                const { id: historicTermId } = await tx.academicTerm.findUniqueOrThrow({
                    where: { name: 'HISTORICO' },
                    select: { id: true },
                });

                const attemptCounter = new Map<number, number>();
                const onboardingData = voucher.subjects.map((item) => {
                    const nextAttempt = (attemptCounter.get(item.subjectId) ?? 0) + 1;
                    attemptCounter.set(item.subjectId, nextAttempt);

                    return {
                        userId: newUser.id,
                        subjectId: item.subjectId,
                        academicTermId: historicTermId,
                        attempt: nextAttempt,
                        finalGrade: item.finalGrade,
                        status:
                            item.finalGrade >= 10
                                ? RecordStatus.PASSED
                                : RecordStatus.FAILED,
                    };
                });

                await tx.academicRecord.createMany({
                    data: onboardingData,
                });
            }

            // 6. Marcar el voucher como utilizado para impedir reutilización
            await tx.onboardingVoucher.update({
                where: { id: voucher.id },
                data: {
                    isUsed: true,
                    usedAt: new Date(),
                },
            });

            return newUser;
        })


        const payload = {sub: user.id, role: user.role, email: user.email};
        const accessToken = await this.jwtService.signAsync(payload)

        return {user,accessToken}
    }

    async loginUser(loginData: LoginDto){
        const [careerCode,nationalId]= loginData.studentCode.split("-")

        const user = await this.prisma.user.findUnique({where:{nationalId},include:{career: true}})
        
        if((!user || !(await bcrypt.compare(loginData.password,user.passwordHash)))) throw new UnauthorizedException('Credenciales inválidas')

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
