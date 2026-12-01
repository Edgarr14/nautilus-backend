import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';

@Injectable()
export class CareersService {
    constructor(private readonly prisma: PrismaService){}

    async getCareerCatalog(careerCode: string){
        const {mentions, subjects, ...career} = await this.prisma.career.findUniqueOrThrow({
            where:{code:careerCode},
            include:{
                mentions: {
                    select: {id: true, name: true}
                },
                subjects: {
                    orderBy:[{semester:'asc'},{code:'asc'}],
                    select:{
                        id:true,code:true,name:true,semester:true,mentionId:true,credits:true,type:true,
                        prerequisites: 
                            {select: {
                                prerequisiteSubject: {
                                    select: {id:true,code:true,name:true}
                                }
                            }
                        }
                    }
                }
            }
        })
        return {career,mentions,subjects}
    }   
}
