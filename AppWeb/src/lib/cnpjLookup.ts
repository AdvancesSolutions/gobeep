import { validateCnpj } from './cnpj'
import { panelForCnae, type PanelId } from './cnae'

// Consulta pública (BrasilAPI). Troque CNPJ_API_BASE se a equipe decidir usar um endpoint próprio do backend.
export const CNPJ_API_BASE = 'https://brasilapi.com.br/api/cnpj/v1'

export type CorpResult =
  | { ok: true; cnpj: string; razaoSocial: string; cnae: string; panel: PanelId }
  | { ok: false; kind: 'invalid' | 'not_found' | 'unavailable' | 'unmapped'; message: string }

type BrasilApiCnpj = {
  razao_social?: string
  cnae_fiscal?: number | string
  cnaes_secundarios?: { codigo: number | string }[]
  porte?: string
  opcao_pelo_mei?: boolean
}

const MSG = {
  invalid: 'CNPJ inválido. Confira os 14 caracteres e tente de novo.',
  not_found: 'Não encontramos esse CNPJ. Confira o número e tente de novo.',
  unavailable: 'Não foi possível consultar o CNPJ agora. Tente novamente em instantes.',
}

export async function lookupCorpCnpj(raw: string, fetcher: typeof fetch = fetch): Promise<CorpResult> {
  const check = validateCnpj(raw)
  if (!check.ok) return { ok: false, kind: 'invalid', message: MSG.invalid }

  let data: BrasilApiCnpj
  try {
    const res = await fetcher(`${CNPJ_API_BASE}/${check.cnpj}`)
    if (res.status === 404 || res.status === 400) return { ok: false, kind: 'not_found', message: MSG.not_found }
    if (!res.ok) return { ok: false, kind: 'unavailable', message: MSG.unavailable }
    data = await res.json()
  } catch {
    return { ok: false, kind: 'unavailable', message: MSG.unavailable }
  }

  const panel = panelForCnae({
    cnaePrincipal: data.cnae_fiscal,
    cnaesSecundarios: (data.cnaes_secundarios || []).map((c) => c.codigo),
    porte: data.porte,
    mei: data.opcao_pelo_mei,
  })
  return {
    ok: true,
    cnpj: check.cnpj,
    razaoSocial: data.razao_social || '',
    cnae: String(data.cnae_fiscal ?? ''),
    panel,
  }
}
