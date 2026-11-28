import { Controller, Get, Param, Req, Res, UseGuards } from '@nestjs/common';
import { Role } from '@prisma/client';
import type { Request, Response } from 'express';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { DocumentsService } from './documents.service.js';

@Controller('documents')
export class DocumentsController {
  constructor(private readonly documentsService: DocumentsService) {}

  private sendPdf(res: Response, buffer: Buffer, filename: string) {
    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="${filename}"`,
      'Content-Length': buffer.length,
    });
    res.send(buffer);
  }

  @Get('study-certificate')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.STUDENT)
  async downloadStudyCertificate(@Req() req: Request, @Res() res: Response) {
    const { buffer, filename } = await this.documentsService.generateStudyCertificate(req.user!.sub);
    this.sendPdf(res, buffer, filename);
  }

  @Get('enrollment-record')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.STUDENT)
  async downloadEnrollmentRecord(@Req() req: Request, @Res() res: Response) {
    const { buffer, filename } = await this.documentsService.generateEnrollmentRecord(req.user!.sub);
    this.sendPdf(res, buffer, filename);
  }

  @Get('grade-transcript')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.STUDENT)
  async downloadGradeTranscript(@Req() req: Request, @Res() res: Response) {
    const { buffer, filename } = await this.documentsService.generateGradeTranscript(req.user!.sub);
    this.sendPdf(res, buffer, filename);
  }

  @Get('verify/:code')
  verify(@Param('code') code: string) {
    return this.documentsService.verifyDocument(code);
  }
}