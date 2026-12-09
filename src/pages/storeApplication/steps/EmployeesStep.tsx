import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { EMPLOYEE_ROLES, LIMITS, needsDriverLicense, VEHICLE_TYPES } from '../../../storeApplication/catalogs'
import { fieldId } from '../../../storeApplication/errors'
import { emptyEmployee } from '../../../storeApplication/form'
import type { EmployeeForm } from '../../../storeApplication/form'
import { buttonClass } from '../fieldContext'
import { CheckboxField, FieldGroup, SelectField, TextField } from '../fields'
import type { StepProps } from './shared'

function EmployeeFields({ index, employee, branchNames, update, onRemove }: { index: number; employee: EmployeeForm; branchNames: string[]; update: StepProps['update']; onRemove: () => void }) {
  const { t } = useTranslation()
  const p = `employees[${index}]`
  const set = (change: (e: EmployeeForm) => void) => update(d => change(d.employees[index]))
  return <FieldGroup legend={t('storeApplication.employees.employeeLegend', { number: index + 1 })}>
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      <TextField path={`${p}.name`} label={t('storeApplication.fields.employees_name')} value={employee.name} onChange={v => set(e => { e.name = v })} maxLength={120} required />
      <TextField path={`${p}.email`} label={t('storeApplication.fields.employees_email')} type="email" inputMode="email" value={employee.email} onChange={v => set(e => { e.email = v })} hint={t('storeApplication.hints.employeeEmail')} required />
      <TextField path={`${p}.phone`} label={t('storeApplication.fields.employees_phone')} type="tel" inputMode="tel" value={employee.phone} onChange={v => set(e => { e.phone = v })} hint={t('storeApplication.hints.optional')} />
      <SelectField path={`${p}.role`} label={t('storeApplication.fields.role')} value={employee.role} onChange={v => set(e => { e.role = v })}
        options={EMPLOYEE_ROLES.map(role => ({ value: role, label: t(`storeApplication.roles.${role}`) }))} placeholder={t('storeApplication.choose')} required />
    </div>
    <FieldGroup legend={t('storeApplication.employees.branchesLegend')} path={`${p}.branchIndexes`}>
      {branchNames.map((name, b) => <CheckboxField key={b} path={`${p}.branchIndexes.${b}`} label={name} checked={employee.branchIndexes.includes(b)}
        onChange={checked => set(e => { e.branchIndexes = checked ? [...e.branchIndexes, b].sort((x, y) => x - y) : e.branchIndexes.filter(n => n !== b) })} />)}
    </FieldGroup>
    {employee.role === 'DELIVERY' && <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      <SelectField path={`${p}.vehicleType`} label={t('storeApplication.fields.vehicleType')} value={employee.vehicleType} onChange={v => set(e => { e.vehicleType = v })}
        options={VEHICLE_TYPES.map(type => ({ value: type, label: t(`storeApplication.vehicles.${type}`) }))} placeholder={t('storeApplication.choose')} required />
      {needsDriverLicense(employee.vehicleType) && <TextField path={`${p}.driverLicenseNumber`} label={t('storeApplication.fields.driverLicenseNumber')} value={employee.driverLicenseNumber}
        onChange={v => set(e => { e.driverLicenseNumber = v.toUpperCase() })} maxLength={30} required />}
    </div>}
    <button type="button" className={`${buttonClass} self-start text-red-700`} onClick={onRemove}>{t('storeApplication.employees.remove', { number: index + 1 })}</button>
  </FieldGroup>
}

export default function EmployeesStep({ form, update }: StepProps) {
  const { t } = useTranslation()
  // After adding or removing an item, focus moves (once the list re-renders) to the new item or the add button.
  const [focusTarget, setFocus] = useState<{ id: string; n: number } | null>(null)
  useEffect(() => {
    if (focusTarget) document.getElementById(focusTarget.id)?.focus()
  }, [focusTarget])
  const setFocusTarget = (id: string) => setFocus(current => ({ id, n: (current?.n ?? 0) + 1 }))
  const branchNames = form.branches.map((branch, i) => branch.name.trim() || t('storeApplication.branches.branchLegend', { number: i + 1 }))

  return <FieldGroup legend={t('storeApplication.employees.listLegend', { count: form.employees.length })} path="employees" description={t('storeApplication.employees.limits', { max: LIMITS.employeesMax })}>
    {form.employees.length === 0 && <p className="text-sm text-(--pickaroo-muted)">{t('storeApplication.employees.none')}</p>}
    {form.employees.map((employee, i) => <EmployeeFields key={i} index={i} employee={employee} branchNames={branchNames} update={update}
      onRemove={() => { update(d => { d.employees.splice(i, 1) }); setFocusTarget('sa-add-employee') }} />)}
    {form.employees.length < LIMITS.employeesMax && <button id="sa-add-employee" type="button" className={`${buttonClass} self-start`}
      onClick={() => { update(d => { d.employees.push(emptyEmployee()) }); setFocusTarget(fieldId(`employees[${form.employees.length}].name`)) }}>{t('storeApplication.employees.add')}</button>}
  </FieldGroup>
}
