// src/scripts/smoke.ts
// Prueba de humo end-to-end del motor conversacional, SIN levantar el servidor.
// Recorre los escenarios del guion de demo (seccion 23) y valida los resultados.
import { answerConsultation, messageHandler, paymentService } from '../container';
import { sessionStore } from '../conversation/sessionStore';
import { consultationService } from '../services/consultationService';
import { store } from '../data/store';

let failures = 0;

function assert(cond: boolean, label: string): void {
  if (cond) {
    console.log(`  OK   ${label}`);
  } else {
    console.error(`  FAIL ${label}`);
    failures += 1;
  }
}

async function say(phone: string, text: string): Promise<string> {
  const out = await messageHandler.handleIncoming(phone, text);
  const joined = out.map((m) => m.text).join('\n---\n');
  console.log(`\n[${phone}] > ${text}`);
  console.log(joined.replace(/^/gm, '     '));
  return joined.toLowerCase();
}

async function scenarioPaidConsultation(): Promise<void> {
  console.log('\n=== Escenario 2: paciente paga y envia consulta (Juan Perez) ===');
  const phone = '+593999999999'; // coincide con pat-001

  let r = await say(phone, 'Hola doctora');
  assert(r.includes('asistente virtual'), 'saludo muestra bienvenida');
  assert(r.includes('1.'), 'muestra menu');

  r = await say(phone, '1');
  assert(r.includes('cedula'), 'pide cedula para nueva consulta');

  r = await say(phone, '1720000001');
  assert(r.includes('juan'), 'identifica al paciente por nombre');
  assert(r.includes('pago'), 'muestra opciones de pago');

  r = await say(phone, '1'); // simular pago aprobado
  assert(r.includes('aprobado'), 'pago aprobado');
  assert(r.includes('escribe tu consulta'), 'habilita escribir consulta');

  const paymentsApproved = store.payments.filter((p) => p.status === 'approved').length;
  assert(paymentsApproved >= 1, 'existe un pago aprobado en el store');

  r = await say(phone, 'Tengo dolor de garganta desde ayer y fiebre leve, que puedo hacer?');
  assert(r.includes('ticket'), 'confirma recepcion con ticket');

  const ticket = consultationService.list()[0];
  assert(!!ticket && ticket.status === 'pending_doctor', 'ticket creado pendiente para la doctora');
  assert(
    store.audit.some((a) => a.action === 'doctor_notified'),
    'la doctora fue notificada',
  );

  // La doctora responde desde el panel (mismo camino que usa la API).
  await answerConsultation(ticket.id, 'Juan, hidratate y controla la fiebre. Si empeora, acude a valoracion.');
  const patientMsgs = store.messages.filter((m) => m.phone === phone && m.from === 'doctor');
  assert(patientMsgs.length >= 1, 'respuesta de la doctora encolada al paciente');
  const answered = consultationService.findById(ticket.id);
  assert(answered?.status === 'answered', 'ticket queda como respondido');
}

async function scenarioViewPrescription(): Promise<void> {
  console.log('\n=== Escenario 1: paciente existente consulta receta (Juan Perez) ===');
  const phone = '+593999999999';
  await messageHandler.handleIncoming(phone, 'menu');

  let r = await say(phone, '2'); // ver receta
  // Ya identificado en la sesion -> muestra receta directo (o pide consentimiento).
  assert(r.includes('receta') || r.includes('acepto') || r.includes('cedula'), 'inicia flujo de receta');

  if (r.includes('cedula')) {
    r = await say(phone, '1720000001');
  }
  if (r.includes('acepto')) {
    r = await say(phone, 'ACEPTO');
  }
  assert(r.includes('paracetamol') || r.includes('receta'), 'muestra la receta registrada');
}

async function scenarioSecurityMismatch(): Promise<void> {
  console.log('\n=== Seguridad: cedula de otro paciente desde un telefono no registrado ===');
  const phone = '+593911111111'; // no coincide con ningun paciente
  await messageHandler.handleIncoming(phone, 'menu');
  let r = await say(phone, '2'); // ver receta
  if (r.includes('cedula')) r = await say(phone, '1720000001'); // cedula de Juan
  assert(r.includes('no coincide') || r.includes('seguridad'), 'bloquea por telefono no coincidente');
}

async function scenarioEmergency(): Promise<void> {
  console.log('\n=== Emergencia: deteccion de palabra clave ===');
  const phone = '+593922222222';
  const r = await say(phone, 'tengo dolor fuerte en el pecho y no puedo respirar');
  assert(r.includes('emergencia'), 'responde protocolo de emergencia');
}

async function scenarioNewPatient(): Promise<void> {
  console.log('\n=== Escenario 3: paciente no registrado ===');
  const phone = '+593933333333';
  await say(phone, 'hola');
  let r = await say(phone, '1'); // nueva consulta
  r = await say(phone, '0999123456'); // cedula desconocida
  assert(r.includes('paciente nuevo') || r.includes('nombre'), 'ofrece continuar como paciente nuevo');
  r = await say(phone, 'Pedro Ramirez');
  assert(r.includes('pago'), 'tras registrar nombre pasa a pago');
  const created = store.patients.some((p) => p.fullName === 'Pedro Ramirez');
  assert(created, 'se creo el paciente nuevo');
}

async function main(): Promise<void> {
  await scenarioPaidConsultation();
  await scenarioViewPrescription();
  await scenarioSecurityMismatch();
  await scenarioEmergency();
  await scenarioNewPatient();

  console.log('\n==================================================');
  if (failures === 0) {
    console.log('  SMOKE TEST: TODO OK');
    console.log(`  tickets=${store.tickets.length} pagos=${store.payments.length} pacientes=${store.patients.length}`);
    console.log('==================================================');
    process.exit(0);
  } else {
    console.error(`  SMOKE TEST: ${failures} fallos`);
    console.log('==================================================');
    process.exit(1);
  }
}

main().catch((err) => {
  console.error('Error en smoke test:', err);
  process.exit(1);
});

// Evita warning de import no usado cuando se ajusta el script.
void paymentService;
void sessionStore;
