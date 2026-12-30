# AI Hotel Receptionist - README

Intelligent guest engagement and hotel operations assistant with staff dashboard.

## Status

Backend: Express + Socket.io + Prisma 5 (SQLite) + Zod + bcryptjs + JWT.

Registration HTTP 500 likely due to Prisma generate/migrations. Socket.io joins unauthenticated. AI assistant is keyword/rule-based, not Gateway-LLM grounded.

## Commands

- Backend: npm run dev, npm run prisma:generate, npm run prisma:migrate, npm test.
- Frontend: npm run dev.

## AI

AssistantService is keyword/rule-based. No LLM, no RayneOps AI Gateway, no retrieval.

## Database

Prisma sqlite. Models: Hotel, RoomType, Amenity, Service, Faq, Policy, StaffMember, Conversation, Message, Enquiry, ServiceRequest, InternalNote, Report.

## Security

Auth middleware exists and is used by hotel/knowledge/conversation/reporting routes. Socket.io join handlers have no auth.
