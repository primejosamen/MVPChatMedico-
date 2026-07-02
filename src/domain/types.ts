// src/domain/types.ts
// Modelo de datos del MVP (alineado con la seccion 9 del documento funcional).

export interface Patient {
  id: string;
  cedula: string;
  fullName: string;
  phone: string; // formato internacional, ej: +593999999999
  email?: string;
  birthDate?: string;
  gender?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Doctor {
  id: string;
  fullName: string;
  specialty: string;
  whatsappPhone: string;
  email: string;
}

export interface Prescription {
  id: string;
  medicationName: string;
  dosage: string;
  frequency: string;
  duration: string;
  instructions: string;
}

export interface MedicalRecord {
  id: string;
  patientId: string;
  doctorId: string;
  date: string;
  reason: string;
  diagnosis: string;
  notes: string;
  prescriptions: Prescription[];
}

export type PaymentStatus = 'pending' | 'approved' | 'rejected' | 'expired';

export interface Payment {
  id: string;
  consultationTicketId?: string;
  cedula?: string;
  amount: number;
  currency: 'USD';
  // Campos preparados para el conector real (seccion 15.2 del documento).
  provider: 'MOCK' | 'DEUNA';
  status: PaymentStatus;
  method: string; // ej: DEUNA_MOCK
  externalReference?: string;
  paymentUrl?: string;
  createdAt: string;
  updatedAt: string;
}

export type ConsultationStatus =
  | 'pending_payment'
  | 'paid'
  | 'pending_doctor'
  | 'in_review'
  | 'answered'
  | 'closed';

export interface ConsultationTicket {
  id: string; // ej: CONS-2026-0001
  patientId?: string;
  cedula: string;
  patientName: string;
  patientPhone: string;
  doctorId: string;
  paymentId?: string;
  channel: 'whatsapp' | 'sim';
  patientMessage: string;
  doctorResponse?: string;
  status: ConsultationStatus;
  emergencyFlag?: boolean;
  createdAt: string;
  updatedAt: string;
}

// Estados del motor conversacional (seccion 8.4 del documento).
export type ConversationState =
  | 'START'
  | 'WAITING_FOR_MENU_OPTION'
  | 'WAITING_FOR_CEDULA'
  | 'WAITING_FOR_NEW_PATIENT_NAME'
  | 'WAITING_FOR_CONSENT'
  | 'PATIENT_FOUND'
  | 'PATIENT_NOT_FOUND'
  | 'WAITING_FOR_PAYMENT'
  | 'PAYMENT_PENDING'
  | 'PAYMENT_APPROVED'
  | 'WAITING_FOR_MEDICAL_QUESTION'
  | 'QUESTION_SENT_TO_DOCTOR'
  | 'WAITING_FOR_DOCTOR_RESPONSE'
  | 'CLOSED';

export interface ConversationSession {
  id: string;
  phone: string;
  cedula?: string;
  patientId?: string;
  state: ConversationState;
  // 'pending_intent' recuerda que opcion del menu pidio el paciente antes de
  // identificarse (ej: quiere ver receta pero primero tiene que dar la cedula).
  pendingIntent?: string;
  activeTicketId?: string;
  activePaymentId?: string;
  consentGiven?: boolean;
  lastMessage: string;
  createdAt: string;
  updatedAt: string;
}

export type Actor = 'patient' | 'doctor' | 'bot' | 'system';

// Cada mensaje intercambiado en un chat (para pintar el simulador y el panel).
export interface ChatMessage {
  id: string;
  phone: string; // conversacion a la que pertenece
  direction: 'in' | 'out'; // in = del paciente hacia el bot; out = del bot/doctora
  from: Actor;
  text: string;
  createdAt: string;
  seq: number; // cursor incremental global para polling
}

export interface AuditLog {
  id: string;
  actorType: Actor;
  actorId?: string;
  action: string;
  entityType: string;
  entityId: string;
  detail?: string;
  createdAt: string;
}
