// src/main.ts
// Servidor unico (monolito) que expone:
//   - Paginas estaticas: simulador del paciente (/) y panel de la doctora (/panel)
//   - API del MVP:        /api/*
//   - Webhook WhatsApp:   /webhook (GET verify, POST mensajes)
import path from 'path';
import express from 'express';
import { env } from './config/env';
import { apiRouter } from './http/apiRouter';
import { whatsappWebhook } from './whatsapp/webhookController';

function main(): void {
  const app = express();
  app.use(express.json());
  app.use(express.urlencoded({ extended: true }));

  // API
  app.use('/api', apiRouter());

  // Health check (seccion 22, Fase 1)
  app.get('/health', (_req, res) => {
    res.json({ status: 'ok', channel: env.channel, time: new Date().toISOString() });
  });

  // Webhook de WhatsApp Cloud API
  app.get('/webhook', (req, res) => whatsappWebhook.verify(req, res));
  app.post('/webhook', (req, res) => whatsappWebhook.incoming(req, res));

  // Paginas estaticas (simulador paciente + panel doctora)
  const publicDir = path.join(__dirname, '..', 'public');
  app.use(express.static(publicDir));

  // Rutas amigables
  app.get('/', (_req, res) => res.sendFile(path.join(publicDir, 'chat.html')));
  app.get('/panel', (_req, res) => res.sendFile(path.join(publicDir, 'panel.html')));

  app.listen(env.port, () => {
    console.log('==================================================');
    console.log('  MVP Chat Medico - servidor iniciado');
    console.log(`  Canal:        ${env.channel}`);
    console.log(`  Doctora:      ${env.doctor.name}`);
    console.log(`  Precio:       $${env.consultationPrice} USD`);
    console.log('--------------------------------------------------');
    console.log(`  Paciente:     http://localhost:${env.port}/`);
    console.log(`  Panel doctora http://localhost:${env.port}/panel`);
    console.log(`  Webhook WA:   http://localhost:${env.port}/webhook`);
    console.log('==================================================');
  });
}

main();
