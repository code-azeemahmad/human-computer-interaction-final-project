import type { ButtonHTMLAttributes } from 'react'
import { Link, type LinkProps } from 'react-router'

const VARIANTS = {
  primary: 'bg-gentian text-surface hover:bg-gentian-dark',
  quiet: 'bg-gentian-tint text-gentian hover:bg-line',
  outline: 'border border-field-line bg-surface text-ink hover:bg-page',
  danger: 'bg-danger text-surface hover:opacity-90',
}
const SIZES = { normal: 'h-12 px-6', small: 'h-10 px-4' }

interface Look {
  variant?: keyof typeof VARIANTS
  size?: keyof typeof SIZES
}

const look = ({ variant = 'primary', size = 'normal' }: Look, extra = '') =>
  `inline-flex items-center justify-center gap-2 rounded-control font-semibold whitespace-nowrap transition-colors disabled:cursor-not-allowed disabled:bg-line disabled:text-ink-soft ${VARIANTS[variant]} ${SIZES[size]} ${extra}`

export function Button({
  variant,
  size,
  className,
  type = 'button',
  ...props
}: Look & ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button type={type} className={look({ variant, size }, className)} {...props} />
}

export function ButtonLink({
  variant,
  size,
  className,
  ...props
}: Look & Omit<LinkProps, 'className'> & { className?: string }) {
  return <Link className={look({ variant, size }, className)} {...props} />
}
