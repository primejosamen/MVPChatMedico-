// src/http/apiRouter.ts
// API HTTP del MVP: alimenta tanto el simulador de chat del paciente como el
// panel de la doctora (ambos servidos como paginas estaticas desde /public).
import { Router } from 'express';
import { env } from '../config/env';
import { messages } from '../conversation/messages';
import { sessionStore } from '../conversation/sessionStore';
import { answerConsultation, messageHandler, notificationService, paymentService } from '../container';
import { store } from '../data/store';
import { consultationService } from '../services/consultationService';
import { medicalRecordService } from '../services/medicalRecordService';
import { patientService } from '../services/patientService';

function isToday(iso: string): boolean {
  const d = new Date(iso);
  const now = new Date();
  return (
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate()
  );
}

export function apiRouter(): Router {
  const r = Router();

  // ---- Config publica (para pintar la UI) ----
  r.get('/config', (_req, res) => {
    res.json({
      doctorName: env.doctor.name,
      specialty: env.doctor.specialty,
      price: env.consultationPrice,
      channel: env.channel,
    });
  });

  // ============================================================
  //  SIMULADOR DE CHAT DEL PACIENTE
  // ============================================================

  // Paciente envia un mensaje (equivalente a escribir por WhatsApp).
  r.post('/sim/incoming', async (req, res) => {
    const { phone, text } = req.body || {};
    if (!phone || typeof text !== 'string' || !text.trim()) {
      return res.status(400).json({ error: 'phone y text son requeridos' });
    }
    await messageHandler.handleIncoming(String(phone), text);
    const session = sessionStore.get(String(phone));
    res.json({ ok: true, state: session?.state });
  });

  // Polling de mensajes de una conversacion (cursor por seq).
  r.get('/sim/messages', (req, res) => {
    const phone = String(req.query.phone || '');
    const since = Number(req.query.since || 0);
    const msgs = store.messages
      .filter((m) => m.phone === phone && m.seq > since)
      .sort((a, b) => a.seq - b.seq);
    const session = sessionStore.get(phone);
    res.json({ messages: msgs, state: session?.state ?? 'START' });
  });

  // Reinicia la conversacion de un telefono (util para la demo).
  r.post('/sim/reset', (req, res) => {
    const phone = String(req.body?.phone || '');
    store.sessions.delete(phone);
    res.json({ ok: true });
  });

  // ============================================================
  //  PANEL DE LA DOCTORA
  // ============================================================

  // Login mock (seccion 11.1).
  r.post('/panel/login', (req, res) => {
    const { email, password } = req.body || {};
    if (email === env.panelLogin.email && password === env.panelLogin.password) {
      return res.json({ ok: true, token: 'demo-token', doctor: store.doctor.fullName });
    }
    res.status(401).json({ ok: false, error: 'Credenciales invalidas' });
  });

  // Dashboard (seccion 11.2).
  r.get('/dashboard/summary', (_req, res) => {
    const tickets = store.tickets;
    const payments = store.payments;
    const answeredToday = tickets.filter((t) => t.status === 'answered' && isToday(t.updatedAt));
    res.json({
      pendingConsultations: tickets.filter((t) => t.status === 'pending_doctor').length,
      paidToday: payments.filter((p) => p.status === 'approved' && isToday(p.updatedAt)).length,
      answeredToday: answeredToday.length,
      pendingPayments: payments.filter((p) => p.status === 'pending').length,
      incomeToday: payments
        .filter((p) => p.status === 'approved' && isToday(p.updatedAt))
        .reduce((sum, p) => sum + p.amount, 0),
      totalConsultations: tickets.length,
    });
  });

  // Notificaciones para la doctora (nuevas consultas / urgencias).
  r.get('/dashboard/notifications', (_req, res) => {
    const notes = store.audit
      .filter((a) => a.action === 'doctor_notified')
      .slice(-20)
      .reverse();
    res.json({ notifications: notes });
  });

  // Bandeja de consultas (seccion 11.3).
  r.get('/consultations', (_req, res) => {
    res.json({
      consultations: consultationService.list().map((t) => ({
        ...t,
        cedulaMasked: patientService.maskCedula(t.cedula),
      })),
    });
  });

  // Detalle de consulta con historia clinica y pago (seccion 11.4).
  r.get('/consultations/:id', (req, res) => {
    const ticket = consultationService.findById(req.params.id);
    if (!ticket) return res.status(404).json({ error: 'Consulta no encontrada' });

    const patient = ticket.patientId ? patientService.findById(ticket.patientId) : undefined;
    const records = ticket.patientId ? medicalRecordService.listByPatient(ticket.patientId) : [];
    const payment = ticket.paymentId ? paymentService.findById(ticket.paymentId) : undefined;
    const chat = store.messages
      .filter((m) => m.phone === ticket.patientPhone)
      .sort((a, b) => a.seq - b.seq);

    res.json({ ticket, patient, records, payment, chat });
  });

  // La doctora responde -> se envia al paciente por su canal (seccion 5.5).
  r.patch('/consultations/:id/respond', async (req, res) => {
    const { response } = req.body || {};
    if (!response || !String(response).trim()) {
      return res.status(400).json({ error: 'response es requerido' });
    }
    const ticket = await answerConsultation(req.params.id, String(response));
    if (!ticket) return res.status(404).json({ error: 'Consulta no encontrada' });
    res.json({ ok: true, ticket });
  });

  // Cerrar consulta.
  r.patch('/consultations/:id/close', (req, res) => {
    const ticket = consultationService.setStatus(req.params.id, 'closed');
    if (!ticket) return res.status(404).json({ error: 'Consulta no encontrada' });
    res.json({ ok: true, ticket });
  });

  // ---- Pagos (seccion 11.6) ----
  r.get('/payments', (_req, res) => {
    res.json({ payments: [...store.payments].reverse() });
  });

  // Aprobacion manual del pago desde el panel. Si el paciente esta esperando en
  // el chat, lo hacemos avanzar automaticamente (demo cross-channel).
  r.patch('/payments/:id/approve', async (req, res) => {
    const payment = paymentService.setStatus(req.params.id, 'approved', 'doctor');
    if (!payment) return res.status(404).json({ error: 'Pago no encontrado' });

    for (const session of store.sessions.values()) {
      if (session.activePaymentId === payment.id && session.state === 'WAITING_FOR_PAYMENT') {
        session.state = 'WAITING_FOR_MEDICAL_QUESTION';
        await notificationService.sendToPatient(session.phone, messages.paymentApproved(), 'bot');
        await notificationService.sendToPatient(session.phone, messages.askMedicalQuestion(), 'bot');
      }
    }
    res.json({ ok: true, payment });
  });

  r.patch('/payments/:id/reject', (req, res) => {
    const payment = paymentService.setStatus(req.params.id, 'rejected', 'doctor');
    if (!payment) return res.status(404).json({ error: 'Pago no encontrado' });
    res.json({ ok: true, payment });
  });

  // ---- Pacientes / historia clinica ----
  r.get('/patients/by-cedula/:cedula', (req, res) => {
    const patient = patientService.findByCedula(req.params.cedula);
    if (!patient) return res.status(404).json({ error: 'Paciente no encontrado' });
    res.json({ patient });
  });

  r.get('/medical-records/patient/:patientId', (req, res) => {
    res.json({ records: medicalRecordService.listByPatient(req.params.patientId) });
  });

  // ---- Auditoria (seccion 16) ----
  r.get('/audit', (_req, res) => {
    res.json({ audit: [...store.audit].slice(-50).reverse() });
  });

  return r;
}
