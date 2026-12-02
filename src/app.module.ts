import { Module } from '@nestjs/common';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { ConfigModule } from '@nestjs/config';
import { PrismaModule } from './prisma/prisma.module.js';
import { AuthModule } from './auth/auth.module.js';
import { CareersModule } from './careers/careers.module.js';
import { AcademicTermsModule } from './academic-terms/academic-terms.module.js';
import { TeachersModule } from './teachers/teachers.module.js';
import { SectionsModule } from './sections/sections.module.js';
import { EnrollmentsModule } from './enrollments/enrollments.module.js';
import { DocumentsModule } from './documents/documents.module.js';
import { NewsModule } from './news/news.module.js';
import { MediaModule } from './media/media.module.js';
import { ClassroomModule } from './classroom/classroom.module.js';
import { SchedulesModule } from './schedules/schedules.module.js';
import { OnboardingModule } from './onboarding/onboarding.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
    }),
    PrismaModule,
    AuthModule,
    CareersModule,
    AcademicTermsModule,
    TeachersModule,
    SectionsModule,
    EnrollmentsModule,
    DocumentsModule,
    NewsModule,
    MediaModule,
    ClassroomModule,
    SchedulesModule,
    OnboardingModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule { }
