import { Body, Controller, Get, Param, Post, Req, UseGuards } from '@nestjs/common';
import { AuthService } from './auth.service.js';
import { RegisterDto } from './dto/register.dto.js';
import { LoginDto } from './dto/login.dto.js';
import { JwtAuthGuard } from './guards/jwt-auth.guard.js';
import type { Request } from 'express';

@Controller('auth')
export class AuthController {
    constructor(private readonly authService: AuthService) {}

    @Post('register')
    register(@Body() dto: RegisterDto){
        return this.authService.registerUser(dto);
    }

    @Post('login')
    login(@Body() dto: LoginDto){
        return this.authService.loginUser(dto)
    }

    @Get('me')
    @UseGuards(JwtAuthGuard)
    me(@Req() req: Request){
        return this.authService.getProfile(req.user!.sub)
    }
}
