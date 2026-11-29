export function formatCurrencyPen(amount: number): string {
  return `S/ ${amount.toFixed(2)}`
}

export function formatConfidencePct(probability: number): string {
  return `${Math.round(probability * 100)}%`
}

export function formatShortTime(iso: string): string {
  const date = new Date(iso)

  if (Number.isNaN(date.getTime())) {
    return iso
  }

  return date.toLocaleTimeString('es-PE', {
    hour: '2-digit',
    minute: '2-digit'
  })
}
