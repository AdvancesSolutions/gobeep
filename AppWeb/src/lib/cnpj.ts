// Validação de CNPJ (formato e dígitos verificadores), incluindo o formato alfanumérico.
// Regra: cada caractere vale o código ASCII - 48 (dígitos 0-9 e letras A-Z viram 17-42).

const WEIGHTS_1 = [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]
const WEIGHTS_2 = [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]

export function normalizeCnpj(value: string): string {
  return String(value || '').toUpperCase().replace(/[^0-9A-Z]/g, '')
}

function checkDigit(base: string, weights: number[]): number {
  const sum = base.split('').reduce((acc, ch, i) => acc + (ch.charCodeAt(0) - 48) * weights[i]!, 0)
  const rest = sum % 11
  return rest < 2 ? 0 : 11 - rest
}

export type CnpjCheck = { ok: true; cnpj: string } | { ok: false; reason: 'format' | 'digits' }

export function validateCnpj(value: string): CnpjCheck {
  const cnpj = normalizeCnpj(value)
  if (!/^[0-9A-Z]{14}$/.test(cnpj)) return { ok: false, reason: 'format' }
  if (/^(.)\1{13}$/.test(cnpj)) return { ok: false, reason: 'digits' }
  const d1 = checkDigit(cnpj.slice(0, 12), WEIGHTS_1)
  const d2 = checkDigit(cnpj.slice(0, 12) + d1, WEIGHTS_2)
  if (cnpj[12] !== String(d1) || cnpj[13] !== String(d2)) return { ok: false, reason: 'digits' }
  return { ok: true, cnpj }
}

// Formata para exibição: 00.000.000/0000-00
export function formatCnpj(value: string): string {
  const c = normalizeCnpj(value).slice(0, 14)
  const parts = [c.slice(0, 2), c.slice(2, 5), c.slice(5, 8), c.slice(8, 12), c.slice(12, 14)]
  const seps = ['.', '.', '/', '-']
  return parts.reduce((out, part, i) => (part ? out + (i > 0 && out ? seps[i - 1] : '') + part : out), '')
}
