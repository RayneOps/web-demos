const API_BASE = '/api';

async function request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const token = localStorage.getItem('token');
  const headers: HeadersInit = {
    'Content-Type': 'application/json',
    ...(token && { Authorization: `Bearer ${token}` }),
    ...options.headers,
  };

  const response = await fetch(`${API_BASE}${endpoint}`, {
    ...options,
    headers,
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: 'Request failed' }));
    throw new Error(error.error || `HTTP ${response.status}`);
  }

  if (response.status === 204) {
    return {} as T;
  }

  return response.json();
}

export const authApi = {
  login: (email: string, password: string) =>
    request<{ token: string; user: any }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),
  register: (data: any) =>
    request<{ token: string; user: any }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  me: () => request<{ user: any }>('/auth/me'),
};

export const hotelApi = {
  get: () => request<any>('/hotel'),
  update: (data: any) => request<any>('/hotel', { method: 'PUT', body: JSON.stringify(data) }),
  getRoomTypes: () => request<any[]>('/hotel/room-types'),
  createRoomType: (data: any) => request<any>('/hotel/room-types', { method: 'POST', body: JSON.stringify(data) }),
  updateRoomType: (id: string, data: any) => request<any>(`/hotel/room-types/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteRoomType: (id: string) => request<any>(`/hotel/room-types/${id}`, { method: 'DELETE' }),
  getAmenities: () => request<any[]>('/hotel/amenities'),
  createAmenity: (data: any) => request<any>('/hotel/amenities', { method: 'POST', body: JSON.stringify(data) }),
  deleteAmenity: (id: string) => request<any>(`/hotel/amenities/${id}`, { method: 'DELETE' }),
  getServices: () => request<any[]>('/hotel/services'),
  createService: (data: any) => request<any>('/hotel/services', { method: 'POST', body: JSON.stringify(data) }),
  updateService: (id: string, data: any) => request<any>(`/hotel/services/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteService: (id: string) => request<any>(`/hotel/services/${id}`, { method: 'DELETE' }),
};

export const knowledgeApi = {
  getFaqs: (params?: { category?: string; language?: string; published?: boolean }) => {
    const search = new URLSearchParams(params as any).toString();
    return request<any[]>(`/knowledge/faqs${search ? `?${search}` : ''}`);
  },
  getFaqCategories: () => request<string[]>('/knowledge/faqs/categories'),
  createFaq: (data: any) => request<any>('/knowledge/faqs', { method: 'POST', body: JSON.stringify(data) }),
  updateFaq: (id: string, data: any) => request<any>(`/knowledge/faqs/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteFaq: (id: string) => request<any>(`/knowledge/faqs/${id}`, { method: 'DELETE' }),
  getPolicies: (params?: { category?: string; language?: string; active?: boolean }) => {
    const search = new URLSearchParams(params as any).toString();
    return request<any[]>(`/knowledge/policies${search ? `?${search}` : ''}`);
  },
  getPolicyCategories: () => request<string[]>('/knowledge/policies/categories'),
  createPolicy: (data: any) => request<any>('/knowledge/policies', { method: 'POST', body: JSON.stringify(data) }),
  updatePolicy: (id: string, data: any) => request<any>(`/knowledge/policies/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deletePolicy: (id: string) => request<any>(`/knowledge/policies/${id}`, { method: 'DELETE' }),
};

export const conversationApi = {
  sendMessage: (data: { content: string; guestName?: string; guestEmail?: string; guestPhone?: string; language?: string; hotelId?: string }) =>
    request<any>('/conversation', { method: 'POST', body: JSON.stringify(data) }),
  getConversation: (id: string) => request<any>(`/conversation/${id}`),
  listConversations: (params?: { status?: string; limit?: number; offset?: number }) => {
    const search = new URLSearchParams(params as any).toString();
    return request<any>(`/conversation${search ? `?${search}` : ''}`);
  },
  updateStatus: (id: string, status: string) => request<any>(`/conversation/${id}/status`, { method: 'PUT', body: JSON.stringify({ status }) }),
  assign: (id: string) => request<any>(`/conversation/${id}/assign`, { method: 'POST' }),
  createEnquiry: (data: any) => request<any>('/conversation/enquiries', { method: 'POST', body: JSON.stringify(data) }),
  getEnquiries: (params?: any) => {
    const search = new URLSearchParams(params as any).toString();
    return request<any>(`/conversation/enquiries${search ? `?${search}` : ''}`);
  },
  updateEnquiry: (id: string, data: { status: string; notes?: string }) => request<any>(`/conversation/enquiries/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  confirmEnquiry: (id: string, providerConfirmation: any) => request<any>(`/conversation/enquiries/${id}/confirm`, { method: 'POST', body: JSON.stringify({ providerConfirmation }) }),
  checkAvailability: (params: { checkInDate: string; checkOutDate: string; adults: number; children?: number; roomTypeId?: string; hotelId?: string }) => {
    const search = new URLSearchParams(params as any).toString();
    return request<{ availability: any[]; demoMode: boolean }>(`/conversation/availability?${search}`);
  },
  createServiceRequest: (data: any) => request<any>('/conversation/service-requests', { method: 'POST', body: JSON.stringify(data) }),
  getServiceRequests: (params?: any) => {
    const search = new URLSearchParams(params as any).toString();
    return request<any>(`/conversation/service-requests${search ? `?${search}` : ''}`);
  },
  updateServiceRequest: (id: string, data: { status: string; notes?: string }) => request<any>(`/conversation/service-requests/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  assignServiceRequest: (id: string, staffId: string) => request<any>(`/conversation/service-requests/${id}/assign`, { method: 'POST', body: JSON.stringify({ staffId }) }),
  addServiceRequestNote: (id: string, content: string, isPrivate?: boolean) => request<any>(`/conversation/service-requests/${id}/notes`, { method: 'POST', body: JSON.stringify({ content, isPrivate }) }),
};

export const reportingApi = {
  getEnquiryVolume: (params?: { periodStart?: string; periodEnd?: string }) => {
    const search = new URLSearchParams(params as any).toString();
    return request<any>(`/reporting/enquiry-volume${search ? `?${search}` : ''}`);
  },
  getCategoryBreakdown: (params?: { periodStart?: string; periodEnd?: string }) => {
    const search = new URLSearchParams(params as any).toString();
    return request<any>(`/reporting/category-breakdown${search ? `?${search}` : ''}`);
  },
  getResponseStatus: (params?: { periodStart?: string; periodEnd?: string }) => {
    const search = new URLSearchParams(params as any).toString();
    return request<any>(`/reporting/response-status${search ? `?${search}` : ''}`);
  },
  getHandoffCount: (params?: { periodStart?: string; periodEnd?: string }) => {
    const search = new URLSearchParams(params as any).toString();
    return request<any>(`/reporting/handoff-count${search ? `?${search}` : ''}`);
  },
  getUnresolved: (params?: { periodStart?: string; periodEnd?: string }) => {
    const search = new URLSearchParams(params as any).toString();
    return request<any>(`/reporting/unresolved${search ? `?${search}` : ''}`);
  },
  getServiceVolume: (params?: { periodStart?: string; periodEnd?: string }) => {
    const search = new URLSearchParams(params as any).toString();
    return request<any>(`/reporting/service-volume${search ? `?${search}` : ''}`);
  },
  getConversion: (params?: { periodStart?: string; periodEnd?: string }) => {
    const search = new URLSearchParams(params as any).toString();
    return request<any>(`/reporting/conversion${search ? `?${search}` : ''}`);
  },
  getFullReport: (params?: { periodStart?: string; periodEnd?: string }) => {
    const search = new URLSearchParams(params as any).toString();
    return request<any>(`/reporting/full${search ? `?${search}` : ''}`);
  },
};