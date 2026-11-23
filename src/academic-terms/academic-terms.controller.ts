import { Body, Controller, Get, Param, ParseIntPipe, Patch, Post, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { AcademicTermsService } from './academic-terms.service.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { Role } from '@prisma/client';
import { CreateAcademicTermDto } from './dto/create-academic-term.dto.js';
import { UpdateAcademicTermDto } from './dto/update-academic-term.dto.js';

@Controller('academic-terms')
@UseGuards(JwtAuthGuard,RolesGuard)
export class AcademicTermsController {
    constructor(private readonly academicTermsService: AcademicTermsService) {}

    @Get('active')
    active() {
        return this.academicTermsService.findActive();
    }

    @Get()
    @Roles(Role.ADMIN)
    index() {
        return this.academicTermsService.findAll();
    }

    @Post()
    @Roles(Role.ADMIN)
    create(@Body() createAcademicTermDto: CreateAcademicTermDto){
        return this.academicTermsService.create(createAcademicTermDto)
    }

    @Patch(':id')
    @Roles(Role.ADMIN)
    update(@Param('id',ParseIntPipe) id: number,@Body() updateAcademicTermDto: UpdateAcademicTermDto){
        return this.academicTermsService.update(id,updateAcademicTermDto)
    }

    @Patch(':id/activate')
    @Roles(Role.ADMIN)
    activate(@Param('id',ParseIntPipe) id: number){
        return this.academicTermsService.activate(id);
    }
}
