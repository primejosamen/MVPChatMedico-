// src/container.ts
// Composition root: instancia y cablea todas las dependencias una sola vez.
// Asi el webhook de WhatsApp y la API del panel comparten el mismo "cerebro".
import { messages } from './conversation/messages';
import { MessageHandler } from './conversation/messageHandler';
import { sessionStore } from './conversation/sessionStore';
import { ConversationEngine } from './conversation/stateMachine';
import { ConsultationTicket } from './domain/types';
import { consultationService } from './services/consultationService';
import { NotificationService } from './services/notification/notificationService';
import { MockPaymentProvider } from './services/payments/mockPaymentProvider';
import { PaymentService } from './services/payments/paymentService';
import { WhatsAppCloudAdapter } from './whatsapp/whatsappAdapter';

// --- Adaptadores de salida ---
const whatsappAdapter = new WhatsAppCloudAdapter();

// --- Servicios ---
export const notificationService = new NotificationService(whatsappAdapter);

// Para pasar a produccion con DE UNA / DEUNA, cambia MockPaymentProvider por
// DeunaPaymentProvider aqui. Nada mas del sistema necesita cambiar.
export const paymentService = new PaymentService(new MockPaymentProvider());

// --- Motor conversacional ---
const engine = new ConversationEngine(notificationService, paymentService);

export const messageHandler = new MessageHandler(engine, notificationService);

/**
 * Orquesta la respuesta de la doctora: marca el ticket como respondido, envia
 * el mensaje al paciente por su canal (sim + WhatsApp) y cierra su sesion.
 * Compartido por la API del panel y por las pruebas.
 */
export async function answerConsultation(
  ticketId: string,
  response: string,
): Promise<ConsultationTicket | undefined> {
  const ticket = consultationService.respond(ticketId, response);
  if (!ticket) return undefined;

  await notificationService.sendToPatient(
    ticket.patientPhone,
    messages.doctorResponse(response),
    'doctor',
  );

  const session = sessionStore.get(ticket.patientPhone);
  if (session) {
    session.state = 'CLOSED';
    session.activeTicketId = undefined;
    session.activePaymentId = undefined;
    session.pendingIntent = undefined;
  }
  return ticket;
}
