import { useEffect, useState } from 'react'
import Modal from './Modal'
import Button from './Button'
import { SelectField, TextField } from './FormFields'

/**
 * Small config-driven form in a dialog, used for simple records
 * (locations, teams, roles). fields: [{ name, label, type, options, required }]
 */
export default function SimpleFormModal({ open, onClose, title, fields, initialValues, onSave, submitLabel = 'Save' }) {
  const [values, setValues] = useState({})
  const [errors, setErrors] = useState({})

  useEffect(() => {
    if (open) {
      setValues(initialValues || {})
      setErrors({})
    }
  }, [open, initialValues])

  function handleSubmit(e) {
    e.preventDefault()
    const found = {}
    fields.forEach((f) => {
      const v = values[f.name]
      if (f.required && (v === undefined || String(v).trim() === '')) found[f.name] = `${f.label} is required.`
      if (f.type === 'number' && v !== '' && v !== undefined && Number(v) < 0) found[f.name] = `${f.label} can’t be negative.`
    })
    setErrors(found)
    if (Object.keys(found).length) return
    const cleaned = { ...values }
    fields.forEach((f) => {
      if (f.type === 'number') cleaned[f.name] = Number(cleaned[f.name])
      else if (typeof cleaned[f.name] === 'string') cleaned[f.name] = cleaned[f.name].trim()
    })
    onSave(cleaned)
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" form="simple-form">{submitLabel}</Button>
        </>
      }
    >
      <form id="simple-form" onSubmit={handleSubmit} noValidate className="space-y-4">
        {fields.map((f) =>
          f.options ? (
            <SelectField key={f.name} label={f.label} required={f.required} value={values[f.name] ?? ''} onChange={(e) => setValues({ ...values, [f.name]: e.target.value })} options={f.options} placeholder={f.placeholder} error={errors[f.name]} />
          ) : (
            <TextField key={f.name} label={f.label} type={f.type || 'text'} required={f.required} value={values[f.name] ?? ''} onChange={(e) => setValues({ ...values, [f.name]: e.target.value })} error={errors[f.name]} min={f.type === 'number' ? 0 : undefined} step={f.step} />
          )
        )}
      </form>
    </Modal>
  )
}
