// src/services/payments/deunaPaymentProvider.ts
// STUB para fase 2. Aqui va la integracion real con DE UNA / DEUNA:
// crear orden, obtener link de pago, y confirmar via webhook o consulta de estado.
// Se deja el esqueleto para que el cambio sea "enchufar y listo".
import {
  CreateOrderInput,
  CreateOrderResult,
  PaymentProvider,
} from './paymentProvider';

export class DeunaPaymentProvider implements PaymentProvider {
  // constructor(private readonly apiKey: string, private readonly baseUrl: string) {}

  async createOrder(_input: CreateOrderInput): Promise<CreateOrderResult> {
    // TODO fase 2: POST a DEUNA -> { orderId, paymentUrl }
    // const res = await axios.post(`${this.baseUrl}/orders`, {...}, { headers: { Authorization: ... } });
    throw new Error('DeunaPaymentProvider no implementado en el MVP. Usa MockPaymentProvider.');
  }
}
