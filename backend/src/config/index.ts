import dotenv from 'dotenv';
dotenv.config();

export const config = {
  port: parseInt(process.env.PORT || '3001', 10),
  nodeEnv: process.env.NODE_ENV || 'development',
  frontendUrl: process.env.FRONTEND_URL || 'http://localhost:3000',
  jwt: {
    secret: process.env.JWT_SECRET || 'dev-secret-change-me',
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  },
  ai: {
    apiKey: process.env.OPENAI_API_KEY || '',
    model: process.env.OPENAI_MODEL || 'gpt-4-turbo-preview',
  },
  reservation: {
    providerUrl: process.env.RESERVATION_PROVIDER_URL || '',
    apiKey: process.env.RESERVATION_PROVIDER_API_KEY || '',
  },
  demo: {
    mode: process.env.DEMO_MODE === 'true',
    hotelId: process.env.DEMO_HOTEL_ID || '',
  },
  database: {
    url: process.env.DATABASE_URL || 'file:./dev.db',
  },
};