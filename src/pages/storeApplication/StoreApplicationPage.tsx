import { useApolloClient } from '@apollo/client/react'
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { CopyErrorDetails } from '../../components/ErrorNotice'
import { FormSkeleton } from '../../components/Skeleton'
import { useFragment as unmask } from '../../gql'
import type { StoreApplicationInput } from '../../gql/graphql'
import { hasErrorCode } from '../../graphql/errors'
import { useDocumentTitle } from '../../i18n/useDocumentTitle'
import { clearDraftToken, readDraftToken, saveDraftToken } from '../../storeApplication/draftToken'
import { applicationErrorMessage, documentLabel, fieldErrorsOf, fieldId, pathLabel, ruleMessage } from '../../storeApplication/errors'
import { consentVersions, diffInput, emptyForm, isEmptyInput, toInput, viewToForm } from '../../storeApplication/form'
import type { ApplicationForm, ApplicationView } from '../../storeApplication/form'
import {
  SaveStoreApplicationDraftMutation, StoreApplicationStatusQuery, StoreApplicationView, SubmitStoreApplicationMutation,
} from '../../storeApplication/operations'
import { STEPS, stepOfPath, validateAll, validateStep } from '../../storeApplication/validation'
import type { FieldErrors, StepId } from '../../storeApplication/validation'
import { buttonClass, ErrorsContext, primaryButtonClass } from './fieldContext'
import BankStep from './steps/BankStep'
import BranchesStep from './steps/BranchesStep'
import CompanyStep from './steps/CompanyStep'
import DocumentsStep from './steps/DocumentsStep'
import EmployeesStep from './steps/EmployeesStep'
import RepresentativeStep from './steps/RepresentativeStep'
import ReviewStep from './steps/ReviewStep'
import StoreApplicationShell from './Shell'
import VerifyEmail from './VerifyEmail'

type Phase = 'loading' | 'loadError' | 'verify' | 'form' | 'submitted' | 'closed'

/** Errors ordered by step, so the first one is the earliest step's. */
function firstStepOf(errors: FieldErrors): StepId | null {
  const steps = Object.keys(errors).map(stepOfPath)
  return STEPS.find(step => steps.includes(step)) ?? null
}

export default function StoreApplicationPage() {
  const { t } = useTranslation()
  useDocumentTitle('meta.storeApplicationTitle')
  const client = useApolloClient()
  const [token, setToken] = useState<string | null>(() => readDraftToken())
  const [phase, setPhase] = useState<Phase>(() => (readDraftToken() ? 'loading' : 'verify'))
  const [notice, setNotice] = useState<string | null>(null)
  const [view, setView] = useState<ApplicationView | null>(null)
  const [form, setForm] = useState<ApplicationForm>(emptyForm)
  const [baseline, setBaseline] = useState<StoreApplicationInput>({})
  const [step, setStep] = useState<StepId>('company')
  const [errors, setErrors] = useState<FieldErrors>({})
  // The list of everything to fix shows after trying to go on, not while the fields are being filled.
  const [showSummary, setShowSummary] = useState(false)
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved'>('idle')
  const [apiError, setApiError] = useState<{ text: string; cause: unknown; operation: string } | null>(null)
  const [warnings, setWarnings] = useState<ApplicationView['warnings']>([])
  const [savedForLater, setSavedForLater] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const headingRef = useRef<HTMLHeadingElement>(null)
  const stepRef = useRef<HTMLFieldSetElement>(null)

  // Focus moves after the render that shows the new step or the errors. A state (not a ref) so the request is
  // handled by the effect of that render, never by a pending effect of an earlier one.
  const [focusRequest, setFocusRequest] = useState<{ kind: 'heading' | 'error'; n: number } | null>(null)
  const requestFocus = useCallback((kind: 'heading' | 'error') => setFocusRequest(current => ({ kind, n: (current?.n ?? 0) + 1 })), [])
  // Layout effect: focus moves in the same commit that shows the step, before anything else can run.
  useLayoutEffect(() => {
    if (!focusRequest) return
    if (focusRequest.kind === 'heading') { headingRef.current?.focus(); return }
    const invalid = stepRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')
    ;(invalid ?? document.getElementById('sa-error-summary'))?.focus()
  }, [focusRequest])

  const applyView = useCallback((next: ApplicationView) => {
    setView(next)
    const nextForm = viewToForm(next)
    setForm(nextForm)
    setBaseline(toInput(nextForm, consentVersions(next)))
  }, [])

  const backToVerify = useCallback((message: string | null) => {
    clearDraftToken()
    setToken(null)
    setView(null)
    setForm(emptyForm())
    setBaseline({})
    setErrors({})
    setNotice(message)
    setPhase('verify')
  }, [])

  // Loads the application of the token (on start, after verifying and when the API says it is no longer editable).
  useEffect(() => {
    if (!token || phase !== 'loading') return
    let active = true
    client.query({ query: StoreApplicationStatusQuery, variables: { token }, fetchPolicy: 'no-cache' }).then(result => {
      if (!active) return
      const loaded = unmask(StoreApplicationView, result.data?.storeApplicationStatus)
      if (!loaded) { setPhase('loadError'); return }
      applyView(loaded)
      setPhase(loaded.editable ? 'form' : 'closed')
      requestFocus('heading')
    }, cause => {
      if (!active) return
      if (hasErrorCode(cause, 'APPLICATION_TOKEN_INVALID')) backToVerify(t('storeApplication.tokenInvalid'))
      else { setApiError({ text: applicationErrorMessage(cause), cause, operation: 'StoreApplicationStatus' }); setPhase('loadError') }
    })
    return () => { active = false }
  }, [applyView, backToVerify, client, phase, requestFocus, t, token])

  const update = useCallback((change: (draft: ApplicationForm) => void) => {
    setForm(current => {
      const draft = JSON.parse(JSON.stringify(current)) as ApplicationForm
      change(draft)
      return draft
    })
    setSaveState(state => (state === 'saved' ? 'idle' : state))
  }, [])

  const clearError = useCallback((path: string) => setErrors(current => {
    if (!current[path]) return current
    const next = { ...current }
    delete next[path]
    return next
  }), [])

  const context = (complete: boolean) => ({
    applicantEmail: view?.applicantEmail,
    complete,
    hasStoredIdNumber: Boolean(view?.legalRepresentative?.idDocument?.numberMasked),
    hasStoredClabe: Boolean(view?.bank?.clabeMasked),
    documents: view?.documents ?? [],
  })

  // A field left without its data, or with a wrong one, says so right away.
  const checkField = (path: string) => {
    const error = validateStep(step, form, context(true))[path]
    if (error) setErrors(current => ({ ...current, [path]: error }))
  }
  const errorsContext = { errors, clear: clearError, check: checkField }

  function showErrors(next: FieldErrors) {
    setErrors(next)
    setShowSummary(true)
    const first = firstStepOf(next)
    if (first) setStep(first)
    requestFocus('error')
  }

  /** The API failed: field errors go to their fields, an expired token back to the email, the rest to an alert. */
  function handleError(cause: unknown, operation: string) {
    if (hasErrorCode(cause, 'APPLICATION_TOKEN_INVALID')) { backToVerify(t('storeApplication.tokenInvalid')); return }
    if (hasErrorCode(cause, 'APPLICATION_NOT_EDITABLE') && token) { setPhase('loading'); return }
    const fieldErrors = fieldErrorsOf(cause)
    if (fieldErrors) { setApiError(null); showErrors(fieldErrors); return }
    setApiError({ text: applicationErrorMessage(cause), cause, operation })
    requestFocus('error')
  }

  /** Saves what changed since the last save (nothing when nothing changed). */
  async function persist(): Promise<boolean> {
    if (!token) return false
    const patch = diffInput(baseline, toInput(form, consentVersions(view)))
    if (isEmptyInput(patch)) return true
    setSaveState('saving')
    setApiError(null)
    try {
      const result = await client.mutate({ mutation: SaveStoreApplicationDraftMutation, variables: { token, input: patch }, fetchPolicy: 'no-cache' })
      const saved = unmask(StoreApplicationView, result.data?.saveStoreApplicationDraft)
      if (!saved) throw new Error('empty save')
      applyView(saved)
      setWarnings(saved.warnings)
      setSaveState('saved')
      return true
    } catch (cause) {
      setSaveState('idle')
      handleError(cause, 'SaveStoreApplicationDraft')
      return false
    }
  }

  // Saving or submitting freezes the step (its fields are disabled, so no edit is lost when the saved view comes back);
  // an upload in progress only blocks leaving the step.
  const busy = saveState === 'saving' || submitting
  const [uploads, setUploads] = useState(0)
  const navigationBlocked = busy || uploads > 0
  const onUploadBusy = useCallback((delta: 1 | -1) => setUploads(current => Math.max(0, current + delta)), [])

  /** Leaves the step: its formats always have to be right; `complete` (Next) also asks for its required fields. */
  async function goTo(target: StepId, complete: boolean) {
    if (navigationBlocked) return
    const stepErrors = validateStep(step, form, context(complete))
    if (Object.keys(stepErrors).length) { setApiError(null); showErrors(stepErrors); return }
    setErrors({})
    setShowSummary(false)
    setSavedForLater(false)
    setWarnings([])
    if (!(await persist())) return
    setStep(target)
    requestFocus('heading')
  }

  async function saveForLater() {
    if (navigationBlocked) return
    const stepErrors = validateStep(step, form, context(false))
    if (Object.keys(stepErrors).length) { showErrors(stepErrors); return }
    if (await persist()) { setSavedForLater(true) }
  }

  async function submit() {
    if (navigationBlocked || !token) return
    const all = validateAll(form, context(true))
    if (Object.keys(all).length) { setApiError(null); showErrors(all); return }
    setErrors({})
    if (!(await persist())) return
    setSubmitting(true)
    try {
      const result = await client.mutate({ mutation: SubmitStoreApplicationMutation, variables: { token }, fetchPolicy: 'no-cache' })
      const submitted = unmask(StoreApplicationView, result.data?.submitStoreApplication)
      if (submitted) setView(submitted)
      setPhase('submitted')
      requestFocus('heading')
    } catch (cause) {
      handleError(cause, 'SubmitStoreApplication')
    } finally {
      setSubmitting(false)
    }
  }

  function onVerified(next: string) {
    saveDraftToken(next)
    setToken(next)
    setNotice(null)
    setPhase('loading')
  }

  if (phase === 'verify') return <StoreApplicationShell title={t('storeApplication.title')}>
    <h2 className="text-title-small font-bold">{t('storeApplication.verify.title')}</h2>
    <VerifyEmail onVerified={onVerified} notice={notice} />
  </StoreApplicationShell>

  if (phase === 'loading') return <StoreApplicationShell title={t('storeApplication.title')}>
    <FormSkeleton label={t('storeApplication.loading')} />
  </StoreApplicationShell>

  if (phase === 'loadError') return <StoreApplicationShell title={t('storeApplication.title')}>
    <div className="notice notice-negative"><p role="alert">{apiError?.text ?? t('errors.UNKNOWN')}</p>{apiError && <CopyErrorDetails error={apiError.cause} operation={apiError.operation} />}</div>
    <button type="button" className={`${buttonClass} self-start`} onClick={() => { setApiError(null); setPhase('loading') }}>{t('common.retry')}</button>
  </StoreApplicationShell>

  if (phase === 'submitted' || phase === 'closed') return <StoreApplicationShell title={t('storeApplication.title')}>
    <h2 ref={headingRef} tabIndex={-1} className="text-title-small font-bold outline-none">{t(phase === 'submitted' ? 'storeApplication.submitted.title' : 'storeApplication.closed.title')}</h2>
    <p>{t(phase === 'submitted' ? 'storeApplication.submitted.text' : 'storeApplication.closed.text')}</p>
    <Link className={`${primaryButtonClass} self-start`} to="/registrar-tienda/estado">{t('storeApplication.submitted.statusLink')}</Link>
    <button type="button" className={`${buttonClass} self-start`} onClick={() => backToVerify(t('storeApplication.forgotten'))}>{t('storeApplication.forget')}</button>
  </StoreApplicationShell>

  function warningText(warning: ApplicationView['warnings'][number]) {
    const index = /\[(\d+)\]/.exec(warning.field)?.[1]
    if (warning.code === 'EMPLOYEE_BRANCHES_PRUNED') return t('storeApplication.warnings.EMPLOYEE_BRANCHES_PRUNED', { number: Number(index ?? 0) + 1 })
    const document = /^documents\.([A-Z_]+)/.exec(warning.field)?.[1]
    if (warning.code === 'DOCUMENTS_DROPPED' && document) {
      return t('storeApplication.warnings.DOCUMENTS_DROPPED', { document: documentLabel(document, index === undefined ? null : Number(index)) })
    }
    return t('storeApplication.warnings.generic')
  }

  const index = STEPS.indexOf(step)
  const stepErrorPaths = Object.keys(errors).filter(path => stepOfPath(path) === step)
  const listedErrors = showSummary ? stepErrorPaths : []
  const otherStepErrors = Object.keys(errors).length - stepErrorPaths.length
  const branchNames = form.branches.map((branch, i) => branch.name.trim() || t('storeApplication.branches.branchLegend', { number: i + 1 }))
  const stepProps = { form, update, view }

  const stepsNav = <nav aria-label={t('storeApplication.stepsLabel')}>
    <ol className="chip-row lg:flex-col lg:gap-1 lg:overflow-visible lg:rounded-2xl lg:border lg:border-canvas-soft lg:bg-canvas lg:p-2">
      {STEPS.map((id, i) => <li key={id} className="shrink-0">
        <button type="button" aria-current={id === step ? 'step' : undefined} disabled={navigationBlocked} onClick={() => void goTo(id, false)}
          className="chip lg:w-full lg:justify-start lg:bg-transparent lg:hover:bg-canvas-soft lg:aria-[current=step]:bg-brand">
          <span className="sr-only">{t('storeApplication.stepNumber', { number: i + 1, total: STEPS.length })} </span>
          <span aria-hidden="true">{i + 1}. </span>{t(`storeApplication.steps.${id}.short`)}
        </button>
      </li>)}
    </ol>
  </nav>

  return <StoreApplicationShell title={t('storeApplication.title')} aside={stepsNav}>

    <div className="flex flex-col gap-1">
      <h2 id="sa-step-heading" ref={headingRef} tabIndex={-1} className="text-title-card font-bold outline-none">{t(`storeApplication.steps.${step}.title`)}</h2>
      <p className="text-body">{t(`storeApplication.steps.${step}.why`)}</p>
    </div>

    {/* The single live region of the form: saving, saved and saved for later. */}
    <p role="status" aria-live="polite" className="min-h-5 text-sm text-body">
      {saveState === 'saving' ? t('storeApplication.saving') : savedForLater ? t('storeApplication.later.text') : saveState === 'saved' ? t('storeApplication.saved') : ''}
    </p>

    {warnings.length > 0 && <div className="notice notice-warning">
      <ul>{warnings.map(warning => <li key={`${warning.code}:${warning.field}`}>{warningText(warning)}</li>)}</ul>
    </div>}

    {(listedErrors.length > 0 || apiError) && <div id="sa-error-summary" tabIndex={-1} className="notice notice-negative outline-none">
      {apiError && <><p>{apiError.text}</p><CopyErrorDetails error={apiError.cause} operation={apiError.operation} /></>}
      {listedErrors.length > 0 && <>
        <p className="font-medium">{t('storeApplication.errorSummary', { count: listedErrors.length })}</p>
        <ul className="list-disc pl-5">
          {listedErrors.map(path => <li key={path}><a className="inline-flex min-h-11 items-center underline underline-offset-4" href={`#${fieldId(path)}`}
            onClick={event => { const target = document.getElementById(fieldId(path)); if (target) { event.preventDefault(); target.focus() } }}>
            {pathLabel(path)}: {ruleMessage(errors[path])}
          </a></li>)}
        </ul>
      </>}
      {otherStepErrors > 0 && <p>{t('storeApplication.otherStepErrors', { count: otherStepErrors })}</p>}
    </div>}

    <ErrorsContext.Provider value={errorsContext}>
      <fieldset ref={stepRef} disabled={busy} aria-labelledby="sa-step-heading" className="m-0 flex min-w-0 flex-col gap-4 border-0 p-0" aria-busy={busy}>
        {step === 'company' && <CompanyStep {...stepProps} />}
        {step === 'representative' && <RepresentativeStep {...stepProps} />}
        {step === 'branches' && <BranchesStep {...stepProps} />}
        {step === 'bank' && <BankStep {...stepProps} />}
        {step === 'employees' && <EmployeesStep {...stepProps} />}
        {step === 'documents' && token && <DocumentsStep view={view} token={token} branchNames={branchNames} onApplied={setView} onBusyChange={onUploadBusy} />}
        {step === 'review' && <ReviewStep {...stepProps} onEdit={target => void goTo(target, false)} />}
      </fieldset>
    </ErrorsContext.Provider>

    <div className="flex flex-wrap items-center gap-3 border-t border-canvas-soft pt-4">
      {index > 0 && <button type="button" className={buttonClass} disabled={navigationBlocked} onClick={() => void goTo(STEPS[index - 1], false)}>{t('storeApplication.back')}</button>}
      {step === 'review'
        ? <button type="button" className={primaryButtonClass} disabled={navigationBlocked} onClick={() => void submit()}>{t(submitting ? 'storeApplication.submitting' : 'storeApplication.submit')}</button>
        : <button type="button" className={primaryButtonClass} disabled={navigationBlocked} onClick={() => void goTo(STEPS[index + 1], true)}>{t('storeApplication.next')}</button>}
      <button type="button" className={`${buttonClass} sm:ml-auto`} disabled={navigationBlocked} onClick={() => void saveForLater()}>{t('storeApplication.later.button')}</button>
    </div>
  </StoreApplicationShell>
}
