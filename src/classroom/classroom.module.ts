import { Module } from '@nestjs/common';
import { ClassroomController } from './classroom.controller.js';
import { ClassroomService } from './classroom.service.js';
import { AuthModule } from '../auth/auth.module.js';
import { MediaModule } from '../media/media.module.js';
import { AssignmentsController } from './assignments.controller.js';
import { AssignmentsService } from './assignments.service.js';

@Module({
  imports: [AuthModule, MediaModule],
  controllers: [ClassroomController, AssignmentsController],
  providers: [ClassroomService, AssignmentsService]
})
export class ClassroomModule {}
