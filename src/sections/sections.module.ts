import { Module } from '@nestjs/common';
import { SectionsService } from './sections.service.js';
import { SectionsController } from './sections.controller.js';
import { AuthModule } from '../auth/auth.module.js';

@Module({
  imports: [AuthModule],
  providers: [SectionsService],
  controllers: [SectionsController]
})
export class SectionsModule {}
