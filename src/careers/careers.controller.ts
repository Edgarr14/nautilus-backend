import { Controller, Get, Param } from '@nestjs/common';
import { CareersService } from './careers.service.js';

@Controller('careers')
export class CareersController {
    constructor(private readonly careersService: CareersService) {}

    @Get(':code/catalog')
    catalog(@Param('code') code: string){
        return this.careersService.getCareerCatalog(code.toUpperCase());
    }
}
