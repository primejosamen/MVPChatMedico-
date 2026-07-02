// src/data/seed.ts
// Datos mock realistas (seccion 12 del documento funcional).
// En fase 2 esto se reemplaza por PostgreSQL / sistema clinico real.
import { Doctor, MedicalRecord, Patient } from '../domain/types';

const now = new Date().toISOString();

export const seedDoctor: Doctor = {
  id: 'doc-001',
  fullName: 'Dra. Maria Lopez',
  specialty: 'Medicina General',
  whatsappPhone: '+593999000111',
  email: 'doctora@demo.com',
};

// El "telefono" es la clave para la validacion de seguridad (seccion 17):
// solo mostramos historia clinica si el WhatsApp coincide con el registrado.
export const seedPatients: Patient[] = [
  {
    id: 'pat-001',
    cedula: '1720000001',
    fullName: 'Juan Perez',
    phone: '+593999999999',
    email: 'juan.demo@email.com',
    birthDate: '1990-05-10',
    gender: 'M',
    createdAt: now,
    updatedAt: now,
  },
  {
    id: 'pat-002',
    cedula: '1720000002',
    fullName: 'Ana Torres',
    phone: '+593988888888',
    email: 'ana.demo@email.com',
    birthDate: '1985-11-22',
    gender: 'F',
    createdAt: now,
    updatedAt: now,
  },
];

export const seedMedicalRecords: MedicalRecord[] = [
  {
    id: 'mr-001',
    patientId: 'pat-001',
    doctorId: 'doc-001',
    date: '2026-06-20',
    reason: 'Consulta general',
    diagnosis: 'Faringitis viral (registrada previamente por la doctora)',
    notes: 'Reposo relativo, hidratacion y control si persisten sintomas por mas de 5 dias.',
    prescriptions: [
      {
        id: 'rx-001',
        medicationName: 'Paracetamol 500 mg',
        dosage: '1 tableta',
        frequency: 'Cada 8 horas',
        duration: '5 dias',
        instructions: 'Tomar con alimentos si hay molestia gastrica.',
      },
    ],
  },
  {
    id: 'mr-002',
    patientId: 'pat-001',
    doctorId: 'doc-001',
    date: '2026-03-05',
    reason: 'Control',
    diagnosis: 'Rinitis alergica leve',
    notes: 'Evitar exposicion a polvo. Control en 3 meses.',
    prescriptions: [
      {
        id: 'rx-002',
        medicationName: 'Loratadina 10 mg',
        dosage: '1 tableta',
        frequency: 'Cada 24 horas',
        duration: '10 dias',
        instructions: 'Preferiblemente en la noche.',
      },
    ],
  },
  {
    id: 'mr-003',
    patientId: 'pat-002',
    doctorId: 'doc-001',
    date: '2026-06-28',
    reason: 'Consulta general',
    diagnosis: 'Gastritis leve (registrada previamente por la doctora)',
    notes: 'Dieta blanda, evitar irritantes. Control si hay dolor persistente.',
    prescriptions: [
      {
        id: 'rx-003',
        medicationName: 'Omeprazol 20 mg',
        dosage: '1 capsula',
        frequency: 'Cada 24 horas en ayunas',
        duration: '14 dias',
        instructions: '30 minutos antes del desayuno.',
      },
    ],
  },
];
