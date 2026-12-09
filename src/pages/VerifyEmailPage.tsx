import { useApolloClient } from '@apollo/client/react'
import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { useTranslation } from 'react-i18next'
import AuthShell from '../components/AuthShell'
import { VerifyCustomerEmailMutation } from '../graphql/operations'

export default function VerifyEmailPage() {
  const { t } = useTranslation()
  const client = useApolloClient()
  const [params] = useSearchParams()
  const token = params.get('token')
  const [result, setResult] = useState<'loading' | 'verified' | 'invalid'>(token ? 'loading' : 'invalid')
  useEffect(() => {
    if (!token) return
    window.history.replaceState(null, '', '/verify-email')
    void client.mutate({ mutation: VerifyCustomerEmailMutation, variables: { token }, fetchPolicy: 'no-cache' })
      .then(({ data }) => setResult(data?.verifyCustomerEmail ? 'verified' : 'invalid'))
      .catch(() => setResult('invalid'))
  }, [client, token])
  return <AuthShell><section className="flex w-full min-w-0 max-w-sm flex-col gap-6">
    <h1 className="text-title-card font-bold md:text-display-promo">{t('identity.verifyTitle')}</h1>
    <p role="status" className={result === 'invalid' ? 'notice notice-negative' : result === 'verified' ? 'notice notice-positive' : 'text-body'}>{result === 'loading' ? t('identity.verifying') : result === 'verified' ? t('identity.verified') : t('identity.invalidLink')}</p>
    {result !== 'loading' && <Link className="btn-primary btn-lg" to="/login">{t('identity.goLogin')}</Link>}
  </section></AuthShell>
}
