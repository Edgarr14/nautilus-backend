import { Body, Controller, Delete, Get, Param, ParseIntPipe, Post, Query, Req, Res ,UseGuards } from '@nestjs/common';
import { Role } from '@prisma/client';
import type { Request, Response } from 'express';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { OnboardingService } from './onboarding.service.js';
import { CreateOnboardingVoucherDto } from './dto/create-onboarding-voucher.dto.js';

@Controller('onboarding')
export class OnboardingController {
    constructor(private readonly onboardingService: OnboardingService) {}

    private sendPdf(res: Response, buffer: Buffer, filename: string) {
        res.set({
            'Content-Type': 'application/pdf',
            'Content-Disposition': `attachment; filename="${filename}"`,
            'Content-Length': buffer.length,
        });
        res.send(buffer);
    }

    @Post('vouchers')
    @UseGuards(JwtAuthGuard, RolesGuard)
    @Roles(Role.ADMIN)
    createVoucher(@Req() req: Request, @Body() dto: CreateOnboardingVoucherDto) {
        return this.onboardingService.createVoucher(req.user!.sub, dto);
    }

    @Get('vouchers')
    @UseGuards(JwtAuthGuard, RolesGuard)
    @Roles(Role.ADMIN)
    findAllVouchers(@Query('isUsed') isUsed?: string) {
        const parsedIsUsed =
            isUsed === 'true' ? true : isUsed === 'false' ? false : undefined;
        return this.onboardingService.findAllVouchers(parsedIsUsed);
    }

    @Get('vouchers/:id')
    @UseGuards(JwtAuthGuard, RolesGuard)
    @Roles(Role.ADMIN)
    findOneVoucher(@Param('id', ParseIntPipe) id: number) {
        return this.onboardingService.findOneVoucher(id);
    }

    @Delete('vouchers/:id')
    @UseGuards(JwtAuthGuard, RolesGuard)
    @Roles(Role.ADMIN)
    deleteVoucher(@Param('id', ParseIntPipe) id: number) {
        return this.onboardingService.deleteVoucher(id);
    }

    @Get('vouchers/:id/pdf')
    @UseGuards(JwtAuthGuard, RolesGuard)
    @Roles(Role.ADMIN)
    async downloadVoucherPdf(
        @Param('id', ParseIntPipe) id: number,
        @Res() res: Response,
    ) {
        const { buffer, filename } = await this.onboardingService.generateVoucherPdf(id);
        this.sendPdf(res, buffer, filename);
    }

    @Get('verify/:code')
    verifyVoucher(@Param('code') code: string) {
        return this.onboardingService.verifyVoucherByCode(code);
    }
}