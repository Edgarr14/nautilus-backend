import { Controller,Get,Param,ParseIntPipe,Query,Req,Res,UseGuards} from '@nestjs/common';
import { Role } from '@prisma/client';
import type { Request, Response } from 'express';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { SchedulesService } from './schedules.service.js';
import { AdminScheduleQueryDto } from './dto/admin-schedule-query.dto.js';

@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('schedules')
export class SchedulesController {
    constructor(private readonly schedulesService: SchedulesService) {}

    private sendPdf(res: Response, buffer: Buffer, filename: string) {
        res.set({
            'Content-Type': 'application/pdf',
            'Content-Disposition': `attachment; filename="${filename}"`,
            'Content-Length': buffer.length,
        });
        res.send(buffer);
    }

    @Get('student/available')
    @Roles(Role.STUDENT)
    getStudentAvailable(@Req() req: Request) {
        return this.schedulesService.getStudentAvailableSections(req.user!.sub);
    }

    @Get('student/enrolled')
    @Roles(Role.STUDENT)
    getStudentEnrolled(@Req() req: Request) {
        return this.schedulesService.getStudentEnrolledSchedule(req.user!.sub);
    }

    @Get('student/enrolled/pdf')
    @Roles(Role.STUDENT)
    async downloadStudentSchedule(@Req() req: Request, @Res() res: Response) {
        const { buffer, filename } = await this.schedulesService.generateStudentSchedulePdf(req.user!.sub);
        this.sendPdf(res, buffer, filename);
    }

    @Get('teacher/me')
    @Roles(Role.TEACHER)
    getTeacherSchedule(@Req() req: Request) {
        return this.schedulesService.getTeacherSchedule(req.user!.sub);
    }

    @Get('teacher/me/pdf')
    @Roles(Role.TEACHER)
    async downloadTeacherSchedule(@Req() req: Request, @Res() res: Response) {
        const { buffer, filename } = await this.schedulesService.generateTeacherSchedulePdf(req.user!.sub,);
        this.sendPdf(res, buffer, filename);
    }

    @Get('admin/career/:careerId')
    @Roles(Role.ADMIN)
    getAdminCareerSchedule(@Param('careerId', ParseIntPipe) careerId: number, @Query() query: AdminScheduleQueryDto) {
        return this.schedulesService.getAdminCareerSchedule(careerId, query);
    }

    @Get('admin/career/:careerId/pdf')
    @Roles(Role.ADMIN)
    async downloadAdminCareerSchedule(@Req() req: Request, @Param('careerId', ParseIntPipe) careerId: number, @Query() query: AdminScheduleQueryDto, @Res() res: Response) {
        const { buffer, filename } = await this.schedulesService.generateAdminCareerSchedulePdf(req.user!.sub, careerId, query);
        this.sendPdf(res, buffer, filename);
    }
}