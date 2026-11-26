import { Body, Controller, Delete, Get, Param, ParseIntPipe, Post, Req, UseGuards } from '@nestjs/common';
import { EnrollmentsService } from './enrollments.service.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { Role } from '@prisma/client';
import type { Request } from 'express';
import { CreateEnrollmentDto } from './dto/create-enrollment.dto.js';

@Controller('enrollments')
@UseGuards(JwtAuthGuard,RolesGuard)
@Roles(Role.STUDENT)
export class EnrollmentsController {
    constructor(private readonly enrollmentsService: EnrollmentsService){}

    @Get('eligible')
    getEligible(@Req() req: Request){
        return this.enrollmentsService.getElegibleOffer(req.user!.sub);
    }

    @Get('me')
    getMyEnrollments(@Req() req: Request){
        return this.enrollmentsService.getMyEnrollments(req.user!.sub);
    }

    @Post()
    enroll(@Req() req: Request, @Body() dto: CreateEnrollmentDto){
        return this.enrollmentsService.enroll(req.user!.sub, dto);
    }

    @Delete(':sectionId')
    withdraw(@Req() req: Request, @Param('sectionId', ParseIntPipe) sectionId: number){
        return this.enrollmentsService.withdraw(req.user!.sub, sectionId);
    }
}
