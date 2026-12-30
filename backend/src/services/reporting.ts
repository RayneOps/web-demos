import { prisma } from '../utils/prisma';

interface ReportFilters {
  hotelId: string;
  periodStart: Date;
  periodEnd: Date;
}

export class ReportingService {
  private hotelId: string;

  constructor(hotelId: string) {
    this.hotelId = hotelId;
  }

  async getEnquiryVolume(filters: ReportFilters) {
    const enquiries = await prisma.enquiry.groupBy({
      by: ['status'],
      where: {
        hotelId: this.hotelId,
        createdAt: { gte: filters.periodStart, lte: filters.periodEnd },
      },
      _count: { id: true },
    });

    const total = enquiries.reduce((sum, e) => sum + e._count.id, 0);
    const byStatus = enquiries.reduce((acc, e) => ({ ...acc, [e.status]: e._count.id }), {});

    return { total, byStatus };
  }

  async getCategoryBreakdown(filters: ReportFilters) {
    const conversations = await prisma.conversation.groupBy({
      by: ['category'],
      where: {
        hotelId: this.hotelId,
        createdAt: { gte: filters.periodStart, lte: filters.periodEnd },
        category: { not: null },
      },
      _count: { id: true },
    });

    return conversations.map(c => ({ category: c.category || 'Uncategorized', count: c._count.id }));
  }

  async getResponseStatus(filters: ReportFilters) {
    const conversations = await prisma.conversation.groupBy({
      by: ['status'],
      where: {
        hotelId: this.hotelId,
        createdAt: { gte: filters.periodStart, lte: filters.periodEnd },
      },
      _count: { id: true },
    });

    return conversations.map(c => ({ status: c.status, count: c._count.id }));
  }

  async getHandoffCount(filters: ReportFilters) {
    const count = await prisma.conversation.count({
      where: {
        hotelId: this.hotelId,
        createdAt: { gte: filters.periodStart, lte: filters.periodEnd },
        status: { in: ['WAITING_STAFF', 'ESCALATED'] },
      },
    });

    const enquiriesAssigned = await prisma.enquiry.count({
      where: {
        hotelId: this.hotelId,
        createdAt: { gte: filters.periodStart, lte: filters.periodEnd },
        assignedToId: { not: null },
      },
    });

    return { chatHandoffs: count, enquiryAssignments: enquiriesAssigned, total: count + enquiriesAssigned };
  }

  async getUnresolvedRequests(filters: ReportFilters) {
    const serviceRequests = await prisma.serviceRequest.count({
      where: {
        hotelId: this.hotelId,
        createdAt: { gte: filters.periodStart, lte: filters.periodEnd },
        status: { in: ['PENDING', 'ASSIGNED', 'IN_PROGRESS'] },
      },
    });

    const conversations = await prisma.conversation.count({
      where: {
        hotelId: this.hotelId,
        createdAt: { gte: filters.periodStart, lte: filters.periodEnd },
        status: { in: ['ACTIVE', 'WAITING_STAFF'] },
      },
    });

    return { serviceRequests, conversations, total: serviceRequests + conversations };
  }

  async getServiceRequestVolume(filters: ReportFilters) {
    const requests = await prisma.serviceRequest.groupBy({
      by: ['status', 'priority'],
      where: {
        hotelId: this.hotelId,
        createdAt: { gte: filters.periodStart, lte: filters.periodEnd },
      },
      _count: { id: true },
    });

    const byStatus = requests.reduce((acc, r) => {
      acc[r.status] = (acc[r.status] || 0) + r._count.id;
      return acc;
    }, {} as Record<string, number>);

    const byPriority = requests.reduce((acc, r) => {
      acc[r.priority] = (acc[r.priority] || 0) + r._count.id;
      return acc;
    }, {} as Record<string, number>);

    return { byStatus, byPriority, total: requests.reduce((sum, r) => sum + r._count.id, 0) };
  }

  async getConversionRate(filters: ReportFilters) {
    const totalEnquiries = await prisma.enquiry.count({
      where: {
        hotelId: this.hotelId,
        createdAt: { gte: filters.periodStart, lte: filters.periodEnd },
      },
    });

    const confirmed = await prisma.enquiry.count({
      where: {
        hotelId: this.hotelId,
        createdAt: { gte: filters.periodStart, lte: filters.periodEnd },
        status: 'CONFIRMED',
      },
    });

    const enquiriesSent = await prisma.enquiry.count({
      where: {
        hotelId: this.hotelId,
        createdAt: { gte: filters.periodStart, lte: filters.periodEnd },
        status: { in: ['ENQUIRY_SENT', 'CONFIRMED'] },
      },
    });

    return {
      totalEnquiries,
      confirmed,
      enquiriesSent,
      conversionRate: totalEnquiries > 0 ? (confirmed / totalEnquiries) * 100 : 0,
      enquiryToSentRate: totalEnquiries > 0 ? (enquiriesSent / totalEnquiries) * 100 : 0,
    };
  }

  async getFullReport(filters: ReportFilters) {
    const [
      enquiryVolume,
      categoryBreakdown,
      responseStatus,
      handoffCount,
      unresolvedRequests,
      serviceRequestVolume,
      conversionRate,
    ] = await Promise.all([
      this.getEnquiryVolume(filters),
      this.getCategoryBreakdown(filters),
      this.getResponseStatus(filters),
      this.getHandoffCount(filters),
      this.getUnresolvedRequests(filters),
      this.getServiceRequestVolume(filters),
      this.getConversionRate(filters),
    ]);

    return {
      period: { start: filters.periodStart, end: filters.periodEnd },
      enquiryVolume,
      categoryBreakdown,
      responseStatus,
      handoffCount,
      unresolvedRequests,
      serviceRequestVolume,
      conversionRate,
      generatedAt: new Date(),
    };
  }

  async saveReport(type: string, filters: ReportFilters, data: any) {
    return prisma.report.create({
      data: {
        hotelId: this.hotelId,
        type: type as any,
        periodStart: filters.periodStart,
        periodEnd: filters.periodEnd,
        data,
      },
    });
  }
}