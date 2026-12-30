import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../utils/prisma';
import { authenticate, AuthRequest } from '../middleware/auth';
import { validate } from '../middleware/validation';

const router = Router();

const hotelSchema = z.object({
  name: z.string().min(1).max(200),
  address: z.string().min(1).max(500),
  city: z.string().min(1).max(100),
  country: z.string().min(1).max(100),
  phone: z.string().max(50),
  email: z.string().email(),
  checkInTime: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/).optional(),
  checkOutTime: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/).optional(),
  timezone: z.string().optional(),
  currency: z.string().length(3).optional(),
  businessHours: z.record(z.any()).optional(),
  escalationContacts: z.array(z.object({
    name: z.string(),
    role: z.string(),
    phone: z.string().optional(),
    email: z.string().email().optional(),
  })).optional(),
  supportedLanguages: z.array(z.string()).optional(),
  responseTone: z.enum(['professional', 'friendly', 'casual', 'formal']).optional(),
});

router.get('/', authenticate, async (req: AuthRequest, res) => {
  try {
    const hotel = await prisma.hotel.findUnique({
      where: { id: req.user!.hotelId },
      include: {
        roomTypes: { where: { isActive: true } },
        amenities: true,
        services: { where: { isActive: true } },
        faqs: { where: { isPublished: true } },
        policies: { where: { isActive: true } },
        staffMembers: { where: { isActive: true }, select: { id: true, name: true, email: true, role: true } },
      },
    });

    if (!hotel) {
      return res.status(404).json({ error: 'Hotel not found' });
    }

    res.json(hotel);
  } catch (error) {
    console.error('Get hotel error:', error);
    res.status(500).json({ error: 'Failed to fetch hotel' });
  }
});

router.put('/', authenticate, validate(hotelSchema), async (req: AuthRequest, res) => {
  try {
    const hotel = await prisma.hotel.update({
      where: { id: req.user!.hotelId },
      data: req.body,
      include: {
        roomTypes: { where: { isActive: true } },
        amenities: true,
        services: { where: { isActive: true } },
      },
    });

    res.json(hotel);
  } catch (error) {
    console.error('Update hotel error:', error);
    res.status(500).json({ error: 'Failed to update hotel' });
  }
});

const roomTypeSchema = z.object({
  name: z.string().min(1).max(100),
  description: z.string().optional(),
  capacity: z.number().int().min(1).max(10),
  basePrice: z.number().positive(),
  amenities: z.array(z.string()).optional(),
  images: z.array(z.string().url()).optional(),
});

router.get('/room-types', authenticate, async (req: AuthRequest, res) => {
  try {
    const roomTypes = await prisma.roomType.findMany({
      where: { hotelId: req.user!.hotelId, isActive: true },
      orderBy: { basePrice: 'asc' },
    });
    res.json(roomTypes);
  } catch (error) {
    console.error('Get room types error:', error);
    res.status(500).json({ error: 'Failed to fetch room types' });
  }
});

router.post('/room-types', authenticate, validate(roomTypeSchema), async (req: AuthRequest, res) => {
  try {
    const roomType = await prisma.roomType.create({
      data: { ...req.body, hotelId: req.user!.hotelId },
    });
    res.status(201).json(roomType);
  } catch (error) {
    console.error('Create room type error:', error);
    res.status(500).json({ error: 'Failed to create room type' });
  }
});

router.put('/room-types/:id', authenticate, validate(roomTypeSchema), async (req: AuthRequest, res) => {
  try {
    const roomType = await prisma.roomType.update({
      where: { id: req.params.id, hotelId: req.user!.hotelId },
      data: req.body,
    });
    res.json(roomType);
  } catch (error) {
    console.error('Update room type error:', error);
    res.status(500).json({ error: 'Failed to update room type' });
  }
});

router.delete('/room-types/:id', authenticate, async (req: AuthRequest, res) => {
  try {
    await prisma.roomType.update({
      where: { id: req.params.id, hotelId: req.user!.hotelId },
      data: { isActive: false },
    });
    res.json({ success: true });
  } catch (error) {
    console.error('Delete room type error:', error);
    res.status(500).json({ error: 'Failed to delete room type' });
  }
});

const amenitySchema = z.object({
  name: z.string().min(1).max(100),
  category: z.string().min(1).max(50),
  icon: z.string().optional(),
});

router.get('/amenities', authenticate, async (req: AuthRequest, res) => {
  try {
    const amenities = await prisma.amenity.findMany({
      where: { hotelId: req.user!.hotelId },
      orderBy: { category: 'asc' },
    });
    res.json(amenities);
  } catch (error) {
    console.error('Get amenities error:', error);
    res.status(500).json({ error: 'Failed to fetch amenities' });
  }
});

router.post('/amenities', authenticate, validate(amenitySchema), async (req: AuthRequest, res) => {
  try {
    const amenity = await prisma.amenity.create({
      data: { ...req.body, hotelId: req.user!.hotelId },
    });
    res.status(201).json(amenity);
  } catch (error) {
    console.error('Create amenity error:', error);
    res.status(500).json({ error: 'Failed to create amenity' });
  }
});

router.delete('/amenities/:id', authenticate, async (req: AuthRequest, res) => {
  try {
    await prisma.amenity.delete({
      where: { id: req.params.id, hotelId: req.user!.hotelId },
    });
    res.json({ success: true });
  } catch (error) {
    console.error('Delete amenity error:', error);
    res.status(500).json({ error: 'Failed to delete amenity' });
  }
});

const serviceSchema = z.object({
  name: z.string().min(1).max(100),
  description: z.string().optional(),
  category: z.string().min(1).max(50),
});

router.get('/services', authenticate, async (req: AuthRequest, res) => {
  try {
    const services = await prisma.service.findMany({
      where: { hotelId: req.user!.hotelId, isActive: true },
      orderBy: { category: 'asc' },
    });
    res.json(services);
  } catch (error) {
    console.error('Get services error:', error);
    res.status(500).json({ error: 'Failed to fetch services' });
  }
});

router.post('/services', authenticate, validate(serviceSchema), async (req: AuthRequest, res) => {
  try {
    const service = await prisma.service.create({
      data: { ...req.body, hotelId: req.user!.hotelId },
    });
    res.status(201).json(service);
  } catch (error) {
    console.error('Create service error:', error);
    res.status(500).json({ error: 'Failed to create service' });
  }
});

router.put('/services/:id', authenticate, validate(serviceSchema), async (req: AuthRequest, res) => {
  try {
    const service = await prisma.service.update({
      where: { id: req.params.id, hotelId: req.user!.hotelId },
      data: req.body,
    });
    res.json(service);
  } catch (error) {
    console.error('Update service error:', error);
    res.status(500).json({ error: 'Failed to update service' });
  }
});

router.delete('/services/:id', authenticate, async (req: AuthRequest, res) => {
  try {
    await prisma.service.update({
      where: { id: req.params.id, hotelId: req.user!.hotelId },
      data: { isActive: false },
    });
    res.json({ success: true });
  } catch (error) {
    console.error('Delete service error:', error);
    res.status(500).json({ error: 'Failed to delete service' });
  }
});

export default router;