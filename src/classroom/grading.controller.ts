import 'multer';
import { Body, Controller, Get, Param, ParseIntPipe, Post, Put, Req, UploadedFiles, UseGuards, UseInterceptors } from '@nestjs/common';
import { FileFieldsInterceptor } from '@nestjs/platform-express';
import { Role } from '@prisma/client';
import type { Request } from 'express';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { GradeSubmissionDto } from './dto/grade-submission.dto.js';
import { type FeedbackFiles, GradingService } from './grading.service.js';

@Controller('classroom/sections/:sectionId')
@UseGuards(JwtAuthGuard, RolesGuard)
export class GradingController {
    constructor(private readonly gradingService: GradingService) {}

    @Put('assignments/:assignmentId/submissions/:submissionId/feedback')
    @Roles(Role.TEACHER, Role.ADMIN)
    @UseInterceptors(FileFieldsInterceptor([{ name: 'voiceNote', maxCount: 1 },{ name: 'annotatedImage', maxCount: 1 }]))
    gradeSubmission(@Param('sectionId', ParseIntPipe) sectionId: number, @Param('assignmentId', ParseIntPipe) assignmentId: number, @Param('submissionId', ParseIntPipe) submissionId: number, @Req() req: Request, @Body() dto: GradeSubmissionDto, @UploadedFiles() files?: FeedbackFiles) {
        return this.gradingService.gradeSubmission(sectionId, assignmentId, submissionId, req.user!.sub, req.user!.role, dto,files ?? {});
    }

    @Get('gradebook')
    @Roles(Role.STUDENT, Role.TEACHER, Role.ADMIN)
    getGradebook(@Param('sectionId', ParseIntPipe) sectionId: number, @Req() req: Request) {
        return this.gradingService.getGradebook( sectionId, req.user!.sub,req.user!.role);
    }

    @Post('close-grades')
    @Roles(Role.TEACHER, Role.ADMIN)
    closeSectionGrades(@Param('sectionId', ParseIntPipe) sectionId: number, @Req() req: Request) {
        return this.gradingService.closeSectionGrades(sectionId,req.user!.sub,req.user!.role,);
    }
}