import { prisma } from '../utils/prisma';

interface ServiceRequestData {
  hotelId: string;
  conversationId?: string;
  serviceId: string;
  guestName: string;
  guestRoom?: string;
  description: string;
  priority?: 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';
}

export class ServiceRequestService {
  private hotelId: string;

  constructor(hotelId: string) {
    this.hotelId = hotelId;
  }

  async createRequest(data: ServiceRequestData) {
    const service = await prisma.service.findUnique({
      where: { id: data.serviceId },
    });

    if (!service || service.hotelId !== this.hotelId) {
      throw new Error('Service not found');
    }

    const request = await prisma.serviceRequest.create({
      data: {
        hotelId: this.hotelId,
        conversationId: data.conversationId,
        serviceId: data.serviceId,
        guestName: data.guestName,
        guestRoom: data.guestRoom,
        description: data.description,
        priority: data.priority || 'MEDIUM',
        status: 'PENDING',
      },
      include: {
        service: true,
        assignedTo: true,
        conversation: true,
      },
    });

    await this.notifyStaff(request);

    return request;
  }

  private async notifyStaff(request: any) {
    const staff = await prisma.staffMember.findMany({
      where: { hotelId: this.hotelId, isActive: true },
    });

    for (const member of staff) {
      await prisma.internalNote.create({
        data: {
          hotelId: this.hotelId,
          staffMemberId: member.id,
          serviceRequestId: request.id,
          content: `New service request: ${request.service.name} for ${request.guestName}${request.guestRoom ? ` (Room ${request.guestRoom})` : ''} - ${request.description}`,
        },
      });
    }
  }

  async getRequests(filters: {
    status?: string;
    assignedToId?: string;
    priority?: string;
    serviceId?: string;
    dateFrom?: Date;
    dateTo?: Date;
    limit?: number;
    offset?: number;
  }) {
    const where: any = { hotelId: this.hotelId };
    if (filters.status) where.status = filters.status;
    if (filters.assignedToId) where.assignedToId = filters.assignedToId;
    if (filters.priority) where.priority = filters.priority;
    if (filters.serviceId) where.serviceId = filters.serviceId;
    if (filters.dateFrom || filters.dateTo) {
      where.createdAt = {};
      if (filters.dateFrom) where.createdAt.gte = filters.dateFrom;
      if (filters.dateTo) where.createdAt.lte = filters.dateTo;
    }

    const [requests, total] = await Promise.all([
      prisma.serviceRequest.findMany({
        where,
        include: { service: true, assignedTo: true, conversation: true, notes: { include: { staffMember: true } } },
        orderBy: [{ priority: 'desc' }, { createdAt: 'asc' }],
        take: filters.limit || 50,
        skip: filters.offset || 0,
      }),
      prisma.serviceRequest.count({ where }),
    ]);

    return { requests, total };
  }

  async updateStatus(requestId: string, status: string, staffId: string, notes?: string) {
    const updateData: any = { status: status as any };
    if (status === 'RESOLVED') updateData.resolvedAt = new Date();

    const request = await prisma.serviceRequest.update({
      where: { id: requestId },
      data: updateData,
      include: { service: true, assignedTo: true, notes: { include: { staffMember: true } } },
    });

    if (notes) {
      await prisma.internalNote.create({
        data: {
          hotelId: this.hotelId,
          staffMemberId: staffId,
          serviceRequestId: requestId,
          content: notes,
        },
      });
    }

    return request;
  }

  async assignRequest(requestId: string, staffId: string, assignedById: string) {
    const request = await prisma.serviceRequest.update({
      where: { id: requestId },
      data: { assignedToId: staffId, status: 'ASSIGNED' },
      include: { service: true, assignedTo: true },
    });

    await prisma.internalNote.create({
      data: {
        hotelId: this.hotelId,
        staffMemberId: assignedById,
        serviceRequestId: requestId,
        content: `Assigned to ${request.assignedTo?.name}`,
      },
    });

    return request;
  }

  async addNote(requestId: string, staffId: string, content: string, isPrivate = true) {
    return prisma.internalNote.create({
      data: {
        hotelId: this.hotelId,
        staffMemberId: staffId,
        serviceRequestId: requestId,
        content,
        isPrivate,
      },
      include: { staffMember: true },
    });
  }
}