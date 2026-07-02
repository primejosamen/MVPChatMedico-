// src/services/medicalRecordService.ts
import { store } from '../data/store';
import { MedicalRecord, Prescription } from '../domain/types';

function byDateDesc(a: MedicalRecord, b: MedicalRecord): number {
  return new Date(b.date).getTime() - new Date(a.date).getTime();
}

export const medicalRecordService = {
  listByPatient(patientId: string): MedicalRecord[] {
    return store.medicalRecords
      .filter((r) => r.patientId === patientId)
      .sort(byDateDesc);
  },

  latest(patientId: string): MedicalRecord | undefined {
    return this.listByPatient(patientId)[0];
  },

  /** Ultima receta registrada (seccion 6.1). */
  latestPrescription(
    patientId: string,
  ): { record: MedicalRecord; prescription: Prescription } | undefined {
    for (const record of this.listByPatient(patientId)) {
      if (record.prescriptions.length > 0) {
        return { record, prescription: record.prescriptions[0] };
      }
    }
    return undefined;
  },

  create(input: Omit<MedicalRecord, 'id'>): MedicalRecord {
    const record: MedicalRecord = { ...input, id: store.newId('mr') };
    store.medicalRecords.push(record);
    store.logAudit({
      actorType: 'doctor',
      action: 'medical_record_created',
      entityType: 'medical_record',
      entityId: record.id,
    });
    return record;
  },
};
