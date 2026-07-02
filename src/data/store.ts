// src/data/store.ts
// Store en memoria para el MVP. Una unica fuente de verdad en runtime.
// En fase 2 cada coleccion pasa a ser un repositorio real (Prisma/TypeORM).
import {
  AuditLog,
  ChatMessage,
  ConsultationTicket,
  ConversationSession,
  Doctor,
  MedicalRecord,
  Patient,
  Payment,
} from '../domain/types';
import { seedDoctor, seedMedicalRecords, seedPatients } from './seed';

class InMemoryStore {
  doctor: Doctor = seedDoctor;
  patients: Patient[] = [...seedPatients];
  medicalRecords: MedicalRecord[] = [...seedMedicalRecords];

  sessions = new Map<string, ConversationSession>(); // key = phone
  tickets: ConsultationTicket[] = [];
  payments: Payment[] = [];
  messages: ChatMessage[] = [];
  audit: AuditLog[] = [];

  private seq = 0;
  private ticketCounter = 0;
  private paymentCounter = 0;

  nextSeq(): number {
    return ++this.seq;
  }

  newId(prefix: string): string {
    return `${prefix}-${Math.random().toString(36).slice(2, 8)}${Date.now()
      .toString(36)
      .slice(-4)}`;
  }

  newTicketId(): string {
    this.ticketCounter += 1;
    const year = new Date().getFullYear();
    return `CONS-${year}-${String(this.ticketCounter).padStart(4, '0')}`;
  }

  newPaymentId(): string {
    this.paymentCounter += 1;
    return `PAY-${String(this.paymentCounter).padStart(4, '0')}`;
  }

  logAudit(entry: Omit<AuditLog, 'id' | 'createdAt'>): void {
    this.audit.push({
      ...entry,
      id: this.newId('audit'),
      createdAt: new Date().toISOString(),
    });
  }
}

export const store = new InMemoryStore();
