import { Role } from '@prisma/client';

export interface JwtPayload {
  sub: string;
  role: Role;
  email: string;
}

// Al tener un 'import' arriba, TypeScript trata este archivo como un módulo
// y nos permite usar 'declare global' para fusionar nuestra propiedad con Express
declare global {
  namespace Express {
    interface Request {
      user?: JwtPayload;
    }
  }
}