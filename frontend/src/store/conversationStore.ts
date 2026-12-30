import { create } from 'zustand';
import { Conversation, Message, Enquiry, ServiceRequest, AvailabilityResult } from '../types';

interface ConversationStore {
  currentConversation: Conversation | null;
  conversations: Conversation[];
  messages: Message[];
  enquiries: Enquiry[];
  serviceRequests: ServiceRequest[];
  availability: AvailabilityResult[];
  isLoading: boolean;
  error: string | null;

  setCurrentConversation: (conversation: Conversation | null) => void;
  setConversations: (conversations: Conversation[]) => void;
  addConversation: (conversation: Conversation) => void;
  updateConversation: (id: string, data: Partial<Conversation>) => void;
  setMessages: (messages: Message[]) => void;
  addMessage: (message: Message) => void;
  setEnquiries: (enquiries: Enquiry[]) => void;
  addEnquiry: (enquiry: Enquiry) => void;
  updateEnquiry: (id: string, data: Partial<Enquiry>) => void;
  setServiceRequests: (requests: ServiceRequest[]) => void;
  addServiceRequest: (request: ServiceRequest) => void;
  updateServiceRequest: (id: string, data: Partial<ServiceRequest>) => void;
  setAvailability: (availability: AvailabilityResult[]) => void;
  setLoading: (loading: boolean) => void;
  setError: (error: string | null) => void;
  clear: () => void;
}

export const useConversationStore = create<ConversationStore>((set) => ({
  currentConversation: null,
  conversations: [],
  messages: [],
  enquiries: [],
  serviceRequests: [],
  availability: [],
  isLoading: false,
  error: null,

  setCurrentConversation: (conversation) => set({ currentConversation: conversation }),
  setConversations: (conversations) => set({ conversations }),
  addConversation: (conversation) =>
    set((state) => ({ conversations: [conversation, ...state.conversations] })),
  updateConversation: (id, data) =>
    set((state) => ({
      conversations: state.conversations.map((c) => (c.id === id ? { ...c, ...data } : c)),
      currentConversation: state.currentConversation?.id === id ? { ...state.currentConversation, ...data } : state.currentConversation,
    })),
  setMessages: (messages) => set({ messages }),
  addMessage: (message) =>
    set((state) => ({ messages: [...state.messages, message] })),
  setEnquiries: (enquiries) => set({ enquiries }),
  addEnquiry: (enquiry) =>
    set((state) => ({ enquiries: [enquiry, ...state.enquiries] })),
  updateEnquiry: (id, data) =>
    set((state) => ({
      enquiries: state.enquiries.map((e) => (e.id === id ? { ...e, ...data } : e)),
    })),
  setServiceRequests: (serviceRequests) => set({ serviceRequests }),
  addServiceRequest: (request) =>
    set((state) => ({ serviceRequests: [request, ...state.serviceRequests] })),
  updateServiceRequest: (id, data) =>
    set((state) => ({
      serviceRequests: state.serviceRequests.map((r) => (r.id === id ? { ...r, ...data } : r)),
    })),
  setAvailability: (availability) => set({ availability }),
  setLoading: (isLoading) => set({ isLoading }),
  setError: (error) => set({ error }),
  clear: () =>
    set({
      currentConversation: null,
      conversations: [],
      messages: [],
      enquiries: [],
      serviceRequests: [],
      availability: [],
      isLoading: false,
      error: null,
    }),
}));