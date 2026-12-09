import { useApolloClient } from '@apollo/client/react'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { CopyErrorDetails } from '../../components/ErrorNotice'
import { RowsSkeleton } from '../../components/Skeleton'
import { formatDateTime } from '../../format'
import { useFragment as unmask } from '../../gql'
import { hasErrorCode } from '../../graphql/errors'
import { useDocumentTitle } from '../../i18n/useDocumentTitle'
import { clearDraftToken, readDraftToken } from '../../storeApplication/draftToken'
import { applicationErrorMessage } from '../../storeApplication/errors'
import type { ApplicationView } from '../../storeApplication/form'
import { StoreApplicationStatusQuery, StoreApplicationView } from '../../storeApplication/operations'
import { buttonClass, primaryButtonClass } from './fieldContext'
import StoreApplicationShell from './Shell'

type State =
  | { kind: 'noToken'; forgotten?: boolean }
  | { kind: 'loading' }
  | { kind: 'error'; message: string; cause?: unknown }
  | { kind: 'loaded'; application: ApplicationView }

/** /registrar-tienda/estado: status, history and the reviewer's requested changes of the application in this tab. */
export default function StoreApplicationStatusPage() {
  const { t, i18n } = useTranslation()
  useDocumentTitle('meta.storeApplicationStatusTitle')
  const client = useApolloClient()
  const [token] = useState(() => readDraftToken())
  const [state, setState] = useState<State>(() => (token ? { kind: 'loading' } : { kind: 'noToken' }))

  useEffect(() => {
    if (!token || state.kind !== 'loading') return
    let active = true
    client.query({ query: StoreApplicationStatusQuery, variables: { token }, fetchPolicy: 'no-cache' }).then(result => {
      const application = unmask(StoreApplicationView, result.data?.storeApplicationStatus)
      if (active) setState(application ? { kind: 'loaded', application } : { kind: 'error', message: t('errors.UNKNOWN') })
    }, cause => {
      if (!active) return
      if (hasErrorCode(cause, 'APPLICATION_TOKEN_INVALID')) { clearDraftToken(); setState({ kind: 'noToken' }) }
      else setState({ kind: 'error', message: applicationErrorMessage(cause), cause })
    })
    return () => { active = false }
  }, [client, state.kind, t, token])

  const title = t('storeApplication.status.title')
  if (state.kind === 'noToken') return <StoreApplicationShell title={title}>
    {state.forgotten && <p role="status">{t('storeApplication.forgotten')}</p>}
    <p>{t('storeApplication.status.noToken')}</p>
    <Link className={`${primaryButtonClass} self-start`} to="/registrar-tienda">{t('storeApplication.status.verify')}</Link>
  </StoreApplicationShell>

  if (state.kind === 'loading') return <StoreApplicationShell title={title}><RowsSkeleton label={t('storeApplication.loading')} /></StoreApplicationShell>

  if (state.kind === 'error') return <StoreApplicationShell title={title}>
    <div className="notice notice-negative"><p role="alert">{state.message}</p><CopyErrorDetails error={state.cause} operation="StoreApplicationStatus" /></div>
    <button type="button" className={`${buttonClass} self-start`} onClick={() => setState({ kind: 'loading' })}>{t('common.retry')}</button>
  </StoreApplicationShell>

  const { application } = state
  const history = [...application.statusHistory].reverse()
  const requested = application.status === 'CHANGES_REQUESTED' ? history.find(entry => entry.status === 'CHANGES_REQUESTED')?.reason : null
  return <StoreApplicationShell title={title}>
    <p className="text-lg">{t('storeApplication.status.current')} <strong>{t(`storeApplication.statuses.${application.status}`)}</strong></p>
    <p className="max-w-[70ch] text-body">{t(`storeApplication.statusHelp.${application.status}`)}</p>
    {requested && <section className="notice notice-warning" aria-labelledby="sa-requested">
      <h2 id="sa-requested" className="font-bold">{t('storeApplication.status.requestedChanges')}</h2>
      <p className="max-w-[70ch] whitespace-pre-line">{requested}</p>
    </section>}
    {application.editable && <Link className={`${primaryButtonClass} self-start`} to="/registrar-tienda">{t('storeApplication.status.continue')}</Link>}
    <section aria-labelledby="sa-history">
      <h2 id="sa-history" className="mb-3 text-title-small font-bold">{t('storeApplication.status.history')}</h2>
      <ol className="divide-y divide-canvas-soft rounded-2xl border border-canvas-soft">
        {history.map((entry, i) => <li key={`${entry.at}:${i}`} className="p-4 text-sm">
          <strong>{t(`storeApplication.statuses.${entry.status}`)}</strong> · <time dateTime={entry.at}>{formatDateTime(entry.at, i18n.language)}</time>
          {entry.reason && <p className="mt-1 whitespace-pre-line">{entry.reason}</p>}
        </li>)}
      </ol>
    </section>
    <button type="button" className={`${buttonClass} self-start`} onClick={() => { clearDraftToken(); setState({ kind: 'noToken', forgotten: true }) }}>{t('storeApplication.forget')}</button>
  </StoreApplicationShell>
}
