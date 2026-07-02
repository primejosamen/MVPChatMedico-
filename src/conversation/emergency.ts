// src/conversation/emergency.ts
// Deteccion simple por palabras clave (seccion 18). No pretende ser un
// triage clinico; solo deriva a atencion inmediata y avisa a la doctora.
const emergencyKeywords = [
  'emergencia',
  'no puedo respirar',
  'dificultad para respirar',
  'dolor fuerte en el pecho',
  'dolor en el pecho',
  'desmayo',
  'desmaye',
  'convulsion',
  'convulsiones',
  'sangrado abundante',
  'me quiero morir',
  'suicid',
];

export function isEmergency(text: string): boolean {
  const t = text
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, ''); // quita acentos
  return emergencyKeywords.some((k) => t.includes(k));
}
