import { useTranslation } from 'react-i18next'
import { ErrorNotice } from '../components/ErrorNotice'

/** Why the order was not placed. The button of the summary is the retry. */
export function CheckoutErrorNotice({ error }: { error: Error }) {
  const { t } = useTranslation()
  return <ErrorNotice className="mt-4" error={error} operation="SubmitShopperCheckout" fallback={t('cart.checkoutFailed')} />
}
