// src/services/payments/paymentProvider.ts
// Capa PaymentProviderService (seccion 15 del documento). En el MVP se usa
// MockPaymentProvider; en fase 2 se agrega DeunaPaymentProvider implementando
// esta misma interfaz, sin tocar el resto del sistema.
export interface CreateOrderInput {
  amount: number;
  currency: 'USD';
  cedula: string;
  reference: string; // ej: ticketId
}

export interface CreateOrderResult {
  externalReference: string;
  paymentUrl: string;
  method: string;
  provider: 'MOCK' | 'DEUNA';
}

export interface PaymentProvider {
  createOrder(input: CreateOrderInput): Promise<CreateOrderResult>;
}
