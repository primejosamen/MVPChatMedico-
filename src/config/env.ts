// src/config/env.ts
// Carga de variables de entorno con valores por defecto seguros para la demo.
import * as dotenv from 'dotenv';

dotenv.config();

function str(key: string, fallback: string): string {
  const v = process.env[key];
  return v === undefined || v === '' ? fallback : v;
}

function num(key: string, fallback: number): number {
  const v = process.env[key];
  const n = v ? Number(v) : NaN;
  return Number.isFinite(n) ? n : fallback;
}

export const env = {
  port: num('PORT', 3000),
  nodeEnv: str('NODE_ENV', 'development'),

  doctor: {
    name: str('DOCTOR_NAME', 'Dra. Maria Lopez'),
    specialty: str('DOCTOR_SPECIALTY', 'Medicina General'),
    whatsappPhone: str('DOCTOR_WHATSAPP_PHONE', '+593999000111'),
  },

  consultationPrice: num('CONSULTATION_PRICE', 20),

  panelLogin: {
    email: str('DOCTOR_LOGIN_EMAIL', 'doctora@demo.com'),
    password: str('DOCTOR_LOGIN_PASSWORD', 'demo123'),
  },

  // 'sim'  -> las respuestas del bot quedan en el simulador web (demo local).
  // 'whatsapp' -> el bot envia por WhatsApp Cloud API real.
  channel: str('CHANNEL', 'sim') as 'sim' | 'whatsapp',

  whatsapp: {
    graphApiVersion: str('GRAPH_API_VERSION', 'v22.0'),
    phoneNumberId: str('WHATSAPP_PHONE_NUMBER_ID', ''),
    token: str('WHATSAPP_TOKEN', ''),
    verifyToken: str('WHATSAPP_VERIFY_TOKEN', 'mvp-verify-token'),
    appSecret: str('WHATSAPP_APP_SECRET', ''),
  },
};

export type AppEnv = typeof env;
