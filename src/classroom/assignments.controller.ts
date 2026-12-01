import 'multer';
import { Body, Controller, Delete, Get, Param, ParseIntPipe, Patch, Post, Req, UploadedFiles, UseGuards, UseInterceptors } from '@nestjs/common';
import { FilesInterceptor } from '@nestjs/platform-express';
import { Role } from '@prisma/client';
import type { Request } from 'express';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { AssignmentsService } from './assignments.service.js';
import { CreateAssignmentDto } from './dto/create-assignment.dto.js';
import { CreateSubmissionDto } from './dto/create-submission.dto.js';
import { UpdateAssignmentDto } from './dto/update-assignment.dto.js';

@Controller('classroom/sections/:sectionId/assignments')
@UseGuards(JwtAuthGuard, RolesGuard)
export class AssignmentsController {
  constructor(private readonly assignmentsService: AssignmentsService) {}

  // --- EVALUACIONES ---
  @Post()
  @Roles(Role.TEACHER, Role.ADMIN)
  createAssignment(@Param('sectionId', ParseIntPipe) sectionId: number, @Req() req: Request, @Body() dto: CreateAssignmentDto) {
    return this.assignmentsService.createAssignment(sectionId, req.user!.sub, req.user!.role, dto);
  }

  @Get()
  @Roles(Role.STUDENT, Role.TEACHER, Role.ADMIN)
  getAssignments(@Param('sectionId', ParseIntPipe) sectionId: number, @Req() req: Request,) {
    return this.assignmentsService.getAssignments(sectionId, req.user!.sub, req.user!.role,);
  }

  @Get(':assignmentId')
  @Roles(Role.STUDENT, Role.TEACHER, Role.ADMIN)
  getAssignmentDetail(@Param('sectionId', ParseIntPipe) sectionId: number, @Param('assignmentId', ParseIntPipe) assignmentId: number,@Req() req: Request,) {
    return this.assignmentsService.getAssignmentDetail(sectionId, assignmentId, req.user!.sub, req.user!.role);
  }

  @Patch(':assignmentId')
  @Roles(Role.TEACHER, Role.ADMIN)
  updateAssignment(@Param('sectionId', ParseIntPipe) sectionId: number, @Param('assignmentId', ParseIntPipe) assignmentId: number, @Req() req: Request, @Body() dto: UpdateAssignmentDto) {
    return this.assignmentsService.updateAssignment(sectionId, assignmentId, req.user!.sub, req.user!.role, dto);
  }

  @Delete(':assignmentId')
  @Roles(Role.TEACHER, Role.ADMIN)
  deleteAssignment(@Param('sectionId', ParseIntPipe) sectionId: number, @Param('assignmentId', ParseIntPipe) assignmentId: number, @Req() req: Request) {
    return this.assignmentsService.deleteAssignment(sectionId, assignmentId, req.user!.sub, req.user!.role);
  }

  // --- ENTREGAS ---
  @Post(':assignmentId/submissions')
  @Roles(Role.STUDENT)
  @UseInterceptors(FilesInterceptor('files', 5))
  submitAssignment(@Param('sectionId', ParseIntPipe) sectionId: number, @Param('assignmentId', ParseIntPipe) assignmentId: number, @Req() req: Request, @Body() dto: CreateSubmissionDto, @UploadedFiles() files?: Express.Multer.File[]) {
    return this.assignmentsService.submitAssignment(sectionId, assignmentId, req.user!.sub, req.user!.role, dto, files ?? []);
  }

  @Get(':assignmentId/submissions')
  @Roles(Role.TEACHER, Role.ADMIN)
  getSubmissionsForTeacher(@Param('sectionId', ParseIntPipe) sectionId: number, @Param('assignmentId', ParseIntPipe) assignmentId: number, @Req() req: Request) {
    return this.assignmentsService.getSubmissionsForTeacher(sectionId, assignmentId, req.user!.sub, req.user!.role);
  }

  @Get(':assignmentId/submissions/me')
  @Roles(Role.STUDENT)
  getMySubmission(@Param('sectionId', ParseIntPipe) sectionId: number, @Param('assignmentId', ParseIntPipe) assignmentId: number, @Req() req: Request) {
    return this.assignmentsService.getMySubmission(sectionId, assignmentId, req.user!.sub, req.user!.role);
  }

  @Delete(':assignmentId/submissions/me')
  @Roles(Role.STUDENT)
  deleteMySubmission(@Param('sectionId', ParseIntPipe) sectionId: number, @Param('assignmentId', ParseIntPipe) assignmentId: number, @Req() req: Request) {
    return this.assignmentsService.deleteMySubmission(sectionId, assignmentId, req.user!.sub, req.user!.role,);
  }
}