import { useTranslation } from 'react-i18next'
import { clabeViolation } from '../../../storeApplication/validation'
import { useFieldA11y } from '../fieldContext'
import { FieldGroup, TextField } from '../fields'
import type { StepProps } from './shared'

/** Live state of a CLABE being typed: nothing until 18 digits, then whether its check digit (weights 3-7-1) holds. */
function clabeStatus(value: string): 'typing' | 'valid' | 'invalid' {
  const digits = value.replace(/\s+/g, '')
  if (digits.length < 18 && /^\d*$/.test(digits)) return 'typing'
  return clabeViolation(digits) ? 'invalid' : 'valid'
}

export default function BankStep({ form, update, view }: StepProps) {
  const { t } = useTranslation()
  const bank = form.bank
  const stored = view?.bank
  const status = clabeStatus(bank.clabe)
  const clabeError = useFieldA11y('bank.clabe').message
  return <FieldGroup legend={t('storeApplication.bank.legend')}>
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <TextField className="sm:col-span-2" path="bank.clabe" label={t('storeApplication.fields.clabe')} inputMode="numeric" value={bank.clabe} maxLength={18}
        onChange={v => update(d => { d.bank.clabe = v.replace(/[^\d]/g, '') })}
        hint={stored?.clabeMasked ? t('storeApplication.hints.storedSecret', { masked: stored.clabeMasked }) : t('storeApplication.hints.clabe')} required={!stored?.clabeMasked} />
      <p className="text-sm sm:col-span-2" role="status" aria-live="polite">
        {bank.clabe && status === 'valid' && <span className="text-positive-ink">{t('storeApplication.bank.clabeValid')}</span>}
        {bank.clabe && status === 'invalid' && !clabeError && <span className="text-negative">{t('storeApplication.bank.clabeInvalid')}</span>}
      </p>
      {stored?.resolvedBank && <p className="text-sm sm:col-span-2">{t('storeApplication.bank.resolvedBank', { name: stored.resolvedBank.name })}</p>}
      <TextField path="bank.bankName" label={t('storeApplication.fields.bankName')} value={bank.bankName} onChange={v => update(d => { d.bank.bankName = v })} maxLength={80} required />
      <TextField path="bank.accountHolder" label={t('storeApplication.fields.accountHolder')} value={bank.accountHolder} onChange={v => update(d => { d.bank.accountHolder = v })} maxLength={200}
        hint={t('storeApplication.hints.accountHolder')} required />
    </div>
  </FieldGroup>
}
