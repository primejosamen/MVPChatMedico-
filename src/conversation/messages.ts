// src/conversation/messages.ts
// Mensajes base del bot (seccion 29 del documento funcional).
// El bot SIEMPRE deja claro que es un asistente y que no diagnostica.
import { env } from '../config/env';

const doctor = () => env.doctor.name;
const price = () => env.consultationPrice.toFixed(2);

export const messages = {
  welcome: () =>
    `Hola, soy el asistente virtual de la ${doctor()}. ` +
    `Puedo ayudarte a consultar informacion registrada en tu historia clinica, ` +
    `guiarte para pagar una consulta y enviar tu caso a la doctora.\n` +
    `No reemplazo una atencion medica de emergencia ni emito diagnosticos automaticos.`,

  mainMenu: () =>
    `Selecciona una opcion (responde con el numero):\n\n` +
    `1. Hacer una consulta medica pagada\n` +
    `2. Consultar mi receta anterior\n` +
    `3. Consultar mi diagnostico anterior\n` +
    `4. Ver mis indicaciones medicas\n` +
    `5. Hablar con la doctora\n` +
    `6. Ver precios y formas de pago`,

  askCedula: () => `Por favor ingresa tu numero de cedula para buscar tu registro.`,

  invalidCedula: () =>
    `Ese numero de cedula no parece valido. Ingresa solo los digitos (ejemplo: 1720000001).`,

  patientFound: (name: string) =>
    `Gracias, ${name}. Encontre tu registro con la ${doctor()}.`,

  patientNotFoundInfo: () =>
    `No encontre una historia clinica asociada a esa cedula. ` +
    `Puedes continuar como paciente nuevo para generar una consulta pagada (opcion 1).`,

  phoneMismatch: () =>
    `La cedula ingresada no coincide con el numero registrado. ` +
    `Por seguridad, no puedo mostrar informacion clinica por este chat. ` +
    `Puedes solicitar que la doctora actualice tus datos.`,

  consent: () =>
    `Para proteger tu informacion, necesito tu autorizacion para consultar los datos ` +
    `registrados en tu historia clinica y mostrarlos por este chat.\n` +
    `Responde ACEPTO para continuar.`,

  consentNeeded: () => `Necesito que respondas ACEPTO para poder mostrarte esa informacion.`,

  // --- Paciente nuevo ---
  askNewPatientName: () =>
    `Vamos a registrarte como paciente nuevo. Por favor escribe tu nombre completo.`,

  // --- Pago ---
  paymentIntro: () =>
    `El valor de la consulta por WhatsApp es de $${price()}.\n` +
    `En este MVP simulamos el pago (en produccion se generara un enlace real con DE UNA / DEUNA).\n\n` +
    `1. Simular pago aprobado\n` +
    `2. Simular pago pendiente\n` +
    `3. Cancelar`,

  paymentApproved: () =>
    `Tu pago fue aprobado. Ahora puedes escribir tu consulta para que la doctora la revise.`,

  paymentPending: () =>
    `Tu pago aun aparece como pendiente. Cuando se confirme podras enviar tu consulta medica. ` +
    `Responde 1 para simular la aprobacion.`,

  paymentCancelled: () => `Cancelamos el proceso de pago. Puedes volver al menu escribiendo "menu".`,

  // --- Consulta ---
  askMedicalQuestion: () =>
    `Escribe tu consulta medica en un solo mensaje. La doctora sera notificada y te respondera por este chat.`,

  questionReceived: (ticketId: string) =>
    `Recibi tu consulta. La doctora sera notificada y revisara tu caso. ` +
    `Te responderemos por este mismo chat.\nNumero de ticket: ${ticketId}`,

  alreadyWaiting: () =>
    `Tu consulta ya fue enviada a la doctora. Te responderemos por este chat lo antes posible. ` +
    `Escribe "menu" si necesitas otra cosa.`,

  // --- Historia clinica ---
  prescription: (p: {
    date: string;
    medicationName: string;
    dosage: string;
    frequency: string;
    duration: string;
    instructions: string;
  }) =>
    `Esta es tu ultima receta registrada por la ${doctor()} el ${fmt(p.date)}:\n\n` +
    `- Medicamento: ${p.medicationName}\n` +
    `- Dosis: ${p.dosage}\n` +
    `- Frecuencia: ${p.frequency}\n` +
    `- Duracion: ${p.duration}\n` +
    `- Indicaciones: ${p.instructions}\n\n` +
    `Esta informacion corresponde a una receta previa. Si necesitas cambiar dosis o tratamiento, ` +
    `debes solicitar una nueva consulta.`,

  diagnosis: (d: { date: string; diagnosis: string; notes: string }) =>
    `Tu ultimo diagnostico registrado fue:\n\n` +
    `Fecha: ${fmt(d.date)}\n` +
    `Diagnostico: ${d.diagnosis}\n` +
    `Observaciones: ${d.notes}\n\n` +
    `Esta informacion corresponde a un registro anterior y no representa un nuevo diagnostico.`,

  indications: (d: { date: string; notes: string }) =>
    `Estas son tus indicaciones medicas registradas el ${fmt(d.date)}:\n\n` +
    `${d.notes}\n\n` +
    `Corresponden a un registro anterior. Ante cualquier cambio, solicita una nueva consulta.`,

  noRecords: () => `No encontre registros clinicos previos asociados a tu cedula.`,

  // --- Precios ---
  prices: () =>
    `Consulta por WhatsApp: $${price()} USD.\n` +
    `Formas de pago (MVP simulado): DE UNA / transferencia. En produccion recibiras un enlace de pago.\n` +
    `Escribe "menu" para volver o 1 para iniciar una consulta.`,

  // --- Hablar con la doctora ---
  talkToDoctor: () =>
    `Para que la doctora atienda tu caso de forma personalizada, se gestiona como una consulta. ` +
    `Vamos a continuar con ese proceso.`,

  // --- Emergencias (seccion 18) ---
  emergency: () =>
    `Por seguridad, este canal no atiende emergencias. Si estas ante una situacion urgente, ` +
    `acude al servicio de emergencia mas cercano o llama al numero local de emergencias. ` +
    `Tambien notificare a la doctora que marcaste una posible urgencia.`,

  // --- Respuesta de la doctora ---
  doctorResponse: (text: string) => `Respuesta de la ${doctor()}:\n\n${text}`,

  // --- Fallback ---
  didNotUnderstand: () =>
    `No entendi tu mensaje. Responde con el numero de una opcion o escribe "menu" para ver el menu.`,

  backToMenuHint: () => `Escribe "menu" para volver al menu principal.`,
};

// Notificacion que recibe la doctora (seccion 5.4).
export function doctorNotification(t: {
  patientName: string;
  cedula: string;
  message: string;
  ticketId: string;
  emergency?: boolean;
}): string {
  return (
    `${t.emergency ? '⚠️ POSIBLE URGENCIA\n' : ''}Nueva consulta pagada\n\n` +
    `Paciente: ${t.patientName}\n` +
    `Cedula: ${t.cedula}\n` +
    `Consulta: ${t.message}\n` +
    `Ticket: ${t.ticketId}`
  );
}

function fmt(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('es-EC', { day: '2-digit', month: '2-digit', year: 'numeric' });
}
