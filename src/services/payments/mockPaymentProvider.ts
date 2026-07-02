// src/services/payments/mockPaymentProvider.ts
import {
  CreateOrderInput,
  CreateOrderResult,
  PaymentProvider,
} from './paymentProvider';

export class MockPaymentProvider implements PaymentProvider {
  async createOrder(input: CreateOrderInput): Promise<CreateOrderResult> {
    const ref = `MOCK-${Date.now().toString(36).toUpperCase()}`;
    return {
      externalReference: ref,
      paymentUrl: `https://pago.demo/mock/${ref}`,
      method: 'DEUNA_MOCK',
      provider: 'MOCK',
    };
  }
}
