import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { JwtService } from '@nestjs/jwt';
import { RegisterDto } from './dto/register.dto.js';
import * as bcrypt from 'bcrypt';
import { LoginDto } from './dto/login.dto.js';

@Injectable()
export class AuthService {

    constructor(private readonly prisma: PrismaService, private readonly jwtService: JwtService) {}

    async registerUser(userData: RegisterDto){
        const [careerCode,nationalId]= userData.studentCode.split("-")
        const {id: careerId} = await this.prisma.career.findUniqueOrThrow({where:{code: careerCode},select:{id: true}})
        const passwordHash = await bcrypt.hash(userData.password,10);

        const user = await this.prisma.user.create({data:{
            nationalId: nationalId,
            email: userData.email,
            phoneNumber: userData.phoneNumber,
            passwordHash: passwordHash,
            firstName: userData.firstName,
            lastName: userData.lastName,
            birthDate: userData.birthDate,
            careerId: careerId
        }, omit:{
            passwordHash:true
        }})

        const payload = {sub: user.id, role: user.role, email: user.email};
        const accessToken = await this.jwtService.signAsync(payload)

        return {user,accessToken}
    }

    async loginUser(loginData: LoginDto){
        const [careerCode,nationalId]= loginData.studentCode.split("-")

        const user = await this.prisma.user.findUnique({
            where:{
                nationalId: nationalId
            },
            include:{
                career: true
            }
        })
        
        if(!user || user.career?.code !== careerCode || !(await bcrypt.compare(loginData.password,user.passwordHash))){
            throw new UnauthorizedException('Credenciales inválidas')
        }

        const payload = {sub: user.id, role: user.role, email: user.email};
        const accessToken = await this.jwtService.signAsync(payload)
        const {passwordHash, ...userWithoutPassword} = user
        
        return {userWithoutPassword,accessToken}
    }

}
