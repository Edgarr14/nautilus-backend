import { Body, Controller, Delete, Get, Param, ParseIntPipe, Patch, Post, Query, Req, UploadedFiles, UseGuards, UseInterceptors } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { ClassroomService } from './classroom.service.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { Role } from '@prisma/client';
import type { Request } from 'express';
import { QueryPostsDto } from './dto/query-posts.dto.js';
import { FilesInterceptor } from '@nestjs/platform-express';
import { CreatePostDto } from './dto/create-post.dto.js';
import { UpdatePostDto } from './dto/update-post.dto.js';

@Controller('classroom')
@UseGuards(JwtAuthGuard,RolesGuard)
export class ClassroomController {
    constructor(private readonly classroomService: ClassroomService) {}

    @Get('sections')
    @Roles(Role.STUDENT, Role.TEACHER, Role.ADMIN)
    getMySections(@Req() req: Request){
        return this.classroomService.getMySections(req.user!.sub, req.user!.role);
    }

    @Get('sections/:sectionId')
    @Roles(Role.STUDENT, Role.TEACHER, Role.ADMIN)
    getSectionDetail(@Param('sectionId', ParseIntPipe) sectionId: number, @Req() req: Request){
        return this.classroomService.getSectionDetail(sectionId,req.user!.sub, req.user!.role);
    }

    @Get('sections/:sectionId/posts')
    @Roles(Role.STUDENT, Role.TEACHER, Role.ADMIN)
    getPosts(@Param('sectionId', ParseIntPipe) sectionId: number, @Query() query: QueryPostsDto,@Req() req: Request){
        return this.classroomService.getPosts(sectionId,req.user!.sub, req.user!.role,query);
    }

    @Post('sections/:sectionId/posts')
    @Roles(Role.TEACHER, Role.ADMIN)
    @UseInterceptors(FilesInterceptor('files',5))
    createPost(@Param('sectionId', ParseIntPipe) sectionId: number, @Req() req: Request, @Body() dto: CreatePostDto, @UploadedFiles() files?: Express.Multer.File[]){
        return this.classroomService.createPost(sectionId,req.user!.sub, req.user!.role,dto,files ?? []);    
    }

    @Patch('sections/:sectionId/posts/:postId')
    @Roles(Role.TEACHER, Role.ADMIN)
    updatePost(@Param('sectionId', ParseIntPipe) sectionId: number, @Param('postId', ParseIntPipe) postId: number, @Req() req: Request,@Body() dto: UpdatePostDto){
        return this.classroomService.updatePost(sectionId,postId,req.user!.sub, req.user!.role,dto);
    }

    @Delete('sections/:sectionId/posts/:postId')
    @Roles(Role.TEACHER, Role.ADMIN)
    deletePost(@Param('sectionId', ParseIntPipe) sectionId: number, @Param('postId', ParseIntPipe) postId: number, @Req() req: Request){
        return this.classroomService.deletePost(sectionId,postId,req.user!.sub, req.user!.role);
    }
}
