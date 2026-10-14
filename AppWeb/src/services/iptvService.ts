export interface Channel {
  id: string;
  name: string;
  logo: string;
  url: string;
  group: string;
}

export interface PlaylistConfig {
  id: string;
  name: string;
  type: 'm3u' | 'xtream';
  url: string;
  username?: string;
  password?: string;
}

const STORAGE_KEY = '@beepapp_playlists';
// CORS proxy para quando o domínio original bloqueia requisições de browser
const CORS_PROXY = 'https://corsproxy.io/?';

export const getSavedPlaylists = (): PlaylistConfig[] => {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) return JSON.parse(saved);
  } catch (e) {
    console.error('Erro ao ler playlists salvas', e);
  }
  return [];
};

export const savePlaylist = (playlist: PlaylistConfig) => {
  const current = getSavedPlaylists();
  const updated = [...current.filter(p => p.id !== playlist.id), playlist];
  localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
};

export const deletePlaylist = (id: string) => {
  const current = getSavedPlaylists();
  const updated = current.filter(p => p.id !== id);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
};

export const fetchChannelsFromPlaylist = async (config: PlaylistConfig): Promise<Channel[]> => {
  if (config.type === 'xtream') {
    return fetchXtreamChannels(config);
  } else {
    return fetchM3UChannels(config.url);
  }
};

const fetchXtreamChannels = async (config: PlaylistConfig): Promise<Channel[]> => {
  try {
    const baseUrl = config.url.endsWith('/') ? config.url.slice(0, -1) : config.url;
    const apiUrl = `${baseUrl}/player_api.php?username=${config.username}&password=${config.password}&action=get_live_streams`;
    const response = await fetch(apiUrl);
    const data = await response.json();
    if (!Array.isArray(data)) return [];
    return data.map((item: any) => ({
      id: String(item.stream_id),
      name: item.name,
      logo: item.stream_icon || '',
      url: `${baseUrl}/live/${config.username}/${config.password}/${item.stream_id}.m3u8`,
      group: item.category_name || 'Ao Vivo'
    }));
  } catch (error) {
    console.error('Erro no Xtream:', error);
    return [];
  }
};

const fetchWithFallback = async (url: string): Promise<string> => {
  // Tenta direto primeiro (funciona para URLs com CORS aberto como iptv-org.github.io)
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(12000) });
    if (res.ok) return res.text();
    console.warn('[iptvService] Resposta não OK direto:', res.status, url);
  } catch (e) {
    console.warn('[iptvService] Falha direta, tentando proxy:', url);
  }
  // Fallback: CORS proxy
  try {
    const res = await fetch(CORS_PROXY + encodeURIComponent(url), { signal: AbortSignal.timeout(15000) });
    if (res.ok) return res.text();
  } catch (e) {
    console.warn('[iptvService] Falha também no proxy:', url);
  }
  throw new Error('Não foi possível baixar a playlist: ' + url);
};

export const fetchM3UChannels = async (url: string = 'https://iptv-org.github.io/iptv/countries/br.m3u'): Promise<Channel[]> => {
  try {
    const text = await fetchWithFallback(url);
    const channels = parseM3U(text);
    console.log(`[iptvService] ${url} → ${channels.length} canais`);
    // Limita a 500 canais por lista para não sobrecarregar a TV
    return channels.slice(0, 500);
  } catch (error) {
    console.error('[iptvService] Erro ao baixar lista M3U:', error);
    return [];
  }
};

const parseM3U = (m3u: string): Channel[] => {
  const lines = m3u.split(/\r?\n/);
  const channels: Channel[] = [];
  let currentChannel: Partial<Channel> = {};

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();

    if (line.startsWith('#EXTINF:')) {
      const logoMatch = line.match(/tvg-logo="([^"]*)"/);
      const groupMatch = line.match(/group-title="([^"]*)"/);
      const commaIndex = line.lastIndexOf(',');
      const name = commaIndex !== -1 ? line.substring(commaIndex + 1).trim() : '';
      if (!name) continue;

      currentChannel = {
        id: `ch-${i}-${Math.random().toString(36).slice(2, 7)}`,
        name,
        logo: logoMatch?.[1] || '',
        group: groupMatch?.[1] || 'Outros',
      };
    } else if (line && !line.startsWith('#') && currentChannel.name) {
      currentChannel.url = line;
      channels.push(currentChannel as Channel);
      currentChannel = {};
    }
  }

  return channels;
};
