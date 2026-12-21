import Constants from 'expo-constants';

/**
 * FONTE ÚNICA da URL do servidor Beep (Express + Socket.io).
 *
 * Toda a comunicação do AppMobile com o ecossistema — incluindo a integração
 * com o AppWeb TV (pareamento, controle remoto, chat, enquetes, Beepix) e o
 * BeeBank — passa por aqui. Não duplique a URL do servidor em outros arquivos.
 *
 * Histórico: antes cada tela calculava a URL por conta própria, com fallbacks
 * diferentes (10.0.2.2, 192.168.15.3, 192.168.15.56), o que deixava parte do
 * app apontando para o servidor errado.
 */

/** IP fixo do servidor. Usado quando não há dev server (build release). */
export const FALLBACK_SERVER_HOST = '192.168.15.3';

/** Porta do servidor Express + Socket.io. */
export const SERVER_PORT = 3002;

/**
 * Host do servidor:
 * - Em dev (Metro/Expo): usa o IP da máquina que roda o Metro (hostUri).
 * - Em release/offline: usa o IP fixo do servidor.
 */
export const getServerHost = (): string => {
  const hostUri = Constants.expoConfig?.hostUri;
  if (!hostUri) return FALLBACK_SERVER_HOST;

  const host = hostUri.split(':')[0];
  return host || FALLBACK_SERVER_HOST;
};

/** URL base do servidor (REST + Socket.io). Ex.: http://192.168.15.56:3002 */
export const getServerUrl = (): string => `http://${getServerHost()}:${SERVER_PORT}`;

/** Monta uma URL de endpoint REST. Ex.: getApiUrl('/admin/layouts') */
export const getApiUrl = (path: string): string =>
  `${getServerUrl()}${path.startsWith('/') ? '' : '/'}${path}`;

/** Audiencia ao vivo: no APK vai para o servidor publico (funciona fora da rede local). */
export const getAudienceUrl = (): string => (__DEV__ ? getServerUrl() : 'https://api.gobeep.com.br');
