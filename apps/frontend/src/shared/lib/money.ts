const formatters = new Map<number, Intl.NumberFormat>()

const formatter = (fractionDigits: number) => {
  let format = formatters.get(fractionDigits)
  if (!format) {
    format = new Intl.NumberFormat('es-CO', {
      style: 'currency',
      currency: 'COP',
      minimumFractionDigits: fractionDigits,
      maximumFractionDigits: fractionDigits,
    })
    formatters.set(fractionDigits, format)
  }
  return format
}

/**
 * Formats an amount in cents of COP as Colombians read it: `$ 250.000`.
 * Cents are shown only when there are any (`$ 1.234,50`).
 */
export function formatCop(amountInCents: number): string {
  return formatter(amountInCents % 100 === 0 ? 0 : 2).format(
    amountInCents / 100,
  )
}
