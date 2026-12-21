/**
 * ═══════════════════════════════════════════════════════════════════════════
 *  CONTROLE REMOTO UNIVERSAL — Samsung (Tizen) · LG (webOS) · Android TV ·
 *  navegadores (Chromium antigo das Smart TVs) · celular (D-Pad virtual)
 * ═══════════════════════════════════════════════════════════════════════════
 *
 * Cada fabricante envia as mesmas teclas com nomes/códigos diferentes:
 *   • Samsung  = "Return" (keyCode 10009), "Enter" 13, pause "MediaPause" 19,
 *                volume 447/448/449, canal 427/428, play 415, stop 413...
 *   • LG       = "GoBack" (keyCode 461), Enter 13, play 415, stop 413...
 *   • Android TV = back 4, DPAD 19/20/21/22, center 23, volume 24/25, mute 164...
 *   • Chromium antigo = "Up"/"Left"/"Ok" com keyCode 38/37/13.
 *
 * Este módulo traduz TUDO para um vocabulário único (`TVRemoteKey`), então a
 * lógica de navegação do app fica 100% independente da marca da TV.
 */

import { useEffect, useRef } from 'react';

export type TVRemoteKey =
  // Navegação / D-Pad
  | 'up' | 'down' | 'left' | 'right' | 'ok'
  | 'back' | 'exit' | 'menu' | 'info' | 'home' | 'guide'
  // Canais
  | 'channelUp' | 'channelDown'
  // Mídia
  | 'play' | 'pause' | 'playPause' | 'stop' | 'rewind' | 'fastForward'
  | 'previous' | 'next' | 'record'
  // Áudio
  | 'volumeUp' | 'volumeDown' | 'mute'
  // Teclas coloridas
  | 'red' | 'green' | 'yellow' | 'blue'
  // Dígitos (salto direto de canal)
  | 'digit0' | 'digit1' | 'digit2' | 'digit3' | 'digit4'
  | 'digit5' | 'digit6' | 'digit7' | 'digit8' | 'digit9';

/**
 * Globals expostos pelas plataformas de Smart TV (Tizen, webOS, Android TV).
 * Não fazem parte do DOM padrão, por isso são tipados aqui.
 */
interface TVPlatformGlobals {
  tizen?: { tvinputdevice?: { registerKey?: (k: string) => void; registerKeyBatch?: (k: string[]) => void } };
  PalmSystem?: unknown;
  webOSSystem?: unknown;
  BeepTVPlatform?: unknown;
}

const tvGlobals = (): TVPlatformGlobals =>
  (typeof window !== 'undefined' ? (window as unknown as TVPlatformGlobals) : {});

export const isTizen = (): boolean => !!tvGlobals().tizen;

export const isWebOS = (): boolean => {
  const g = tvGlobals();
  return !!(g.PalmSystem || g.webOSSystem);
};

export const isAndroidTV = (): boolean => !!tvGlobals().BeepTVPlatform;

/**
 * Mapeamento por `e.key` — funciona em Chrome/Tizen/webOS modernos e é o
 * primeiro a ser consultado (é a fonte mais confiável do navegador).
 */
const KEY_NAME_MAP: Record<string, TVRemoteKey> = {
  // Navegação
  ArrowUp: 'up', Up: 'up',
  ArrowDown: 'down', Down: 'down',
  ArrowLeft: 'left', Left: 'left',
  ArrowRight: 'right', Right: 'right',
  Enter: 'ok', Select: 'ok', Ok: 'ok', OK: 'ok', ' ': 'ok',

  // Voltar / sair (todos os fabricantes)
  Backspace: 'back',
  Escape: 'back',
  GoBack: 'back',
  Back: 'back',
  Return: 'back',
  Exit: 'exit',
  BrowserBack: 'back',

  // Menu / info
  Menu: 'menu', ContextMenu: 'menu', Info: 'info', Guide: 'guide', Home: 'home',
  TVMenu: 'menu', TVInfo: 'info',

  // Canais
  ChannelUp: 'channelUp', ChannelDown: 'channelDown',
  PageUp: 'channelUp', PageDown: 'channelDown',

  // Mídia
  MediaPlay: 'play',
  MediaPause: 'pause',
  MediaPlayPause: 'playPause',
  MediaStop: 'stop',
  MediaRewind: 'rewind',
  MediaFastForward: 'fastForward',
  MediaTrackPrevious: 'previous',
  MediaTrackNext: 'next',
  MediaRecord: 'record',
  Play: 'play', Pause: 'pause', Stop: 'stop',
  Rewind: 'rewind', FastForward: 'fastForward',

  // Áudio
  VolumeUp: 'volumeUp', VolumeDown: 'volumeDown',
  AudioVolumeUp: 'volumeUp', AudioVolumeDown: 'volumeDown',
  VolumeMute: 'mute', AudioVolumeMute: 'mute', Unmute: 'mute', Mute: 'mute',

  // Teclas coloridas (LG webOS + Tizen registradas via tvinputdevice)
  ColorF0Red: 'red', ColorF1Green: 'green', ColorF2Yellow: 'yellow', ColorF3Blue: 'blue',
  Red: 'red', Green: 'green', Yellow: 'yellow', Blue: 'blue',
  F1: 'red', F2: 'green', F3: 'yellow', F4: 'blue',
};

/**
 * Mapeamento por keyCode — Samsung (Tizen) + LG (webOS). Ambos usam o mesmo
 * "keyspec" da indústria, por isso valem para as duas marcas.
 */
const TV_KEYCODE_MAP: Record<number, TVRemoteKey> = {
  8: 'back',        // Backspace
  13: 'ok',         // Enter
  27: 'back',       // Escape
  37: 'left',       // ArrowLeft
  38: 'up',         // ArrowUp
  39: 'right',      // ArrowRight
  40: 'down',       // ArrowDown

  // Mídia
  19: 'pause',      // MediaPause (Samsung/webOS)
  412: 'rewind',    // MediaRewind / Track anterior
  413: 'stop',      // MediaStop
  415: 'play',      // MediaPlay
  417: 'fastForward', // MediaFastForward / Próxima faixa
  425: 'record',    // MediaRecord
  10252: 'playPause', // MediaPlayPause (Samsung 2015+)

  // Canais
  427: 'channelUp',
  428: 'channelDown',
  33: 'channelUp',
  34: 'channelDown',

  // Áudio
  447: 'volumeUp',
  448: 'volumeDown',
  449: 'mute',

  // Teclas coloridas (LG webOS e Samsung antigos)
  403: 'red',
  404: 'green',
  405: 'yellow',
  406: 'blue',

  // Navegação / sistema
  457: 'info',      // Info (Samsung)
  10009: 'back',    // Return (Samsung Tizen — chave crítica)
  10182: 'exit',    // Exit (Samsung Tizen)
  10181: 'ok',      // Enter (Samsung Tizen)
  461: 'back',      // GoBack (LG webOS — chave crítica)

  // Dígitos (teclado numérico do controle)
  48: 'digit0', 49: 'digit1', 50: 'digit2', 51: 'digit3', 52: 'digit4',
  53: 'digit5', 54: 'digit6', 55: 'digit7', 56: 'digit8', 57: 'digit9',
  96: 'digit0', 97: 'digit1', 98: 'digit2', 99: 'digit3', 100: 'digit4',
  101: 'digit5', 102: 'digit6', 103: 'digit7', 104: 'digit8', 105: 'digit9',
};

/**
 * Mapeamento Android TV (TVKeycode do Android, reportado pelo WebView/Chrome).
 * IMPORTANTE: em Android TV as setas usam 19-22, que na Samsung significam
 * Pause/Media — por isso este mapa só é consultado quando a plataforma é
 * Android TV ou quando o `e.key` não veio preenchido.
 */
const ANDROID_KEYCODE_MAP: Record<number, TVRemoteKey> = {
  4: 'back',           // KEYCODE_BACK
  3: 'home',           // KEYCODE_HOME
  19: 'up',            // DPAD_UP
  20: 'down',          // DPAD_DOWN
  21: 'left',          // DPAD_LEFT
  22: 'right',         // DPAD_RIGHT
  23: 'ok',            // DPAD_CENTER
  66: 'ok',            // ENTER
  82: 'menu',          // MENU
  165: 'menu',         // BOOKMARK (comum em remotos chineses)
  24: 'volumeUp',      // VOLUME_UP
  25: 'volumeDown',    // VOLUME_DOWN
  164: 'mute',         // VOLUME_MUTE
  85: 'playPause',     // MEDIA_PLAY_PAUSE
  126: 'play',         // MEDIA_PLAY
  127: 'pause',        // MEDIA_PAUSE
  128: 'stop',         // MEDIA_STOP
  89: 'rewind',        // MEDIA_REWIND
  90: 'fastForward',   // MEDIA_FAST_FORWARD
  87: 'previous',      // MEDIA_PREVIOUS
  88: 'next',          // MEDIA_NEXT
  166: 'channelUp',
  167: 'channelDown',
  16: 'back',
  111: 'back',
} as Record<number, TVRemoteKey>;

const DIGIT_KEYS: TVRemoteKey[] = ['digit0', 'digit1', 'digit2', 'digit3', 'digit4', 'digit5', 'digit6', 'digit7', 'digit8', 'digit9'];

/**
 * Converte um KeyboardEvent nativo (controle real ou D-Pad virtual do celular)
 * no vocabulário único. Retorna `null` para teclas que não interessam.
 */
export function normalizeKey(e: KeyboardEvent): TVRemoteKey | null {
  const key = e.key;

  // 1) Nome da tecla (mais confiável quando preenchido)
  if (key && key !== 'Unidentified' && key !== 'Process' && key !== 'Dead') {
    const mapped = KEY_NAME_MAP[key];
    if (mapped) return mapped;
    if (/^[0-9]$/.test(key)) return DIGIT_KEYS[Number(key)];
  }

  const code = e.keyCode || e.which || 0;
  if (!code) return null;

  // 2) Android TV: mapa próprio (setas 19-22)
  if (isAndroidTV() && ANDROID_KEYCODE_MAP[code]) {
    return ANDROID_KEYCODE_MAP[code];
  }

  // 3) Samsung / LG / navegador (keyspec comum)
  const mappedTv = TV_KEYCODE_MAP[code];
  if (mappedTv) return mappedTv;

  // 4) Fallback Android quando o `e.key` veio vazio
  const mappedAndroid = ANDROID_KEYCODE_MAP[code];
  if (mappedAndroid) return mappedAndroid;

  return null;
}

/**
 * Samsung Tizen esconde as teclas coloridas até serem registradas explicitamente.
 * Chamado uma vez na inicialização do app (seguro nas demais plataformas).
 */
export function registerTVRemoteKeys(): void {
  try {
    const dev = tvGlobals().tizen?.tvinputdevice;
    if (!dev) return;
    const keys = ['ColorF0Red', 'ColorF1Green', 'ColorF2Yellow', 'ColorF3Blue'];
    if (typeof dev.registerKeyBatch === 'function') {
      try { dev.registerKeyBatch(keys); return; } catch { /* fallback individual */ }
    }
    if (typeof dev.registerKey === 'function') {
      const registerKey = dev.registerKey;
      keys.forEach((k) => { try { registerKey.call(dev, k); } catch { /* já registrado */ } });
    }
  } catch { /* plataforma sem suporte — ignora */ }
}

/**
 * Hook: assina o keydown UMA única vez e mantém o handler atualizado via ref.
 * Isso evita remover/recriar listeners a cada render (custo real em Smart TV
 * antiga, que tem CPU/GPU limitados).
 *
 * Use em conjunto com `preventDefault` apenas para as teclas realmente
 * tratadas — assim teclado de texto (busca/login) continua digitando normal.
 */
export function useTVRemoteHandler(
  handler: (key: TVRemoteKey, e: KeyboardEvent) => void,
  capture = false
): void {
  const ref = useRef(handler);
  useEffect(() => { ref.current = handler; });
  useEffect(() => {
    const listener = (e: KeyboardEvent) => {
      const k = normalizeKey(e);
      if (!k) return;
      ref.current(k, e);
    };
    window.addEventListener('keydown', listener, capture);
    return () => window.removeEventListener('keydown', listener, capture);
  }, [capture]);
}

/** Alvos de texto: quando o foco está neles, o handler não deve engolir a digitação. */
export function isTypingTarget(e: KeyboardEvent): boolean {
  const el = (e.target || null) as HTMLElement | null;
  if (!el) return false;
  const tag = (el.tagName || '').toLowerCase();
  return tag === 'input' || tag === 'textarea' || el.isContentEditable === true;
}
