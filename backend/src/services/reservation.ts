import { config } from '../config';
import { prisma } from '../utils/prisma';

interface AvailabilityResult {
  roomTypeId: string;
  roomTypeName: string;
  available: boolean;
  count: number;
  pricePerNight: number;
  currency: string;
  verified: boolean;
  message?: string;
}

interface EnquiryData {
  hotelId: string;
  conversationId?: string;
  checkInDate: Date;
  checkOutDate: Date;
  adults: number;
  children: number;
  roomTypeId?: string;
  specialRequests?: string;
  guestName: string;
  guestEmail: string;
  guestPhone?: string;
  source?: 'CHAT' | 'WIDGET' | 'EMAIL' | 'PHONE' | 'WALK_IN';
}

export class ReservationService {
  private hotelId: string;

  constructor(hotelId: string) {
    this.hotelId = hotelId;
  }

  async checkAvailability(data: {
    checkInDate: Date;
    checkOutDate: Date;
    adults: number;
    children: number;
    roomTypeId?: string;
  }): Promise<AvailabilityResult[]> {
    const hotel = await prisma.hotel.findUnique({
      where: { id: this.hotelId },
      include: {
        roomTypes: {
          where: { isActive: true, ...(data.roomTypeId ? { id: data.roomTypeId } : {}) },
        },
      },
    });

    if (!hotel) {
      throw new Error('Hotel not found');
    }

    if (config.demo.mode || !config.reservation.providerUrl) {
      return this.getDemoAvailability(hotel, data);
    }

    return this.getRealAvailability(hotel, data);
  }

  private getDemoAvailability(
    hotel: { roomTypes: { id: string; name: string; capacity: number; basePrice: { toString: () => string }; currency: string }[]; currency: string },
    data: { checkInDate: Date; checkOutDate: Date; adults: number; children: number }
  ): AvailabilityResult[] {
    const totalGuests = data.adults + data.children;
    const nights = Math.ceil((data.checkOutDate.getTime() - data.checkInDate.getTime()) / (1000 * 60 * 60 * 24));

    return hotel.roomTypes.map(rt => ({
      roomTypeId: rt.id,
      roomTypeName: rt.name,
      available: rt.capacity >= totalGuests,
      count: rt.capacity >= totalGuests ? Math.floor(Math.random() * 3) + 1 : 0,
      pricePerNight: parseFloat(rt.basePrice.toString()),
      currency: hotel.currency,
      verified: false,
      message: 'Demo mode: Availability is UNVERIFIED. Connect a real PMS for confirmed availability.',
    }));
  }

  private async getRealAvailability(
    hotel: { roomTypes: { id: string; name: string }[] },
    data: { checkInDate: Date; checkOutDate: Date; adults: number; children: number }
  ): Promise<AvailabilityResult[]> {
    try {
      const response = await fetch(`${config.reservation.providerUrl}/availability`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${config.reservation.apiKey}`,
        },
        body: JSON.stringify({
          hotelId: this.hotelId,
          checkIn: data.checkInDate.toISOString().split('T')[0],
          checkOut: data.checkOutDate.toISOString().split('T')[0],
          adults: data.adults,
          children: data.children,
        }),
      });

      if (!response.ok) {
        throw new Error(`Provider error: ${response.statusText}`);
      }

      const result = await response.json();
      return result.map((r: any) => ({
        ...r,
        verified: true,
      }));
    } catch (error) {
      console.error('Availability check failed:', error);
      return this.getDemoAvailability(
        { roomTypes: hotel.roomTypes.map(rt => ({ ...rt, capacity: 2, basePrice: { toString: () => '100' }, currency: 'USD' })), currency: 'USD' },
        data
      );
    }
  }

  async createEnquiry(data: EnquiryData) {
    const existing = await prisma.enquiry.findFirst({
      where: {
        hotelId: this.hotelId,
        guestEmail: data.guestEmail,
        checkInDate: data.checkInDate,
        checkOutDate: data.checkOutDate,
        status: { in: ['PENDING', 'AVAILABILITY_CHECKING', 'AVAILABLE', 'ENQUIRY_SENT'] },
      },
    });

    if (existing) {
      return { enquiry: existing, isDuplicate: true };
    }

    const enquiry = await prisma.enquiry.create({
      data: {
        ...data,
        status: 'PENDING',
      },
      include: {
        roomType: true,
        assignedTo: true,
      },
    });

    await this.notifyStaff(enquiry);

    return { enquiry, isDuplicate: false };
  }

  private async notifyStaff(enquiry: any) {
    const staff = await prisma.staffMember.findMany({
      where: { hotelId: this.hotelId, isActive: true },
    });

    for (const member of staff) {
      await prisma.internalNote.create({
        data: {
          hotelId: this.hotelId,
          staffMemberId: member.id,
          enquiryId: enquiry.id,
          content: `New reservation enquiry from ${enquiry.guestName} for ${enquiry.checkInDate.toISOString().split('T')[0]} to ${enquiry.checkOutDate.toISOString().split('T')[0]}`,
        },
      });
    }
  }

  async getEnquiries(filters: {
    status?: string;
    assignedToId?: string;
    dateFrom?: Date;
    dateTo?: Date;
    limit?: number;
    offset?: number;
  }) {
    const where: any = { hotelId: this.hotelId };
    if (filters.status) where.status = filters.status;
    if (filters.assignedToId) where.assignedToId = filters.assignedToId;
    if (filters.dateFrom || filters.dateTo) {
      where.createdAt = {};
      if (filters.dateFrom) where.createdAt.gte = filters.dateFrom;
      if (filters.dateTo) where.createdAt.lte = filters.dateTo;
    }

    const [enquiries, total] = await Promise.all([
      prisma.enquiry.findMany({
        where,
        include: { roomType: true, assignedTo: true, conversation: true },
        orderBy: { createdAt: 'desc' },
        take: filters.limit || 50,
        skip: filters.offset || 0,
      }),
      prisma.enquiry.count({ where }),
    ]);

    return { enquiries, total };
  }

  async updateEnquiryStatus(enquiryId: string, status: string, staffId: string, notes?: string) {
    const enquiry = await prisma.enquiry.update({
      where: { id: enquiryId },
      data: {
        status: status as any,
        assignedToId: staffId,
        notes: notes ? `${notes}\n---\nUpdated by staff at ${new Date().toISOString()}` : undefined,
      },
      include: { roomType: true, assignedTo: true },
    });

    await prisma.internalNote.create({
      data: {
        hotelId: this.hotelId,
        staffMemberId: staffId,
        enquiryId: enquiryId,
        content: `Status updated to ${status}${notes ? `: ${notes}` : ''}`,
      },
    });

    return enquiry;
  }

  async confirmReservation(enquiryId: string, providerConfirmation: any, staffId: string) {
    return this.updateEnquiryStatus(enquiryId, 'CONFIRMED', staffId, `Provider confirmation: ${JSON.stringify(providerConfirmation)}`);
  }
}