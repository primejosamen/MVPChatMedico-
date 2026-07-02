// src/services/consultationService.ts
import { store } from '../data/store';
import { ConsultationStatus, ConsultationTicket } from '../domain/types';

export const consultationService = {
  create(input: {
    cedula: string;
    patientName: string;
    patientPhone: string;
    patientId?: string;
    patientMessage: string;
    paymentId?: string;
    channel: 'whatsapp' | 'sim';
    emergencyFlag?: boolean;
  }): ConsultationTicket {
    const now = new Date().toISOString();
    const ticket: ConsultationTicket = {
      id: store.newTicketId(),
      patientId: input.patientId,
      cedula: input.cedula,
      patientName: input.patientName,
      patientPhone: input.patientPhone,
      doctorId: store.doctor.id,
      paymentId: input.paymentId,
      channel: input.channel,
      patientMessage: input.patientMessage,
      status: 'pending_doctor',
      emergencyFlag: input.emergencyFlag,
      createdAt: now,
      updatedAt: now,
    };
    store.tickets.push(ticket);
    store.logAudit({
      actorType: 'bot',
      action: 'consultation_created',
      entityType: 'consultation',
      entityId: ticket.id,
    });
    return ticket;
  },

  findById(id: string): ConsultationTicket | undefined {
    return store.tickets.find((t) => t.id === id);
  },

  list(): ConsultationTicket[] {
    return [...store.tickets].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    );
  },

  setStatus(id: string, status: ConsultationStatus): ConsultationTicket | undefined {
    const ticket = this.findById(id);
    if (!ticket) return undefined;
    ticket.status = status;
    ticket.updatedAt = new Date().toISOString();
    return ticket;
  },

  respond(id: string, response: string): ConsultationTicket | undefined {
    const ticket = this.findById(id);
    if (!ticket) return undefined;
    ticket.doctorResponse = response;
    ticket.status = 'answered';
    ticket.updatedAt = new Date().toISOString();
    store.logAudit({
      actorType: 'doctor',
      action: 'consultation_answered',
      entityType: 'consultation',
      entityId: ticket.id,
    });
    return ticket;
  },
};
