import { useApolloClient } from '@apollo/client/react'
import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { useTranslation } from 'react-i18next'
import { VerifyCustomerEmailMutation } from '../graphql/operations'

export default function VerifyEmailPage() {
  const { t } = useTranslation()
  const client = useApolloClient()
  const [params] = useSearchParams()
  const [result, setResult] = useState<'loading' | 'verified' | 'invalid'>('loading')
  useEffect(() => {
    const token = params.get('token')
    if (!token) { setResult('invalid'); return }
    window.history.replaceState(null, '', '/verify-email')
    void client.mutate({ mutation: VerifyCustomerEmailMutation, variables: { token }, fetchPolicy: 'no-cache' })
      .then(({ data }) => setResult(data?.verifyCustomerEmail ? 'verified' : 'invalid'))
      .catch(() => setResult('invalid'))
  }, [client, params])
  return <main className="grid min-h-screen place-items-center bg-(--pickaroo-page) p-4"><section className="rounded-2xl border border-(--pickaroo-border) bg-(--pickaroo-panel) p-6">
    <p role="status">{result === 'loading' ? t('identity.verifying') : result === 'verified' ? t('identity.verified') : t('identity.invalidLink')}</p>
    {result !== 'loading' && <Link className="mt-4 block text-(--pickaroo-orange)" to="/login">{t('identity.goLogin')}</Link>}
  </section></main>
}
