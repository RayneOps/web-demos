import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../utils/prisma';
import { authenticate, AuthRequest } from '../middleware/auth';
import { optionalAuth } from '../middleware/auth';
import { validate } from '../middleware/validation';
import { AssistantService } from '../services/assistant';
import { ReservationService } from '../services/reservation';
import { ServiceRequestService } from '../services/serviceRequest';

const router = Router();

const messageSchema = z.object({
  content: z.string().min(1).max(5000),
  guestName: z.string().optional(),
  guestEmail: z.string().email().optional(),
  guestPhone: z.string().optional(),
  language: z.string().length(2).optional(),
});

router.post('/', optionalAuth, validate(messageSchema), async (req: AuthRequest, res) => {
  try {
    const hotelId = req.user?.hotelId || req.body.hotelId;
    
    if (!hotelId) {
      return res.status(400).json({ error: 'Hotel ID required' });
    }

    const hotel = await prisma.hotel.findUnique({ where: { id: hotelId } });
    if (!hotel) {
      return res.status(404).json({ error: 'Hotel not found' });
    }

    let conversation = await prisma.conversation.findFirst({
      where: {
        hotelId,
        guestEmail: req.body.guestEmail || undefined,
        status: { in: ['ACTIVE', 'WAITING_STAFF'] },
      },
      orderBy: { updatedAt: 'desc' },
    });

    if (!conversation) {
      conversation = await prisma.conversation.create({
        data: {
          hotelId,
          guestName: req.body.guestName,
          guestEmail: req.body.guestEmail,
          guestPhone: req.body.guestPhone,
          language: req.body.language || hotel.supportedLanguages[0] || 'en',
          status: 'ACTIVE',
        },
      });
    } else if (req.body.guestName && !conversation.guestName) {
      conversation = await prisma.conversation.update({
        where: { id: conversation.id },
        data: { guestName: req.body.guestName },
      });
    }

    await prisma.message.create({
      data: {
        conversationId: conversation.id,
        role: 'GUEST',
        content: req.body.content,
      },
    });

    const history = await prisma.message.findMany({
      where: { conversationId: conversation.id },
      orderBy: { createdAt: 'asc' },
      take: 20,
    });

    const assistant = new AssistantService(hotelId);
    const response = await assistant.processMessage(
      conversation.id,
      req.body.content,
      history.map(m => ({ role: m.role, content: m.content })),
      { name: conversation.guestName || undefined, email: conversation.guestEmail || undefined, phone: conversation.guestPhone || undefined }
    );

    const assistantMessage = await prisma.message.create({
      data: {
        conversationId: conversation.id,
        role: 'ASSISTANT',
        content: response.content,
        metadata: response.metadata || {},
        sources: response.sources,
      },
    });

    if (response.suggestedActions?.includes('create_enquiry') || response.metadata?.action === 'check_availability') {
      // The frontend will handle the enquiry creation flow
    }

    if (response.suggestedActions?.includes('create_service_request') || response.metadata?.action === 'create_service_request') {
      const serviceRequestService = new ServiceRequestService(hotelId);
      if (response.metadata?.serviceId) {
        await serviceRequestService.createRequest({
          hotelId,
          conversationId: conversation.id,
          serviceId: response.metadata.serviceId as string,
          guestName: conversation.guestName || 'Guest',
          description: req.body.content,
        });
      }
    }

    if (response.needsClarification && response.clarificationQuestions) {
      // Questions are included in the response for the frontend to show
    }

    res.json({
      conversation: {
        id: conversation.id,
        guestName: conversation.guestName,
        guestEmail: conversation.guestEmail,
        language: conversation.language,
        status: conversation.status,
      },
      message: {
        id: assistantMessage.id,
        role: 'ASSISTANT',
        content: response.content,
        sources: response.sources,
        metadata: response.metadata,
        needsClarification: response.needsClarification,
        clarificationQuestions: response.clarificationQuestions,
        suggestedActions: response.suggestedActions,
        createdAt: assistantMessage.createdAt,
      },
    });
  } catch (error) {
    console.error('Conversation error:', error);
    res.status(500).json({ error: 'Failed to process message' });
  }
});

router.get('/:id', authenticate, async (req: AuthRequest, res) => {
  try {
    const conversation = await prisma.conversation.findFirst({
      where: { id: req.params.id, hotelId: req.user!.hotelId },
      include: {
        messages: { orderBy: { createdAt: 'asc' } },
        enquiries: { include: { roomType: true } },
      },
    });

    if (!conversation) {
      return res.status(404).json({ error: 'Conversation not found' });
    }

    res.json(conversation);
  } catch (error) {
    console.error('Get conversation error:', error);
    res.status(500).json({ error: 'Failed to fetch conversation' });
  }
});

router.get('/', authenticate, async (req: AuthRequest, res) => {
  try {
    const { status, limit = '50', offset = '0' } = req.query;
    const where: any = { hotelId: req.user!.hotelId };
    if (status) where.status = status;

    const [conversations, total] = await Promise.all([
      prisma.conversation.findMany({
        where,
        include: {
          messages: { orderBy: { createdAt: 'desc' }, take: 1 },
          enquiries: { select: { id: true, status: true } },
        },
        orderBy: { updatedAt: 'desc' },
        take: parseInt(limit as string),
        skip: parseInt(offset as string),
      }),
      prisma.conversation.count({ where }),
    ]);

    res.json({ conversations, total });
  } catch (error) {
    console.error('List conversations error:', error);
    res.status(500).json({ error: 'Failed to list conversations' });
  }
});

router.put('/:id/status', authenticate, async (req: AuthRequest, res) => {
  try {
    const { status } = req.body;
    const conversation = await prisma.conversation.update({
      where: { id: req.params.id, hotelId: req.user!.hotelId },
      data: { status },
    });
    res.json(conversation);
  } catch (error) {
    console.error('Update conversation status error:', error);
    res.status(500).json({ error: 'Failed to update conversation status' });
  }
});

router.post('/:id/assign', authenticate, async (req: AuthRequest, res) => {
  try {
    const conversation = await prisma.conversation.update({
      where: { id: req.params.id, hotelId: req.user!.hotelId },
      data: { status: 'WAITING_STAFF' },
    });

    await prisma.internalNote.create({
      data: {
        hotelId: req.user!.hotelId,
        staffMemberId: req.user!.id,
        content: `Conversation assigned to staff for follow-up`,
      },
    });

    res.json(conversation);
  } catch (error) {
    console.error('Assign conversation error:', error);
    res.status(500).json({ error: 'Failed to assign conversation' });
  }
});

const enquirySchema = z.object({
  checkInDate: z.string().datetime(),
  checkOutDate: z.string().datetime(),
  adults: z.number().int().min(1).max(10),
  children: z.number().int().min(0).max(10).optional(),
  roomTypeId: z.string().optional(),
  specialRequests: z.string().optional(),
  guestName: z.string().min(1).max(100),
  guestEmail: z.string().email(),
  guestPhone: z.string().optional(),
  conversationId: z.string().optional(),
});

router.post('/enquiries', optionalAuth, validate(enquirySchema), async (req: AuthRequest, res) => {
  try {
    const hotelId = req.user?.hotelId || req.body.hotelId;
    
    if (!hotelId) {
      return res.status(400).json({ error: 'Hotel ID required' });
    }

    const checkIn = new Date(req.body.checkInDate);
    const checkOut = new Date(req.body.checkOutDate);

    if (checkIn >= checkOut) {
      return res.status(400).json({ error: 'Check-out must be after check-in' });
    }

    if (checkIn < new Date()) {
      return res.status(400).json({ error: 'Check-in date cannot be in the past' });
    }

    const reservationService = new ReservationService(hotelId);
    const { enquiry, isDuplicate } = await reservationService.createEnquiry({
      hotelId,
      conversationId: req.body.conversationId,
      checkInDate: checkIn,
      checkOutDate: checkOut,
      adults: req.body.adults,
      children: req.body.children || 0,
      roomTypeId: req.body.roomTypeId,
      specialRequests: req.body.specialRequests,
      guestName: req.body.guestName,
      guestEmail: req.body.guestEmail,
      guestPhone: req.body.guestPhone,
      source: 'CHAT',
    });

    if (req.body.conversationId) {
      await prisma.conversation.update({
        where: { id: req.body.conversationId },
        data: { status: 'WAITING_STAFF' },
      });
    }

    res.status(201).json({ enquiry, isDuplicate, demoMode: true });
  } catch (error) {
    console.error('Create enquiry error:', error);
    res.status(500).json({ error: 'Failed to create enquiry' });
  }
});

router.get('/enquiries', authenticate, async (req: AuthRequest, res) => {
  try {
    const reservationService = new ReservationService(req.user!.hotelId);
    const { status, assignedToId, dateFrom, dateTo, limit, offset } = req.query;
    const result = await reservationService.getEnquiries({
      status: status as string,
      assignedToId: assignedToId as string,
      dateFrom: dateFrom ? new Date(dateFrom as string) : undefined,
      dateTo: dateTo ? new Date(dateTo as string) : undefined,
      limit: limit ? parseInt(limit as string) : 50,
      offset: offset ? parseInt(offset as string) : 0,
    });
    res.json(result);
  } catch (error) {
    console.error('Get enquiries error:', error);
    res.status(500).json({ error: 'Failed to fetch enquiries' });
  }
});

router.put('/enquiries/:id', authenticate, async (req: AuthRequest, res) => {
  try {
    const { status, notes } = req.body;
    const reservationService = new ReservationService(req.user!.hotelId);
    const enquiry = await reservationService.updateEnquiryStatus(
      req.params.id,
      status,
      req.user!.id,
      notes
    );
    res.json(enquiry);
  } catch (error) {
    console.error('Update enquiry error:', error);
    res.status(500).json({ error: 'Failed to update enquiry' });
  }
});

router.post('/enquiries/:id/confirm', authenticate, async (req: AuthRequest, res) => {
  try {
    const { providerConfirmation } = req.body;
    const reservationService = new ReservationService(req.user!.hotelId);
    const enquiry = await reservationService.confirmReservation(
      req.params.id,
      providerConfirmation,
      req.user!.id
    );
    res.json(enquiry);
  } catch (error) {
    console.error('Confirm reservation error:', error);
    res.status(500).json({ error: 'Failed to confirm reservation' });
  }
});

router.get('/availability', optionalAuth, async (req: AuthRequest, res) => {
  try {
    const hotelId = req.user?.hotelId || req.query.hotelId as string;
    
    if (!hotelId) {
      return res.status(400).json({ error: 'Hotel ID required' });
    }

    const { checkInDate, checkOutDate, adults, children, roomTypeId } = req.query;
    
    if (!checkInDate || !checkOutDate || !adults) {
      return res.status(400).json({ error: 'Missing required parameters' });
    }

    const checkIn = new Date(checkInDate as string);
    const checkOut = new Date(checkOutDate as string);

    if (checkIn >= checkOut) {
      return res.status(400).json({ error: 'Check-out must be after check-in' });
    }

    const reservationService = new ReservationService(hotelId);
    const availability = await reservationService.checkAvailability({
      checkInDate: checkIn,
      checkOutDate: checkOut,
      adults: parseInt(adults as string),
      children: parseInt(children as string) || 0,
      roomTypeId: roomTypeId as string,
    });

    res.json({ availability, demoMode: true });
  } catch (error) {
    console.error('Check availability error:', error);
    res.status(500).json({ error: 'Failed to check availability' });
  }
});

const serviceRequestSchema = z.object({
  serviceId: z.string(),
  guestName: z.string().min(1).max(100),
  guestRoom: z.string().optional(),
  description: z.string().min(1).max(2000),
  priority: z.enum(['LOW', 'MEDIUM', 'HIGH', 'URGENT']).optional(),
  conversationId: z.string().optional(),
});

router.post('/service-requests', optionalAuth, validate(serviceRequestSchema), async (req: AuthRequest, res) => {
  try {
    const hotelId = req.user?.hotelId || req.body.hotelId;
    
    if (!hotelId) {
      return res.status(400).json({ error: 'Hotel ID required' });
    }

    const serviceRequestService = new ServiceRequestService(hotelId);
    const request = await serviceRequestService.createRequest({
      hotelId,
      conversationId: req.body.conversationId,
      serviceId: req.body.serviceId,
      guestName: req.body.guestName,
      guestRoom: req.body.guestRoom,
      description: req.body.description,
      priority: req.body.priority,
    });

    res.status(201).json(request);
  } catch (error) {
    console.error('Create service request error:', error);
    res.status(500).json({ error: 'Failed to create service request' });
  }
});

router.get('/service-requests', authenticate, async (req: AuthRequest, res) => {
  try {
    const serviceRequestService = new ServiceRequestService(req.user!.hotelId);
    const { status, assignedToId, priority, serviceId, dateFrom, dateTo, limit, offset } = req.query;
    const result = await serviceRequestService.getRequests({
      status: status as string,
      assignedToId: assignedToId as string,
      priority: priority as string,
      serviceId: serviceId as string,
      dateFrom: dateFrom ? new Date(dateFrom as string) : undefined,
      dateTo: dateTo ? new Date(dateTo as string) : undefined,
      limit: limit ? parseInt(limit as string) : 50,
      offset: offset ? parseInt(offset as string) : 0,
    });
    res.json(result);
  } catch (error) {
    console.error('Get service requests error:', error);
    res.status(500).json({ error: 'Failed to fetch service requests' });
  }
});

router.put('/service-requests/:id', authenticate, async (req: AuthRequest, res) => {
  try {
    const { status, notes } = req.body;
    const serviceRequestService = new ServiceRequestService(req.user!.hotelId);
    const request = await serviceRequestService.updateStatus(
      req.params.id,
      status,
      req.user!.id,
      notes
    );
    res.json(request);
  } catch (error) {
    console.error('Update service request error:', error);
    res.status(500).json({ error: 'Failed to update service request' });
  }
});

router.post('/service-requests/:id/assign', authenticate, async (req: AuthRequest, res) => {
  try {
    const { staffId } = req.body;
    const serviceRequestService = new ServiceRequestService(req.user!.hotelId);
    const request = await serviceRequestService.assignRequest(
      req.params.id,
      staffId,
      req.user!.id
    );
    res.json(request);
  } catch (error) {
    console.error('Assign service request error:', error);
    res.status(500).json({ error: 'Failed to assign service request' });
  }
});

router.post('/service-requests/:id/notes', authenticate, async (req: AuthRequest, res) => {
  try {
    const { content, isPrivate } = req.body;
    const serviceRequestService = new ServiceRequestService(req.user!.hotelId);
    const note = await serviceRequestService.addNote(
      req.params.id,
      req.user!.id,
      content,
      isPrivate !== false
    );
    res.json(note);
  } catch (error) {
    console.error('Add note error:', error);
    res.status(500).json({ error: 'Failed to add note' });
  }
});

export default router;