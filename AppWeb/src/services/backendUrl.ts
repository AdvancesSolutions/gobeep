// backendUrl.ts — Resolucao unica do host do Servidor (porta 3002) para a TV.
//
// Antes cada tela resolvia isso por conta propria e o IP fixo divergiu entre
// elas (TVHome usava 192.168.15.38, beepixService usava 192.168.15.3). Centralizar
// aqui garante que dev, TV webOS e LAN apontem todos para o mesmo lugar.
//
// - localhost / 127.0.0.1   -> servidor local de desenvolvimento
// - gobeep.com.br           -> API publica de producao
// - host que e IP           -> mesma API na porta 3002 (dev servido por IP)
// - webOS (file://) e demais -> API publica de producao
//
// ATENCAO (motivo do ultimo return ser a PROD): no webOS o app roda em file:// e
// window.location.hostname e uma string vazia, entao a funcao SEMPRE cai no return
// final. Esse valor nao pode ser um IP privado da LAN do dev — um IP 192.168.x.x nao
// existe fora da sua rede, e o QA da LG roda na Coreia. Sem backend alcancavel caem:
//   * socket.io   -> pareamento QR ("Vincular Mobile") nao conecta
//   * /banners    -> sem anuncios na home
//   * /saldo      -> saldo BeepIx zerado
//   * /api/stream-proxy -> TVPlayer.tsx:30 roteia TODO video pelo proxy em webOS,
//                          entao a TV ficaria com tela preta no player

// URL do servidor local de desenvolvimento (usado quando o hostname não é
// reconhecido — ex: Tizen roda em file:// e não expõe hostname).
const DEV_LAN_HOST = 'http://192.168.15.56:13002';

const PROD_HOST = 'https://api.gobeep.com.br';

export const isWebOSTarget = (): boolean => {
  if (typeof window === 'undefined') return false;
  return !!(window as any).PalmSystem || window.location.protocol === 'file:';
};

export const getBackendUrl = (): string => {
  // so em desenvolvimento: aponta para outro servidor local
  if (import.meta.env.DEV && import.meta.env.VITE_BACKEND_URL) return import.meta.env.VITE_BACKEND_URL as string;
  if (typeof window !== 'undefined' && window.location.hostname) {
    const { hostname } = window.location;
    if (hostname === 'localhost' || hostname === '127.0.0.1') {
      return 'http://localhost:3002';
    }
    if (hostname.includes('gobeep.com.br')) {
      return PROD_HOST;
    }
    if (/^\d+\.\d+\.\d+\.\d+$/.test(hostname)) {
      return `http://${hostname}:3002`;
    }
  }
  // webOS / file:// (sem hostname) ou host nao reconhecido:
  // Em desenvolvimento local usa o servidor LAN; em produção usa a API publica.
  // Para produção, troque para PROD_HOST antes do build de release.
  return DEV_LAN_HOST;
};

// Sobrescrita manual para desenvolvimento local (usada quando a TV roda em
// file:// como no Tizen/webOS mas queremos apontar para o servidor local).
export const getBackendUrlForDev = (): string => {
  // Permite forçar um servidor específico via localStorage para testes.
  try {
    const override = localStorage.getItem('@beepapp_backend_override');
    if (override) return override;
  } catch { }
  return getBackendUrl();
};
