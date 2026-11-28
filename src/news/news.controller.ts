import { BadRequestException, Body, Controller, Delete, Get, Param, ParseIntPipe, Patch, Post, Query, Req, UploadedFile, UseGuards, UseInterceptors } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { NewsService } from './news.service.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { Role } from '@prisma/client';
import { QueryNewsDto } from './dto/query-news.dto.js';
import { FileInterceptor } from '@nestjs/platform-express';
import { CreateNewsDto } from './dto/create-news.dto.js';
import type { Request } from 'express';
import { UpdateNewsDto } from './dto/update-news.dto.js';

@Controller('news')
@UseGuards(JwtAuthGuard, RolesGuard)
export class NewsController {
    constructor(private readonly newsService: NewsService) {}
    
    //--- RUTAS PANEL ADMIN ---
    
    @Get('admin/all')
    @Roles(Role.ADMIN)
    findAllAdmin(@Query() query: QueryNewsDto) {
        return this.newsService.findAll(query,true)
    }

    @Post()
    @Roles(Role.ADMIN)
    @UseInterceptors(FileInterceptor('file'))
    create(@Req() req: Request, @Body() dto: CreateNewsDto, @UploadedFile() file: Express.Multer.File) {
        if (!file) throw new BadRequestException('Debes adjuntar una imagen en el campo "file".');

        return this.newsService.create(req.user!.sub, dto, file);
    }

    @Patch(':id')
    @Roles(Role.ADMIN)
    @UseInterceptors(FileInterceptor('file'))
    update(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateNewsDto, @UploadedFile() file?: Express.Multer.File) {
        return this.newsService.update(id, dto, file);
    }

    @Delete(':id')
    @Roles(Role.ADMIN)
    remove(@Param('id',ParseIntPipe) id: number){
        return this.newsService.remove(id);
    }

    //--- RUTAS GESTOR ESTUDIANTIL / DOCENTE ---
    @Get()
    @Roles(Role.STUDENT, Role.TEACHER, Role.ADMIN)
    findAllPublished(@Query() query: QueryNewsDto){
        return this.newsService.findAll(query, false)
    }

    @Get(':id')
    @Roles(Role.STUDENT, Role.TEACHER, Role.ADMIN)
    findOne(@Param('id', ParseIntPipe) id: number, @Req() req: Request){
        const isAdmin = req.user!.role === Role.ADMIN;
        return this.newsService.findOne(id, isAdmin)
    }

}
