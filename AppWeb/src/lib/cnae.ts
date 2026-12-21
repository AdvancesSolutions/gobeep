// Regras de CNAE → painel. Os códigos seguem a CNAE 2.3 do IBGE (divisão 60, radiodifusão).
// Confirme a lista com a equipe antes de publicar: é a regra de negócio, não um dado técnico.
//
// Ordem de decisão:
// 1. CNAE principal (ou qualquer secundário) de rádio → painel de rádios
// 2. CNAE principal (ou secundário) de TV → painel de TVs
// 3. Porte ME ou MEI → painel de anunciantes
// 4. Qualquer outro caso → revisão manual (o usuário escolhe o segmento)

export type PanelId = 'radio' | 'tv' | 'anunciante' | 'revisao'

export const PANEL_LABELS: Record<PanelId, string> = {
  radio: 'Painel para Rádios',
  tv: 'Painel para TVs',
  anunciante: 'Painel para Anunciantes',
  revisao: 'Revisão manual',
}

// Prefixos sem pontuação: 6010 = rádio; 6021 = TV aberta; 6022 = TV por assinatura.
const RADIO_PREFIXES = ['6010']
const TV_PREFIXES = ['6021', '6022']

export type CnaeCode = string | number | null | undefined

export function onlyDigits(code: CnaeCode): string {
  return String(code ?? '').replace(/\D/g, '')
}

export type CompanyProfile = {
  cnaePrincipal: CnaeCode
  cnaesSecundarios?: CnaeCode[]
  // Texto de porte vindo da consulta, ex.: "MICRO EMPRESA", "EMPRESA DE PEQUENO PORTE", "DEMAIS"
  porte?: string | null
  mei?: boolean
}

export function panelForCnae(profile: CompanyProfile): PanelId {
  const all = [profile.cnaePrincipal, ...(profile.cnaesSecundarios || [])].map(onlyDigits).filter(Boolean)
  if (all.some((c) => RADIO_PREFIXES.some((p) => c.startsWith(p)))) return 'radio'
  if (all.some((c) => TV_PREFIXES.some((p) => c.startsWith(p)))) return 'tv'
  const porte = String(profile.porte || '').toUpperCase()
  if (profile.mei || porte.includes('MICRO')) return 'anunciante'
  return 'revisao'
}
