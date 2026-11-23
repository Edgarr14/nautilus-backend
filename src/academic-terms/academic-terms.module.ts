import { Module } from '@nestjs/common';
import { AcademicTermsController } from './academic-terms.controller.js';
import { AcademicTermsService } from './academic-terms.service.js';
import { AuthModule } from '../auth/auth.module.js';

@Module({
  imports: [AuthModule],
  controllers: [AcademicTermsController],
  providers: [AcademicTermsService]
})
export class AcademicTermsModule {}
