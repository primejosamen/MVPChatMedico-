// src/services/payments/paymentService.ts
import { store } from '../../data/store';
import { Payment, PaymentStatus } from '../../domain/types';
import { PaymentProvider } from './paymentProvider';

export class PaymentService {
  constructor(private readonly provider: PaymentProvider) {}

  async createOrder(input: {
    amount: number;
    cedula: string;
    ticketId?: string;
  }): Promise<Payment> {
    const order = await this.provider.createOrder({
      amount: input.amount,
      currency: 'USD',
      cedula: input.cedula,
      reference: input.ticketId ?? 'no-ticket',
    });

    const now = new Date().toISOString();
    const payment: Payment = {
      id: store.newPaymentId(),
      consultationTicketId: input.ticketId,
      cedula: input.cedula,
      amount: input.amount,
      currency: 'USD',
      provider: order.provider,
      status: 'pending',
      method: order.method,
      externalReference: order.externalReference,
      paymentUrl: order.paymentUrl,
      createdAt: now,
      updatedAt: now,
    };
    store.payments.push(payment);
    store.logAudit({
      actorType: 'bot',
      action: 'payment_created',
      entityType: 'payment',
      entityId: payment.id,
      detail: `amount=${payment.amount} ${payment.currency}`,
    });
    return payment;
  }

  findById(id: string): Payment | undefined {
    return store.payments.find((p) => p.id === id);
  }

  setStatus(id: string, status: PaymentStatus, actor: 'bot' | 'doctor' = 'bot'): Payment | undefined {
    const payment = this.findById(id);
    if (!payment) return undefined;
    payment.status = status;
    payment.updatedAt = new Date().toISOString();
    store.logAudit({
      actorType: actor,
      action: `payment_${status}`,
      entityType: 'payment',
      entityId: payment.id,
    });
    return payment;
  }

  listPending(): Payment[] {
    return store.payments.filter((p) => p.status === 'pending');
  }
}
