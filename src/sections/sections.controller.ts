import { Body, Controller, Delete, Get, Param, ParseIntPipe, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { SectionsService } from './sections.service.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { CreateSectionDto } from './dto/create-section.dto.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { Role } from '@prisma/client';
import { UpdateSectionDto } from './dto/update-section.dto.js';

@Controller('sections')
@UseGuards(JwtAuthGuard,RolesGuard)
export class SectionsController {
    constructor(private readonly sectionsService: SectionsService) {}

    @Get()
    index(@Query('academicTermId',new ParseIntPipe({optional: true})) academicTermId?: number, @Query('careerCode') careerCode?: string, @Query('subjectId',new ParseIntPipe({optional: true})) subjectId?: number){
        return this.sectionsService.findAll({academicTermId,careerCode,subjectId})
    }

    @Post()
    @Roles(Role.ADMIN)
    create(@Body() dto: CreateSectionDto){
        return this.sectionsService.create(dto);
    }

    @Patch(':id')
    @Roles(Role.ADMIN)
    update(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateSectionDto){
        return this.sectionsService.update(id,dto);
    }

    @Delete(':id')
    @Roles(Role.ADMIN)
    destroy(@Param('id', ParseIntPipe) id: number){
        return this.sectionsService.remove(id);
    }
    
}
