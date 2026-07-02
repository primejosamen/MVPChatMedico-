// src/conversation/messageHandler.ts
// Punto de entrada unico para un mensaje entrante del paciente, sin importar si
// viene del simulador web o del webhook real de WhatsApp.
import { ChatMessage } from '../domain/types';
import { NotificationService } from '../services/notification/notificationService';
import { sessionStore } from './sessionStore';
import { ConversationEngine } from './stateMachine';

export class MessageHandler {
  constructor(
    private readonly engine: ConversationEngine,
    private readonly notification: NotificationService,
  ) {}

  async handleIncoming(phone: string, text: string): Promise<ChatMessage[]> {
    const session = sessionStore.getOrCreate(phone);

    // 1) Registrar el mensaje del paciente.
    this.notification.recordInbound(phone, text);

    // 2) Ejecutar el motor conversacional.
    const { replies } = await this.engine.handle(session, text);

    // 3) Enviar cada respuesta al paciente (sim + WhatsApp segun CHANNEL).
    const out: ChatMessage[] = [];
    for (const reply of replies) {
      out.push(await this.notification.sendToPatient(phone, reply, 'bot'));
    }
    return out;
  }
}
