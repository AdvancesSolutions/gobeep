/** Canais do painel para o app (target=app). A lista de tvChannels.ts fica so como reserva sem internet.
 *  Listas M3U entram aqui pelo servidor, so se o Painel Gerencial marcar o destino "App mobile". */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { TV_CATS, TV_CHANNELS } from './tvChannels';
import { getAudienceUrl } from '../src/config/server';

type Channel = [string, string, number, string];
const CACHE_KEY = '@beepapp_tvpanel';
const NAMES_KEY = '@beepapp_tvpanel_names';
const BUILTIN = TV_CHANNELS.map((c) => c[0]);
/** Parte da grade sem as listas M3U: painel quando chega, senao a reserva embutida. */
let baseChannels: Channel[] = TV_CHANNELS.map((c) => [...c] as Channel);
let applied = '';

async function fetchPanel(): Promise<any[] | null> {
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), 6000);
  try {
    const r = await fetch(`${getAudienceUrl()}/channels?target=app`, { signal: abort.signal });
    const d = r.ok ? await r.json() : null;
    return Array.isArray(d) ? d : null;
  } catch { return null; } finally { clearTimeout(timer); }
}

/** Favoritos, "fora do ar" e ultimo canal sao guardados por posicao: converte pelo nome. */
async function remap() {
  const now = TV_CHANNELS.map((c) => c[0]);
  const saved = await AsyncStorage.getItem(NAMES_KEY);
  const old: string[] = saved ? JSON.parse(saved) : BUILTIN;
  const ix = (i: string) => now.indexOf(old[Number(i)]);
  for (const key of ['@beepapp_tvplayer_fav', '@beepapp_tvplayer_dead']) {
    const raw = await AsyncStorage.getItem(key);
    if (!raw) continue;
    const next: Record<number, true> = {};
    Object.keys(JSON.parse(raw)).forEach((k) => { const j = ix(k); if (j >= 0) next[j] = true; });
    await AsyncStorage.setItem(key, JSON.stringify(next));
  }
  const last = await AsyncStorage.getItem('@beepapp_tvplayer_last');
  if (last != null) {
    const j = ix(last);
    if (j >= 0) await AsyncStorage.setItem('@beepapp_tvplayer_last', String(j));
    else await AsyncStorage.removeItem('@beepapp_tvplayer_last');
  }
  await AsyncStorage.setItem(NAMES_KEY, JSON.stringify(now));
}

/** Atualiza TV_CHANNELS com o painel e as listas M3U do admin. Devolve uma assinatura que muda quando a lista muda. */
export async function syncPanelChannels(): Promise<string> {
  try {
    let list = await fetchPanel();
    if (list) await AsyncStorage.setItem(CACHE_KEY, JSON.stringify(list));
    else if (!applied) list = JSON.parse((await AsyncStorage.getItem(CACHE_KEY)) || 'null');
    if (list) {
      baseChannels = list.map((c) => {
        let url = String(c.url || '');
        const i = url.indexOf('/api/stream-proxy.m3u8?url=');
        if (i >= 0) url = decodeURIComponent(url.slice(i + 27));
        const group = String(c.group || c.category || 'TV Aberta');
        let cat = TV_CATS.indexOf(group);
        if (cat < 0) cat = TV_CATS.push(group) - 1;
        return [String(c.name || ''), url, cat, String(c.logo || '')] as Channel;
      });
    }
    const next = [...baseChannels];
    const sig = JSON.stringify(next);
    if (sig === applied) return applied;
    TV_CHANNELS.length = 0;
    TV_CHANNELS.push(...next);
    applied = sig;
    await remap();
    return applied;
  } catch { return applied || 'reserva'; }
}
