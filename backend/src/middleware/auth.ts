import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { config } from '../config';
import { prisma } from '../utils/prisma';

export interface AuthRequest extends Request {
  user?: {
    id: string;
    hotelId: string;
    email: string;
    name: string;
    role: string;
  };
}

export const authenticate = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader?.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'No token provided' });
    }

    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, config.jwt.secret) as {
      id: string;
      hotelId: string;
      email: string;
      name: string;
      role: string;
    };

    const staff = await prisma.staffMember.findUnique({
      where: { id: decoded.id },
      select: { id: true, hotelId: true, email: true, name: true, role: true, isActive: true },
    });

    if (!staff || !staff.isActive) {
      return res.status(401).json({ error: 'Invalid or expired token' });
    }

    req.user = staff;
    next();
  } catch (error) {
    return res.status(401).json({ error: 'Invalid token' });
  }
};

export const requireRole = (...roles: string[]) => {
  return (req: AuthRequest, res: Response, next: NextFunction) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ error: 'Insufficient permissions' });
    }
    next();
  };
};

export const optionalAuth = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader?.startsWith('Bearer ')) {
      return next();
    }

    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, config.jwt.secret) as {
      id: string;
      hotelId: string;
      email: string;
      name: string;
      role: string;
    };

    const staff = await prisma.staffMember.findUnique({
      where: { id: decoded.id },
      select: { id: true, hotelId: true, email: true, name: true, role: true, isActive: true },
    });

    if (staff && staff.isActive) {
      req.user = staff;
    }
    next();
  } catch {
    next();
  }
};