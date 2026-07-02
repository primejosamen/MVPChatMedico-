// src/whatsapp/whatsappAdapter.ts
// Adaptador de WhatsApp Cloud API (Meta).
// Portado y adaptado de Skyblue-Analytics/WhatsappTrader
// (src/infrastructure/notifications/WhatsAppBotNotificationAdapter.ts).
import axios, { AxiosError } from 'axios';
import { env } from '../config/env';
import { NotificationPort } from '../services/notification/notificationPort';

export class WhatsAppCloudAdapter implements NotificationPort {
  async sendMessageToWhatsApp(phoneNumber: string, message: string): Promise<void> {
    const { graphApiVersion, phoneNumberId, token } = env.whatsapp;

    if (!phoneNumberId || !token) {
      console.warn(
        '[WhatsApp] WHATSAPP_PHONE_NUMBER_ID o WHATSAPP_TOKEN no configurados. No se envia el mensaje real.',
      );
      return;
    }

    const url = `https://graph.facebook.com/${graphApiVersion}/${phoneNumberId}/messages`;
    const bodyText = this.toWhatsAppText(message);
    const chunks = this.chunk(bodyText, 4000); // WhatsApp limita la longitud

    for (const part of chunks) {
      const payload = {
        messaging_product: 'whatsapp',
        to: phoneNumber.replace(/^\+/, ''), // formato internacional sin '+'
        type: 'text',
        text: { body: part },
      };

      try {
        await axios.post(url, payload, {
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
        });
      } catch (err) {
        const axErr = err as AxiosError;
        const detail =
          (axErr.response?.data as any)?.error?.message ?? axErr.message;
        console.error(
          '[WhatsApp] Error enviando mensaje:',
          axErr.response?.status ?? 'no_response',
          detail,
        );
        throw new Error(`WHATSAPP_SEND_FAILED: ${detail}`);
      }
    }
  }

  private chunk(s: string, size: number): string[] {
    const out: string[] = [];
    for (let i = 0; i < s.length; i += size) out.push(s.slice(i, i + size));
    return out;
  }

  // Strip basico de markdown -> texto amigable para WhatsApp.
  private toWhatsAppText(md: string): string {
    let s = md.replace(/\r\n/g, '\n');
    s = s.replace(/^#{1,6}\s*(.+)$/gm, (_m, t: string) => t.toUpperCase());
    s = s.replace(/^\s*[-*]\s+/gm, '• ');
    s = s.replace(/^\s*>\s?/gm, '» ');
    s = s.replace(/\*\*(.*?)\*\*/g, '$1');
    s = s.replace(/`([^`]+)`/g, '$1');
    s = s.replace(/\n{3,}/g, '\n\n');
    return s.trim();
  }
}
