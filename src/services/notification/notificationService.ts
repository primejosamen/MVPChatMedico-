// src/services/notification/notificationService.ts
// Orquesta el envio de mensajes. SIEMPRE registra el mensaje en el store (para
// que el simulador web y el panel lo puedan mostrar). Ademas, si CHANNEL=whatsapp,
// lo entrega de verdad por la Cloud API a traves del NotificationPort.
import { env } from '../../config/env';
import { store } from '../../data/store';
import { Actor, ChatMessage } from '../../domain/types';
import { NotificationPort } from './notificationPort';

export class NotificationService {
  constructor(private readonly whatsapp: NotificationPort) {}

  private record(
    phone: string,
    direction: 'in' | 'out',
    from: Actor,
    text: string,
  ): ChatMessage {
    const msg: ChatMessage = {
      id: store.newId('msg'),
      phone,
      direction,
      from,
      text,
      createdAt: new Date().toISOString(),
      seq: store.nextSeq(),
    };
    store.messages.push(msg);
    return msg;
  }

  /** Registra el mensaje que llega del paciente. */
  recordInbound(phone: string, text: string): ChatMessage {
    return this.record(phone, 'in', 'patient', text);
  }

  /** Envia un mensaje al paciente (bot o doctora). */
  async sendToPatient(phone: string, text: string, from: Actor = 'bot'): Promise<ChatMessage> {
    const msg = this.record(phone, 'out', from, text);
    if (env.channel === 'whatsapp') {
      try {
        await this.whatsapp.sendMessageToWhatsApp(phone, text);
      } catch (err) {
        console.error('[NotificationService] Fallo el envio real a WhatsApp:', err);
      }
    }
    return msg;
  }

  /** Notifica a la doctora que hay una nueva consulta pagada. */
  async notifyDoctor(text: string, ticketId: string): Promise<void> {
    store.logAudit({
      actorType: 'bot',
      action: 'doctor_notified',
      entityType: 'consultation',
      entityId: ticketId,
      detail: text,
    });
    if (env.channel === 'whatsapp' && env.doctor.whatsappPhone) {
      try {
        await this.whatsapp.sendMessageToWhatsApp(env.doctor.whatsappPhone, text);
      } catch (err) {
        console.error('[NotificationService] Fallo notificando a la doctora:', err);
      }
    }
  }
}
