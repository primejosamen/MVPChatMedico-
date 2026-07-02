// src/services/notification/notificationPort.ts
// Puerto de salida (patron ports & adapters, tomado de la referencia interna
// Skyblue-Analytics/WhatsappTrader). Los servicios dependen de esta interfaz,
// no de la implementacion concreta -> facil de mockear y de cambiar en fase 2.
export interface NotificationPort {
  sendMessageToWhatsApp(phoneNumber: string, message: string): Promise<void>;
}
