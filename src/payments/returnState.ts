/** What Stripe's return URL said (`?pago=`): the customer came back after paying, or after leaving the payment page. */
export type PaymentReturn = 'completed' | 'cancelled' | null

export function paymentReturn(search: string): PaymentReturn {
  const value = new URLSearchParams(search).get('pago')
  return value === 'completado' ? 'completed' : value === 'cancelado' ? 'cancelled' : null
}

/** The search of an order link without Stripe's return parameters, for links that go back to the list. */
export function withoutPaymentReturn(search: string): string {
  const params = new URLSearchParams(search)
  params.delete('pago')
  params.delete('session_id')
  const rest = params.toString()
  return rest ? `?${rest}` : ''
}
