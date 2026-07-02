// src/whatsapp/webhookController.ts
// Webhook de WhatsApp Cloud API. Verificacion (GET) + mensajes entrantes (POST).
// Patron portado de Skyblue-Analytics/WhatsappTrader
// (src/interfaces/whatsapp/WhatsAppWebhookController.ts).
import { Request, Response } from 'express';
import { env } from '../config/env';
import { messageHandler } from '../container';

export const whatsappWebhook = {
  // GET /webhook -> verificacion de Meta.
  verify(req: Request, res: Response): void {
    const mode = req.query['hub.mode'];
    const token = req.query['hub.verify_token'];
    const challenge = req.query['hub.challenge'];

    if (mode === 'subscribe' && token === env.whatsapp.verifyToken) {
      console.log('[WABA] Webhook verificado');
      res.status(200).send(challenge);
      return;
    }
    console.warn('[WABA] Verificacion invalida', { mode });
    res.sendStatus(403);
  },

  // POST /webhook -> mensajes entrantes.
  async incoming(req: Request, res: Response): Promise<void> {
    try {
      const body: any = req.body || {};
      const message = body.entry?.[0]?.changes?.[0]?.value?.messages?.[0];
      const fromNumber: string | undefined = message?.from;
      const text: string | undefined = message?.text?.body;

      if (!fromNumber || !text) {
        res.sendStatus(200); // ignoramos eventos que no sean texto
        return;
      }

      // El "from" de Meta viene sin '+'; lo normalizamos a formato internacional.
      const phone = fromNumber.startsWith('+') ? fromNumber : `+${fromNumber}`;
      await messageHandler.handleIncoming(phone, text);
      res.sendStatus(200);
    } catch (err) {
      console.error('[WABA] Error procesando mensaje entrante:', err);
      res.sendStatus(200); // 200 para que Meta no reintente en bucle
    }
  },
};
