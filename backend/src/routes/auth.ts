import { Router } from 'express';
import { z } from 'zod';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { prisma } from '../utils/prisma';
import { config } from '../config';
import { validate } from '../middleware/validation';

const router = Router();

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

router.post('/login', validate(loginSchema), async (req, res) => {
  try {
    const { email, password } = req.body;

    const staff = await prisma.staffMember.findUnique({
      where: { email },
      include: { hotel: true },
    });

    if (!staff || !staff.isActive) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const valid = await bcrypt.compare(password, staff.passwordHash);
    if (!valid) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    await prisma.staffMember.update({
      where: { id: staff.id },
      data: { lastLoginAt: new Date() },
    });

    const token = jwt.sign(
      { id: staff.id, hotelId: staff.hotelId, email: staff.email, name: staff.name, role: staff.role },
      config.jwt.secret,
      { expiresIn: config.jwt.expiresIn }
    );

    res.json({
      token,
      user: {
        id: staff.id,
        hotelId: staff.hotelId,
        hotelName: staff.hotel.name,
        email: staff.email,
        name: staff.name,
        role: staff.role,
      },
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ error: 'Login failed' });
  }
});

const registerSchema = z.object({
  hotelName: z.string().min(1).max(200),
  hotelAddress: z.string().min(1).max(500),
  hotelCity: z.string().min(1).max(100),
  hotelCountry: z.string().min(1).max(100),
  hotelPhone: z.string().max(50),
  hotelEmail: z.string().email(),
  name: z.string().min(1).max(100),
  email: z.string().email(),
  password: z.string().min(8).max(100),
  role: z.enum(['ADMIN', 'MANAGER', 'FRONT_DESK', 'HOUSEKEEPING', 'MAINTENANCE']).default('ADMIN'),
});

router.post('/register', validate(registerSchema), async (req, res) => {
  try {
    const { hotelName, hotelAddress, hotelCity, hotelCountry, hotelPhone, hotelEmail, name, email, password, role } = req.body;

    const existingStaff = await prisma.staffMember.findUnique({ where: { email } });
    if (existingStaff) {
      return res.status(400).json({ error: 'Email already registered' });
    }

    const passwordHash = await bcrypt.hash(password, 12);

    const hotel = await prisma.hotel.create({
      data: {
        name: hotelName,
        address: hotelAddress,
        city: hotelCity,
        country: hotelCountry,
        phone: hotelPhone,
        email: hotelEmail,
      },
    });

    const staff = await prisma.staffMember.create({
      data: {
        hotelId: hotel.id,
        name,
        email,
        passwordHash,
        role,
      },
      include: { hotel: true },
    });

    await seedDemoData(hotel.id);

    const token = jwt.sign(
      { id: staff.id, hotelId: staff.hotelId, email: staff.email, name: staff.name, role: staff.role },
      config.jwt.secret,
      { expiresIn: config.jwt.expiresIn }
    );

    res.status(201).json({
      token,
      user: {
        id: staff.id,
        hotelId: staff.hotelId,
        hotelName: staff.hotel.name,
        email: staff.email,
        name: staff.name,
        role: staff.role,
      },
    });
  } catch (error) {
    console.error('Register error:', error);
    res.status(500).json({ error: 'Registration failed' });
  }
});

async function seedDemoData(hotelId: string) {
  const roomTypes = [
    { name: 'Standard Room', description: 'Comfortable room with queen bed', capacity: 2, basePrice: 129.00, amenities: ['WiFi', 'TV', 'Air Conditioning', 'Mini Fridge', 'Safe'] },
    { name: 'Deluxe Room', description: 'Spacious room with king bed and city view', capacity: 2, basePrice: 199.00, amenities: ['WiFi', 'TV', 'Air Conditioning', 'Mini Fridge', 'Safe', 'Balcony', 'Bathtub'] },
    { name: 'Family Suite', description: 'Two-bedroom suite for families', capacity: 4, basePrice: 299.00, amenities: ['WiFi', 'TV', 'Air Conditioning', 'Mini Fridge', 'Safe', 'Balcony', 'Bathtub', 'Kitchenette', 'Living Area'] },
  ];

  for (const rt of roomTypes) {
    await prisma.roomType.create({
      data: { ...rt, hotelId, images: [] },
    });
  }

  const amenities = [
    { name: 'Free WiFi', category: 'connectivity', icon: 'wifi' },
    { name: 'Swimming Pool', category: 'recreation', icon: 'pool' },
    { name: 'Fitness Center', category: 'recreation', icon: 'fitness' },
    { name: 'Restaurant', category: 'dining', icon: 'restaurant' },
    { name: 'Bar/Lounge', category: 'dining', icon: 'bar' },
    { name: 'Room Service', category: 'service', icon: 'room_service' },
    { name: 'Concierge', category: 'service', icon: 'concierge' },
    { name: 'Parking', category: 'facility', icon: 'parking' },
    { name: 'Airport Shuttle', category: 'transport', icon: 'shuttle' },
    { name: 'Business Center', category: 'business', icon: 'business' },
    { name: 'Meeting Rooms', category: 'business', icon: 'meeting' },
    { name: 'Spa', category: 'wellness', icon: 'spa' },
    { name: 'Pet Friendly', category: 'policy', icon: 'pet' },
    { name: 'Accessible Rooms', category: 'accessibility', icon: 'accessible' },
  ];

  for (const a of amenities) {
    await prisma.amenity.create({ data: { ...a, hotelId } });
  }

  const services = [
    { name: 'Housekeeping', description: 'Daily room cleaning and turndown service', category: 'housekeeping' },
    { name: 'Extra Towels', description: 'Additional towels delivered to room', category: 'housekeeping' },
    { name: 'Extra Pillows/Blankets', description: 'Additional bedding delivered to room', category: 'housekeeping' },
    { name: 'Maintenance Request', description: 'Report a maintenance issue in your room', category: 'maintenance' },
    { name: 'Late Checkout', description: 'Extend checkout time (subject to availability)', category: 'front_desk' },
    { name: 'Early Check-in', description: 'Check in before standard time (subject to availability)', category: 'front_desk' },
    { name: 'Luggage Storage', description: 'Store luggage before check-in or after checkout', category: 'front_desk' },
    { name: 'Room Service', description: 'Food and beverage delivery to room', category: 'dining' },
    { name: 'Wake-up Call', description: 'Scheduled wake-up call', category: 'front_desk' },
    { name: 'Transportation', description: 'Arrange taxi or shuttle service', category: 'transport' },
  ];

  for (const s of services) {
    await prisma.service.create({ data: { ...s, hotelId } });
  }

  const faqs = [
    { question: 'What time is check-in and check-out?', answer: 'Check-in is at 3:00 PM and check-out is at 11:00 AM. Early check-in and late check-out may be available upon request, subject to availability and possible additional fees.', category: 'general', tags: ['check-in', 'check-out', 'times'] },
    { question: 'Do you offer free WiFi?', answer: 'Yes, complimentary high-speed WiFi is available throughout the hotel including all guest rooms, lobby, and public areas.', category: 'amenities', tags: ['wifi', 'internet', 'free'] },
    { question: 'Is parking available?', answer: 'Yes, we offer on-site parking. Self-parking is $15 per night and valet parking is $25 per night. Electric vehicle charging stations are available.', category: 'parking', tags: ['parking', 'valet', 'ev charging'] },
    { question: 'Are pets allowed?', answer: 'Yes, we are a pet-friendly hotel. Up to two pets per room are welcome with a non-refundable fee of $50 per pet per stay. Weight limit of 50 lbs per pet applies.', category: 'pets', tags: ['pets', 'dogs', 'cats', 'pet fee'] },
    { question: 'What is your cancellation policy?', answer: 'Free cancellation up to 24 hours before check-in. Cancellations within 24 hours of check-in will be charged one night\'s stay plus tax. No-shows will be charged the full reservation amount.', category: 'cancellation', tags: ['cancel', 'refund', 'policy'] },
    { question: 'Do you have a restaurant on-site?', answer: 'Yes, our restaurant "The Garden Terrace" serves breakfast (6:30-10:30 AM), lunch (12:00-2:30 PM), and dinner (5:30-10:00 PM). Room service is available 24 hours.', category: 'dining', tags: ['restaurant', 'breakfast', 'dinner', 'room service'] },
    { question: 'Is the hotel accessible for guests with disabilities?', answer: 'Yes, we have fully accessible rooms with roll-in showers, grab bars, and visual alarms. Public areas are wheelchair accessible. Please contact us in advance to ensure we meet your specific needs.', category: 'accessibility', tags: ['accessible', 'wheelchair', 'disability', 'ada'] },
    { question: 'What are the pool hours?', answer: 'The swimming pool is open daily from 6:00 AM to 10:00 PM. Towels are provided at the pool. Children under 16 must be accompanied by an adult.', category: 'amenities', tags: ['pool', 'swimming', 'hours'] },
  ];

  for (const f of faqs) {
    await prisma.faq.create({ data: { ...f, hotelId, language: 'en', isPublished: true } });
  }

  const policies = [
    { title: 'Cancellation Policy', content: 'Free cancellation up to 24 hours before check-in. Cancellations within 24 hours of check-in will be charged one night\'s stay plus tax. No-shows will be charged the full reservation amount. Non-refundable rates cannot be cancelled.', category: 'cancellation' },
    { title: 'Pet Policy', content: 'Up to two pets per room welcome. Non-refundable fee of $50 per pet per stay. Maximum weight 50 lbs per pet. Pets must not be left unattended in rooms. Service animals are exempt from fees and restrictions.', category: 'pets' },
    { title: 'Parking Policy', content: 'Self-parking $15/night, valet $25/night. EV charging available at $2/hour. Oversized vehicles must use valet. Hotel not liable for vehicle contents.', category: 'parking' },
    { title: 'Check-in/Check-out Policy', content: 'Check-in 3:00 PM, check-out 11:00 AM. Early check-in from 11:00 AM ($30 fee, subject to availability). Late check-out until 2:00 PM ($30 fee, subject to availability). Express check-out available.', category: 'general' },
    { title: 'Smoking Policy', content: 'All guest rooms are non-smoking. Smoking in rooms incurs a $250 cleaning fee. Designated outdoor smoking areas available. Vaping is treated as smoking.', category: 'general' },
    { title: 'Accessibility Policy', content: 'We comply with ADA requirements. Accessible rooms feature roll-in showers, grab bars, lowered fixtures, visual alarms, and accessible pathways. Service animals welcome. Please notify us of specific needs at booking.', category: 'accessibility' },
    { title: 'Dining Policy', content: 'Restaurant hours: Breakfast 6:30-10:30, Lunch 12:00-2:30, Dinner 5:30-10:00. Room service 24/7. Dress code: smart casual for dinner. Children\'s menu available.', category: 'dining' },
  ];

  for (const p of policies) {
    await prisma.policy.create({ data: { ...p, hotelId, language: 'en', isActive: true } });
  }
}

router.get('/me', async (req, res) => {
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'No token provided' });
  }

  try {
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
      include: { hotel: true },
    });

    if (!staff || !staff.isActive) {
      return res.status(401).json({ error: 'Invalid token' });
    }

    res.json({
      user: {
        id: staff.id,
        hotelId: staff.hotelId,
        hotelName: staff.hotel.name,
        email: staff.email,
        name: staff.name,
        role: staff.role,
      },
    });
  } catch {
    res.status(401).json({ error: 'Invalid token' });
  }
});

export default router;