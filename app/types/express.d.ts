import { UserRole } from '@/models/user.model.js';

export interface AuthenticatedUser {
  id: string;
  role: UserRole;
  hospitalId: string | null;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthenticatedUser;
    }
  }
}