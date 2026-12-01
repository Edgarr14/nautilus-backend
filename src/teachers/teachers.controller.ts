import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post, UseGuards } from '@nestjs/common';
import { TeachersService } from './teachers.service.js';
import { CreateTeacherDto } from './dto/create-teacher.dto.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { Role } from '@prisma/client';
import { UpdateTeacherDto } from './dto/update-teacher.dto.js';

@UseGuards(JwtAuthGuard,RolesGuard)
@Roles(Role.ADMIN)
@Controller('teachers')
export class TeachersController {
    constructor(private readonly teachersService: TeachersService) {}

    @Post()
    create(@Body() dto: CreateTeacherDto){
        return this.teachersService.create(dto);
    }

    @Get()
    index(){
        return this.teachersService.findAll();
    }

    @Get(':id')
    show(@Param('id', ParseUUIDPipe) id: string){
        return this.teachersService.findOne(id);
    }

    @Patch(':id')
    update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateTeacherDto){
        return this.teachersService.update(id,dto);
    }
    @Delete(':id')
    destroy(@Param('id', ParseUUIDPipe) id: string){
        return this.teachersService.remove(id);
    }
}
