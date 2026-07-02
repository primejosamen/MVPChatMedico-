// src/services/patientService.ts
import { store } from '../data/store';
import { Patient } from '../domain/types';

function normalizePhone(phone: string): string {
  // Compara solo digitos para tolerar '+', espacios, etc.
  return phone.replace(/\D/g, '');
}

export const patientService = {
  findByCedula(cedula: string): Patient | undefined {
    const c = cedula.trim();
    return store.patients.find((p) => p.cedula === c);
  },

  findById(id: string): Patient | undefined {
    return store.patients.find((p) => p.id === id);
  },

  /** Regla de seguridad (seccion 17): el telefono del WhatsApp debe coincidir. */
  phoneMatches(patient: Patient, phone: string): boolean {
    return normalizePhone(patient.phone) === normalizePhone(phone);
  },

  /** Crea un paciente nuevo (flujo "paciente no registrado", seccion 5.2 / 23). */
  createPatient(data: { cedula: string; fullName: string; phone: string }): Patient {
    const now = new Date().toISOString();
    const patient: Patient = {
      id: store.newId('pat'),
      cedula: data.cedula.trim(),
      fullName: data.fullName.trim(),
      phone: data.phone,
      createdAt: now,
      updatedAt: now,
    };
    store.patients.push(patient);
    store.logAudit({
      actorType: 'bot',
      action: 'patient_created',
      entityType: 'patient',
      entityId: patient.id,
      detail: `cedula=${patient.cedula}`,
    });
    return patient;
  },

  /** Enmascara la cedula para vistas generales (seccion 16). */
  maskCedula(cedula: string): string {
    if (cedula.length <= 4) return cedula;
    return cedula.slice(0, 2) + '****' + cedula.slice(-2);
  },
};
