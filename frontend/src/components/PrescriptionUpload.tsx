import { useMutation } from '@tanstack/react-query'
import { FileCheck, LoaderCircle, Upload } from 'lucide-react'
import { useId } from 'react'
import { api } from '../lib/api'
import type { Prescription } from '../lib/types'
import { FieldError } from './Field'

interface PrescriptionUploadProps {
  value: Prescription | null
  onChange: (prescription: Prescription | null) => void
  error?: string
}

/** The file is checked as soon as it is chosen, so problems show before the order is placed. */
export function PrescriptionUpload({ value, onChange, error }: PrescriptionUploadProps) {
  const id = useId()
  const upload = useMutation({ mutationFn: api.uploadPrescription, onSuccess: onChange })
  const message = upload.error?.message ?? error
  const Icon = upload.isPending ? LoaderCircle : value ? FileCheck : Upload

  return (
    <div>
      <label
        htmlFor={id}
        className={`flex items-center gap-4 rounded-control border-2 border-dashed p-4 focus-within:outline-3 focus-within:outline-gentian hover:bg-page ${message ? 'border-danger' : 'border-field-line'}`}
      >
        <Icon
          size={24}
          className={`shrink-0 ${value ? 'text-success' : 'text-gentian'} ${upload.isPending ? 'animate-spin' : ''}`}
          aria-hidden
        />
        <span>
          {upload.isPending && 'Checking your file'}
          {!upload.isPending && value && (
            <>
              <strong className="font-semibold">{value.original_name}</strong> added. Choose another
              file to replace it.
            </>
          )}
          {!upload.isPending && !value && (
            <strong className="font-semibold text-gentian">Choose prescription file</strong>
          )}
          <span className="block text-small text-ink-soft">JPG, PNG or PDF, up to 5 MB</span>
        </span>
      </label>
      <input
        id={id}
        name="prescription"
        type="file"
        className="sr-only"
        accept="image/jpeg,image/png,application/pdf"
        aria-invalid={Boolean(message)}
        aria-describedby={`${id}-error`}
        disabled={upload.isPending}
        onChange={(event) => {
          const file = event.target.files?.[0]
          event.target.value = ''
          if (!file) return
          onChange(null)
          upload.mutate(file)
        }}
      />
      <p role="status" className="sr-only">
        {upload.isPending && 'Checking your file'}
        {value && `${value.original_name} added`}
      </p>
      {message && <FieldError id={`${id}-error`}>{message}</FieldError>}
    </div>
  )
}
