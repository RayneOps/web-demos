import { config } from '../config';
import { prisma } from '../utils/prisma';

interface FaqMatch {
  id: string;
  question: string;
  answer: string;
  category: string;
  tags: string[];
  similarity: number;
}

interface AssistantResponse {
  content: string;
  sources: string[];
  needsClarification: boolean;
  clarificationQuestions?: string[];
  suggestedActions?: string[];
  metadata?: Record<string, unknown>;
}

class AssistantService {
  private hotelId: string;

  constructor(hotelId: string) {
    this.hotelId = hotelId;
  }

  async processMessage(
    conversationId: string,
    guestMessage: string,
    conversationHistory: { role: string; content: string }[],
    guestInfo?: { name?: string; email?: string; phone?: string }
  ): Promise<AssistantResponse> {
    const hotel = await prisma.hotel.findUnique({
      where: { id: this.hotelId },
      include: {
        faqs: { where: { isPublished: true } },
        policies: { where: { isActive: true } },
        roomTypes: { where: { isActive: true } },
        services: { where: { isActive: true } },
      },
    });

    if (!hotel) {
      throw new Error('Hotel not found');
    }

    const faqMatches = await this.findRelevantFaqs(guestMessage, hotel.faqs);
    const policyMatches = await this.findRelevantPolicies(guestMessage, hotel.policies);

    if (faqMatches.length > 0 && faqMatches[0].similarity > 0.7) {
      return this.generateFaqResponse(faqMatches[0], guestMessage, conversationHistory);
    }

    if (this.isReservationEnquiry(guestMessage)) {
      return this.handleReservationEnquiry(guestMessage, conversationHistory, hotel);
    }

    if (this.isServiceRequest(guestMessage)) {
      return this.handleServiceRequest(guestMessage, conversationHistory, hotel);
    }

    return this.generateContextualResponse(
      guestMessage,
      conversationHistory,
      hotel,
      faqMatches,
      policyMatches,
      guestInfo
    );
  }

  private async findRelevantFaqs(
    query: string,
    faqs: { id: string; question: string; answer: string; category: string; tags: string[] }[]
  ): Promise<FaqMatch[]> {
    const queryLower = query.toLowerCase();
    const matches: FaqMatch[] = [];

    for (const faq of faqs) {
      let similarity = 0;
      const questionLower = faq.question.toLowerCase();
      const answerLower = faq.answer.toLowerCase();
      const tagsLower = faq.tags.map(t => t.toLowerCase());

      if (questionLower.includes(queryLower) || queryLower.includes(questionLower)) {
        similarity += 0.5;
      }

      const queryWords = queryLower.split(/\s+/);
      const questionWords = questionLower.split(/\s+/);
      const commonWords = queryWords.filter(w => questionWords.includes(w));
      similarity += (commonWords.length / Math.max(queryWords.length, questionWords.length)) * 0.3;

      const tagMatches = queryWords.filter(w => tagsLower.some(t => t.includes(w)));
      similarity += (tagMatches.length / queryWords.length) * 0.2;

      if (similarity > 0.3) {
        matches.push({ ...faq, similarity });
      }
    }

    return matches.sort((a, b) => b.similarity - a.similarity);
  }

  private async findRelevantPolicies(
    query: string,
    policies: { title: string; content: string; category: string }[]
  ): Promise<{ title: string; content: string; category: string; similarity: number }[]> {
    const queryLower = query.toLowerCase();
    const matches = [];

    for (const policy of policies) {
      let similarity = 0;
      const titleLower = policy.title.toLowerCase();
      const contentLower = policy.content.toLowerCase();

      if (titleLower.includes(queryLower)) similarity += 0.6;
      if (contentLower.includes(queryLower)) similarity += 0.3;

      const queryWords = queryLower.split(/\s+/);
      const titleWords = titleLower.split(/\s+/);
      const commonWords = queryWords.filter(w => titleWords.includes(w));
      similarity += (commonWords.length / Math.max(queryWords.length, titleWords.length)) * 0.1;

      if (similarity > 0.2) {
        matches.push({ ...policy, similarity });
      }
    }

    return matches.sort((a, b) => b.similarity - a.similarity);
  }

  private isReservationEnquiry(message: string): boolean {
    const keywords = [
      'book', 'reserve', 'reservation', 'room', 'stay', 'night', 'check-in', 'checkin',
      'check-out', 'checkout', 'available', 'availability', 'date', 'arrive', 'depart'
    ];
    const lower = message.toLowerCase();
    return keywords.some(k => lower.includes(k));
  }

  private isServiceRequest(message: string): boolean {
    const keywords = [
      'towel', 'housekeeping', 'clean', 'maintenance', 'fix', 'repair', 'broken',
      'late checkout', 'late check-out', 'extra', 'amenity', 'service', 'request',
      'pillow', 'blanket', 'toiletries', 'wifi', 'internet', 'ac', 'air conditioning',
      'heating', 'noise', 'complaint'
    ];
    const lower = message.toLowerCase();
    return keywords.some(k => lower.includes(k));
  }

  private async generateFaqResponse(
    match: FaqMatch,
    guestMessage: string,
    history: { role: string; content: string }[]
  ): Promise<AssistantResponse> {
    let content = match.answer;

    if (history.length === 0) {
      content = `Hello! ${content}`;
    }

    return {
      content,
      sources: [`FAQ: ${match.question}`],
      needsClarification: false,
      metadata: { faqId: match.id, category: match.category },
    };
  }

  private async handleReservationEnquiry(
    message: string,
    history: { role: string; content: string }[],
    hotel: {
      roomTypes: { id: string; name: string; capacity: number; basePrice: { toString: () => string }; amenities: string[] }[];
      checkInTime: string;
      checkOutTime: string;
      policies: { category: string; content: string }[];
    }
  ): Promise<AssistantResponse> {
    const hasDates = /\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2,4}|\d{4}[\/\-]\d{1,2}[\/\-]\d{1,2}|(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]* \d{1,2}/i.test(message);
    const hasOccupancy = /\b(\d+)\s*(adult|guest|person|people)\b/i.test(message) || /\b(\d+)\s*(child|kid)\b/i.test(message);

    if (!hasDates || !hasOccupancy) {
      const roomTypesList = hotel.roomTypes.map(rt => `${rt.name} (up to ${rt.capacity} guests, from $${rt.basePrice.toString()}/night)`).join(', ');
      return {
        content: `I'd be happy to help you with a reservation! To check availability, I'll need a few details:\n\n1. **Check-in and check-out dates**\n2. **Number of adults and children**\n3. **Room preference** (we have: ${roomTypesList})\n4. **Any special requests**\n\nCould you please provide your dates and party size?`,
        sources: ['Hotel room types', 'Check-in/out policy'],
        needsClarification: true,
        clarificationQuestions: [
          'What are your check-in and check-out dates?',
          'How many adults and children will be staying?',
          'Do you have a room type preference?',
        ],
        suggestedActions: ['provide_dates', 'provide_occupancy', 'view_room_types'],
      };
    }

    return {
      content: `Great, I have enough information to check availability for you. Let me look up what's available for your dates.\n\n**Note:** In demo mode, availability is shown as **unverified**. A real reservation system connection is required for confirmed availability and booking.`,
      sources: ['Hotel room types', 'Availability system (demo)'],
      needsClarification: false,
      suggestedActions: ['check_availability', 'create_enquiry'],
      metadata: { action: 'check_availability', demoMode: true },
    };
  }

  private async handleServiceRequest(
    message: string,
    history: { role: string; content: string }[],
    hotel: { services: { id: string; name: string; category: string }[] }
  ): Promise<AssistantResponse> {
    const serviceKeywords: Record<string, string[]> = {
      housekeeping: ['towel', 'clean', 'housekeeping', 'pillow', 'blanket', 'toiletries', 'amenity'],
      maintenance: ['fix', 'repair', 'broken', 'maintenance', 'ac', 'air conditioning', 'heating', 'wifi', 'internet', 'tv'],
      front_desk: ['late checkout', 'late check-out', 'early check-in', 'early checkin', 'luggage', 'transport'],
      dining: ['restaurant', 'breakfast', 'dinner', 'room service', 'food', 'menu'],
    };

    let matchedService: { id: string; name: string; category: string } | null = null;
    const lower = message.toLowerCase();

    for (const [category, keywords] of Object.entries(serviceKeywords)) {
      if (keywords.some(k => lower.includes(k))) {
        matchedService = hotel.services.find(s => s.category.toLowerCase() === category) || null;
        break;
      }
    }

    if (!matchedService) {
      matchedService = hotel.services.find(s => s.category.toLowerCase() === 'housekeeping') || hotel.services[0] || null;
    }

    if (matchedService) {
      return {
        content: `I'll create a service request for **${matchedService.name}** for you. Our team will be notified and someone will attend to this shortly.\n\nIs there anything specific you'd like me to note about this request?`,
        sources: ['Hotel services'],
        needsClarification: false,
        suggestedActions: ['create_service_request'],
        metadata: { action: 'create_service_request', serviceId: matchedService.id, serviceName: matchedService.name },
      };
    }

    return {
      content: 'I\'ll log your request and have our team follow up with you. Could you provide a bit more detail about what you need?',
      sources: [],
      needsClarification: true,
      clarificationQuestions: ['Can you describe what you need help with?', 'What is your room number?'],
    };
  }

  private async generateContextualResponse(
    message: string,
    history: { role: string; content: string }[],
    hotel: {
      name: string;
      checkInTime: string;
      checkOutTime: string;
      policies: { category: string; content: string }[];
      faqs: { question: string; answer: string }[];
    },
    faqMatches: FaqMatch[],
    policyMatches: { title: string; content: string; category: string; similarity: number }[],
    guestInfo?: { name?: string; email?: string; phone?: string }
  ): Promise<AssistantResponse> {
    const greeting = history.length === 0 ? `Hello! Welcome to ${hotel.name}. ` : '';
    const name = guestInfo?.name ? ` ${guestInfo.name}` : '';

    if (faqMatches.length > 0) {
      const topMatch = faqMatches[0];
      return {
        content: `${greeting}${topMatch.answer}`,
        sources: [`FAQ: ${topMatch.question}`],
        needsClarification: false,
        metadata: { faqId: topMatch.id },
      };
    }

    if (policyMatches.length > 0) {
      const topMatch = policyMatches[0];
      return {
        content: `${greeting}Based on our ${topMatch.category} policy: ${topMatch.content}`,
        sources: [`Policy: ${topMatch.title}`],
        needsClarification: false,
        metadata: { policyCategory: topMatch.category },
      };
    }

    const lower = message.toLowerCase();
    if (lower.includes('check-in') || lower.includes('checkin')) {
      return {
        content: `${greeting}Our check-in time is **${hotel.checkInTime}** and check-out is **${hotel.checkOutTime}**. Early check-in and late check-out may be available upon request (subject to availability and possible fees).`,
        sources: ['Hotel check-in/out policy'],
        needsClarification: false,
      };
    }

    if (lower.includes('parking')) {
      const parkingPolicy = hotel.policies.find(p => p.category.toLowerCase().includes('parking'));
      if (parkingPolicy) {
        return {
          content: `${greeting}${parkingPolicy.content}`,
          sources: ['Parking policy'],
          needsClarification: false,
        };
      }
    }

    if (lower.includes('pet') || lower.includes('dog') || lower.includes('cat')) {
      const petPolicy = hotel.policies.find(p => p.category.toLowerCase().includes('pet'));
      if (petPolicy) {
        return {
          content: `${greeting}${petPolicy.content}`,
          sources: ['Pet policy'],
          needsClarification: false,
        };
      }
    }

    if (lower.includes('cancel') || lower.includes('refund')) {
      const cancelPolicy = hotel.policies.find(p => p.category.toLowerCase().includes('cancel'));
      if (cancelPolicy) {
        return {
          content: `${greeting}${cancelPolicy.content}`,
          sources: ['Cancellation policy'],
          needsClarification: false,
        };
      }
    }

    if (lower.includes('restaurant') || lower.includes('dining') || lower.includes('breakfast') || lower.includes('food')) {
      const diningPolicy = hotel.policies.find(p => p.category.toLowerCase().includes('dining') || p.category.toLowerCase().includes('restaurant'));
      if (diningPolicy) {
        return {
          content: `${greeting}${diningPolicy.content}`,
          sources: ['Dining information'],
          needsClarification: false,
        };
      }
    }

    if (lower.includes('accessib') || lower.includes('disab') || lower.includes('wheelchair')) {
      const accessPolicy = hotel.policies.find(p => p.category.toLowerCase().includes('accessib'));
      if (accessPolicy) {
        return {
          content: `${greeting}${accessPolicy.content}`,
          sources: ['Accessibility information'],
          needsClarification: false,
        };
      }
    }

    return {
      content: `${greeting}Thank you for your message${name}! I'm here to help with any questions about your stay. You can ask me about:\n\n• Check-in/check-out times\n• Room types and amenities\n• Hotel policies (cancellation, pets, parking, etc.)\n• Restaurant and dining options\n• Accessibility features\n• Local area information\n• Service requests (housekeeping, maintenance, etc.)\n• Reservation enquiries\n\nHow can I assist you today?`,
      sources: [],
      needsClarification: false,
      suggestedActions: ['ask_policy', 'ask_rooms', 'make_enquiry', 'request_service'],
    };
  }
}

export { AssistantService };