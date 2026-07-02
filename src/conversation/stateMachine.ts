// src/conversation/stateMachine.ts
// Motor conversacional del bot (maquina de estados, sin IA) segun secciones
// 5, 6 y 8.4 del documento funcional. Es el "cerebro" compartido entre el
// simulador web y el webhook real de WhatsApp: ambos entran por handle().
import { env } from '../config/env';
import { store } from '../data/store';
import { ConversationSession } from '../domain/types';
import { consultationService } from '../services/consultationService';
import { medicalRecordService } from '../services/medicalRecordService';
import { NotificationService } from '../services/notification/notificationService';
import { patientService } from '../services/patientService';
import { PaymentService } from '../services/payments/paymentService';
import { isEmergency } from './emergency';
import { doctorNotification, messages } from './messages';

type Intent =
  | 'new_consultation'
  | 'view_prescription'
  | 'view_diagnosis'
  | 'view_indications';

type Reply = { replies: string[] };

function norm(s: string): string {
  return s.trim().toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '');
}

function isGreeting(s: string): boolean {
  return /^(hola|buenas|buenos dias|buen dia|buenas tardes|buenas noches|hey|hi|ola)\b/.test(s);
}

function parseMenuOption(raw: string): Intent | 'prices' | 'talk' | null {
  const s = norm(raw);
  if (s === '1' || s.includes('consulta')) return 'new_consultation';
  if (s === '2' || s.includes('receta')) return 'view_prescription';
  if (s === '3' || s.includes('diagnostico')) return 'view_diagnosis';
  if (s === '4' || s.includes('indicacion')) return 'view_indications';
  if (s === '5' || s.includes('hablar') || s.includes('doctora')) return 'talk';
  if (s === '6' || s.includes('precio') || s.includes('pago')) return 'prices';
  return null;
}

function isValidCedula(raw: string): boolean {
  const digits = raw.replace(/\D/g, '');
  return digits.length >= 6 && digits.length <= 13;
}

export class ConversationEngine {
  constructor(
    private readonly notification: NotificationService,
    private readonly payments: PaymentService,
  ) {}

  /**
   * Procesa un mensaje entrante del paciente. Muta la sesion y ejecuta efectos
   * (crear pago/ticket, notificar a la doctora). Devuelve los mensajes que el
   * llamador debe enviar al paciente.
   */
  async handle(session: ConversationSession, rawText: string): Promise<Reply> {
    const text = rawText.trim();
    const s = norm(text);
    session.lastMessage = text;
    session.updatedAt = new Date().toISOString();

    // 1) Emergencia: siempre tiene prioridad.
    if (isEmergency(text)) {
      await this.notification.notifyDoctor(
        `Posible urgencia del numero ${session.phone}: "${text}"`,
        session.activeTicketId ?? 'sin-ticket',
      );
      session.state = 'WAITING_FOR_MENU_OPTION';
      return { replies: [messages.emergency(), messages.mainMenu()] };
    }

    // 2) Comandos globales de navegacion.
    if (s === 'menu' || s === 'inicio' || s === '0') {
      session.state = 'WAITING_FOR_MENU_OPTION';
      return { replies: [messages.mainMenu()] };
    }
    if (session.state === 'START' || (isGreeting(s) && this.canGreet(session))) {
      session.state = 'WAITING_FOR_MENU_OPTION';
      return { replies: [messages.welcome(), messages.mainMenu()] };
    }

    // 3) Maquina de estados.
    switch (session.state) {
      case 'WAITING_FOR_MENU_OPTION':
        return this.onMenuOption(session, text);
      case 'WAITING_FOR_CEDULA':
        return this.onCedula(session, text);
      case 'WAITING_FOR_NEW_PATIENT_NAME':
        return this.onNewPatientName(session, text);
      case 'WAITING_FOR_CONSENT':
        return this.onConsent(session, text);
      case 'WAITING_FOR_PAYMENT':
        return this.onPayment(session, text);
      case 'WAITING_FOR_MEDICAL_QUESTION':
        return this.onMedicalQuestion(session, text);
      case 'QUESTION_SENT_TO_DOCTOR':
      case 'WAITING_FOR_DOCTOR_RESPONSE':
        return { replies: [messages.alreadyWaiting()] };
      default:
        session.state = 'WAITING_FOR_MENU_OPTION';
        return { replies: [messages.mainMenu()] };
    }
  }

  private canGreet(session: ConversationSession): boolean {
    return ['WAITING_FOR_MENU_OPTION', 'CLOSED', 'START'].includes(session.state);
  }

  // ---- Menu principal ----
  private async onMenuOption(session: ConversationSession, text: string): Promise<Reply> {
    const opt = parseMenuOption(text);
    if (!opt) return { replies: [messages.didNotUnderstand()] };
    if (opt === 'prices') return { replies: [messages.prices()] };

    if (opt === 'talk' || opt === 'new_consultation') {
      session.pendingIntent = 'new_consultation';
      const prefix = opt === 'talk' ? [messages.talkToDoctor()] : [];
      return { replies: [...prefix, ...(await this.startIdentification(session))] };
    }
    // Intents de historia clinica (requieren identificacion + consentimiento).
    session.pendingIntent = opt;
    return { replies: await this.startIdentification(session) };
  }

  private async startIdentification(session: ConversationSession): Promise<string[]> {
    // Si ya esta identificado en esta sesion, saltamos el pedir cedula.
    if (session.patientId) return this.afterIdentified(session);
    session.state = 'WAITING_FOR_CEDULA';
    return [messages.askCedula()];
  }

  // ---- Cedula ----
  private async onCedula(session: ConversationSession, text: string): Promise<Reply> {
    if (!isValidCedula(text)) return { replies: [messages.invalidCedula()] };

    const cedula = text.replace(/\D/g, '');
    session.cedula = cedula;
    const patient = patientService.findByCedula(cedula);
    const intent = (session.pendingIntent ?? 'new_consultation') as Intent;

    if (intent === 'new_consultation') {
      if (patient) {
        session.patientId = patient.id;
        const greet = patientService.phoneMatches(patient, session.phone)
          ? [messages.patientFound(patient.fullName)]
          : [];
        return { replies: [...greet, ...(await this.proceedToPayment(session))] };
      }
      // Paciente no registrado -> lo damos de alta (escenario 3).
      session.state = 'WAITING_FOR_NEW_PATIENT_NAME';
      return { replies: [messages.patientNotFoundInfo(), messages.askNewPatientName()] };
    }

    // Intents de historia clinica.
    if (!patient) {
      session.pendingIntent = undefined;
      session.state = 'WAITING_FOR_MENU_OPTION';
      return { replies: [messages.patientNotFoundInfo(), messages.mainMenu()] };
    }
    session.patientId = patient.id;
    if (!patientService.phoneMatches(patient, session.phone)) {
      // Seguridad (seccion 17): el WhatsApp no coincide con el registrado.
      session.pendingIntent = undefined;
      session.state = 'WAITING_FOR_MENU_OPTION';
      return { replies: [messages.phoneMismatch(), messages.mainMenu()] };
    }
    session.state = 'WAITING_FOR_CONSENT';
    return { replies: [messages.patientFound(patient.fullName), messages.consent()] };
  }

  private async onNewPatientName(session: ConversationSession, text: string): Promise<Reply> {
    const name = text.trim();
    if (name.length < 3) return { replies: [messages.askNewPatientName()] };
    const patient = patientService.createPatient({
      cedula: session.cedula ?? '',
      fullName: name,
      phone: session.phone,
    });
    session.patientId = patient.id;
    return { replies: await this.proceedToPayment(session) };
  }

  // ---- Consentimiento + mostrar historia clinica ----
  private async onConsent(session: ConversationSession, text: string): Promise<Reply> {
    if (!norm(text).includes('acepto')) return { replies: [messages.consentNeeded()] };
    session.consentGiven = true;
    return { replies: await this.afterIdentified(session) };
  }

  // Ejecuta el intent pendiente una vez el paciente esta identificado/autorizado.
  private async afterIdentified(session: ConversationSession): Promise<string[]> {
    const intent = session.pendingIntent as Intent | undefined;
    const patientId = session.patientId!;

    if (intent === 'new_consultation') return this.proceedToPayment(session);

    session.state = 'WAITING_FOR_MENU_OPTION';
    session.pendingIntent = undefined;
    this.auditView(session, intent);

    if (intent === 'view_prescription') {
      const found = medicalRecordService.latestPrescription(patientId);
      if (!found) return [messages.noRecords(), messages.mainMenu()];
      return [
        messages.prescription({ date: found.record.date, ...found.prescription }),
        messages.backToMenuHint(),
      ];
    }
    if (intent === 'view_diagnosis') {
      const rec = medicalRecordService.latest(patientId);
      if (!rec) return [messages.noRecords(), messages.mainMenu()];
      return [
        messages.diagnosis({ date: rec.date, diagnosis: rec.diagnosis, notes: rec.notes }),
        messages.backToMenuHint(),
      ];
    }
    if (intent === 'view_indications') {
      const rec = medicalRecordService.latest(patientId);
      if (!rec) return [messages.noRecords(), messages.mainMenu()];
      return [messages.indications({ date: rec.date, notes: rec.notes }), messages.backToMenuHint()];
    }
    return [messages.mainMenu()];
  }

  // ---- Pago ----
  private async proceedToPayment(session: ConversationSession): Promise<string[]> {
    const payment = await this.payments.createOrder({
      amount: env.consultationPrice,
      cedula: session.cedula ?? '',
    });
    session.activePaymentId = payment.id;
    session.state = 'WAITING_FOR_PAYMENT';
    return [messages.paymentIntro()];
  }

  private async onPayment(session: ConversationSession, text: string): Promise<Reply> {
    const s = norm(text);
    if (!session.activePaymentId) {
      const payment = await this.payments.createOrder({
        amount: env.consultationPrice,
        cedula: session.cedula ?? '',
      });
      session.activePaymentId = payment.id;
    }

    if (s === '1' || s.includes('aprob')) {
      this.payments.setStatus(session.activePaymentId, 'approved');
      session.state = 'WAITING_FOR_MEDICAL_QUESTION';
      return { replies: [messages.paymentApproved(), messages.askMedicalQuestion()] };
    }
    if (s === '2' || s.includes('pend')) {
      return { replies: [messages.paymentPending()] };
    }
    if (s === '3' || s.includes('cancel')) {
      this.payments.setStatus(session.activePaymentId, 'expired');
      session.activePaymentId = undefined;
      session.state = 'WAITING_FOR_MENU_OPTION';
      return { replies: [messages.paymentCancelled()] };
    }
    return { replies: [messages.paymentIntro()] };
  }

  // ---- Consulta medica ----
  private async onMedicalQuestion(session: ConversationSession, text: string): Promise<Reply> {
    const patient = session.patientId ? patientService.findById(session.patientId) : undefined;
    const ticket = consultationService.create({
      cedula: session.cedula ?? patient?.cedula ?? 's/n',
      patientName: patient?.fullName ?? 'Paciente',
      patientPhone: session.phone,
      patientId: session.patientId,
      patientMessage: text,
      paymentId: session.activePaymentId,
      channel: env.channel === 'whatsapp' ? 'whatsapp' : 'sim',
    });
    session.activeTicketId = ticket.id;
    session.state = 'WAITING_FOR_DOCTOR_RESPONSE';

    await this.notification.notifyDoctor(
      doctorNotification({
        patientName: ticket.patientName,
        cedula: ticket.cedula,
        message: text,
        ticketId: ticket.id,
      }),
      ticket.id,
    );

    return { replies: [messages.questionReceived(ticket.id)] };
  }

  // Auditoria de acceso a historia clinica (seccion 16: registrar accesos).
  private auditView(session: ConversationSession, intent?: Intent): void {
    if (!intent || !session.patientId) return;
    store.logAudit({
      actorType: 'patient',
      actorId: session.patientId,
      action: `viewed_${intent}`,
      entityType: 'medical_record',
      entityId: session.patientId,
      detail: `phone=${session.phone}`,
    });
  }
}
