export interface Hotel {
  id: string;
  name: string;
  address: string;
  city: string;
  country: string;
  phone: string;
  email: string;
  checkInTime: string;
  checkOutTime: string;
  timezone: string;
  currency: string;
  businessHours: Record<string, any>;
  escalationContacts: EscalationContact[];
  supportedLanguages: string[];
  responseTone: string;
  roomTypes: RoomType[];
  amenities: Amenity[];
  services: Service[];
  faqs: Faq[];
  policies: Policy[];
  staffMembers: StaffMember[];
}

export interface RoomType {
  id: string;
  hotelId: string;
  name: string;
  description: string | null;
  capacity: number;
  basePrice: string;
  amenities: string[];
  images: string[];
  isActive: boolean;
}

export interface Amenity {
  id: string;
  hotelId: string;
  name: string;
  category: string;
  icon: string | null;
}

export interface Service {
  id: string;
  hotelId: string;
  name: string;
  description: string | null;
  category: string;
  isActive: boolean;
}

export interface Faq {
  id: string;
  hotelId: string;
  question: string;
  answer: string;
  category: string;
  language: string;
  tags: string[];
  isPublished: boolean;
  sortOrder: number;
}

export interface Policy {
  id: string;
  hotelId: string;
  title: string;
  content: string;
  category: string;
  language: string;
  isActive: boolean;
}

export interface StaffMember {
  id: string;
  hotelId: string;
  name: string;
  email: string;
  role: string;
  isActive: boolean;
}

export interface EscalationContact {
  name: string;
  role: string;
  phone?: string;
  email?: string;
}

export interface Conversation {
  id: string;
  hotelId: string;
  guestName: string | null;
  guestEmail: string | null;
  guestPhone: string | null;
  language: string;
  status: ConversationStatus;
  category: string | null;
  summary: string | null;
  metadata: Record<string, any>;
  createdAt: string;
  updatedAt: string;
  messages?: Message[];
  enquiries?: Enquiry[];
}

export type ConversationStatus = 'ACTIVE' | 'WAITING_STAFF' | 'RESOLVED' | 'CLOSED' | 'ESCALATED';

export interface Message {
  id: string;
  conversationId: string;
  role: MessageRole;
  content: string;
  metadata: Record<string, any>;
  sources: string[];
  createdAt: string;
}

export type MessageRole = 'GUEST' | 'ASSISTANT' | 'STAFF' | 'SYSTEM';

export interface Enquiry {
  id: string;
  hotelId: string;
  conversationId: string | null;
  checkInDate: string;
  checkOutDate: string;
  adults: number;
  children: number;
  roomTypeId: string | null;
  roomType: RoomType | null;
  specialRequests: string | null;
  guestName: string;
  guestEmail: string;
  guestPhone: string | null;
  status: EnquiryStatus;
  source: EnquirySource;
  assignedToId: string | null;
  assignedTo: StaffMember | null;
  notes: string | null;
  providerResponse: any;
  createdAt: string;
  updatedAt: string;
}

export type EnquiryStatus = 'PENDING' | 'AVAILABILITY_CHECKING' | 'AVAILABLE' | 'UNAVAILABLE' | 'ENQUIRY_SENT' | 'CONFIRMED' | 'CANCELLED' | 'EXPIRED';

export type EnquirySource = 'CHAT' | 'WIDGET' | 'EMAIL' | 'PHONE' | 'WALK_IN';

export interface ServiceRequest {
  id: string;
  hotelId: string;
  conversationId: string | null;
  serviceId: string;
  service: Service;
  guestName: string;
  guestRoom: string | null;
  description: string;
  priority: Priority;
  status: ServiceRequestStatus;
  assignedToId: string | null;
  assignedTo: StaffMember | null;
  resolvedAt: string | null;
  createdAt: string;
  updatedAt: string;
  notes: InternalNote[];
}

export type Priority = 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';

export type ServiceRequestStatus = 'PENDING' | 'ASSIGNED' | 'IN_PROGRESS' | 'RESOLVED' | 'CANCELLED';

export interface InternalNote {
  id: string;
  hotelId: string;
  staffMemberId: string;
  staffMember: StaffMember;
  enquiryId: string | null;
  serviceRequestId: string | null;
  content: string;
  isPrivate: boolean;
  createdAt: string;
}

export interface AvailabilityResult {
  roomTypeId: string;
  roomTypeName: string;
  available: boolean;
  count: number;
  pricePerNight: number;
  currency: string;
  verified: boolean;
  message?: string;
}

export interface AssistantResponse {
  content: string;
  sources: string[];
  needsClarification: boolean;
  clarificationQuestions?: string[];
  suggestedActions?: string[];
  metadata?: Record<string, any>;
}

export interface ReportData {
  period: { start: string; end: string };
  enquiryVolume: { total: number; byStatus: Record<string, number> };
  categoryBreakdown: { category: string; count: number }[];
  responseStatus: { status: string; count: number }[];
  handoffCount: { chatHandoffs: number; enquiryAssignments: number; total: number };
  unresolvedRequests: { serviceRequests: number; conversations: number; total: number };
  serviceRequestVolume: { byStatus: Record<string, number>; byPriority: Record<string, number>; total: number };
  conversionRate: { totalEnquiries: number; confirmed: number; enquiriesSent: number; conversionRate: number; enquiryToSentRate: number };
  generatedAt: string;
}

export interface User {
  id: string;
  hotelId: string;
  hotelName: string;
  email: string;
  name: string;
  role: string;
}

export interface AuthState {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
}