import { Slot } from '@radix-ui/react-slot'
import { cva } from 'class-variance-authority'
import type { ComponentProps } from 'react'
const style = cva('inline-flex items-center justify-center', {
  variants: { variant: { primary: 'button', secondary: 'outline' } },
  defaultVariants: { variant: 'primary' },
})
export function Button({
  asChild = false,
  variant = 'primary',
  className = '',
  ...props
}: ComponentProps<'button'> & { asChild?: boolean; variant?: 'primary' | 'secondary' }) {
  const Tag = asChild ? Slot : 'button'
  return <Tag className={style({ variant, className })} {...props} />
}
