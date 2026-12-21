/**
 * Abre telas de configuração do sistema da TV (Wi-Fi, rede, som, imagem...).
 * Só funciona em LG webOS (usa o PalmServiceBridge nativo, sem webOSTV.js).
 * Fora do webOS retorna false para a UI mostrar um aviso.
 */
type Bridge = { onservicecallback: ((msg: string) => void) | null; call: (uri: string, params: string) => void };

export const canOpenSystemSettings = (): boolean =>
  typeof window !== 'undefined' && typeof (window as any).PalmServiceBridge === 'function';

export function launchWebOSApp(id: string, params?: Record<string, unknown>): Promise<boolean> {
  return new Promise((resolve) => {
    const Ctor = typeof window !== 'undefined' ? (window as any).PalmServiceBridge : undefined;
    if (typeof Ctor !== 'function') { resolve(false); return; }
    try {
      const bridge: Bridge = new Ctor();
      const timer = setTimeout(() => resolve(true), 1500);
      bridge.onservicecallback = (msg: string) => {
        clearTimeout(timer);
        try { resolve(JSON.parse(msg)?.returnValue !== false); } catch { resolve(true); }
      };
      bridge.call('luna://com.webos.applicationManager/launch', JSON.stringify({ id, params: params || {} }));
    } catch { resolve(false); }
  });
}

export type SystemSettingKey = 'wifi' | 'network' | 'sound' | 'picture' | 'general' | 'all';

const TARGETS: Record<SystemSettingKey, Record<string, unknown>> = {
  wifi: { target: 'network' },
  network: { target: 'network' },
  sound: { target: 'sound' },
  picture: { target: 'picture' },
  general: { target: 'general' },
  all: {},
};

export const openSystemSetting = (key: SystemSettingKey) =>
  launchWebOSApp('com.palm.app.settings', TARGETS[key]);
