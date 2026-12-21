import React, { useState, useEffect, useCallback, useRef, Component, type ErrorInfo } from 'react';
import { io, Socket } from 'socket.io-client';
import TVHome, { FALLBACK_PLAYLISTS } from './components/TVHome';
import TVPlayerView from './components/TVPlayerView';
import TVProfile from './components/TVProfile';
import TVLogin from './components/TVLogin';
import TVFxOverlay from './components/TVFxOverlay';
import type { Channel } from '../../services/iptvService';
import { fetchChannelsFromPlaylist } from '../../services/iptvService';
import { fetchBeepixBalance, storeBalance } from '../../services/beepixService';
import { getBackendUrl } from '../../services/backendUrl';

class PlayerErrorBoundary extends Component<{ children: React.ReactNode }, { hasError: boolean, error: Error | null }> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, error: null };
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error };
  }
  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Player crash:', error, errorInfo);
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="absolute inset-0 bg-red-900 text-white p-10 z-[99999] overflow-auto">
          <h1 className="text-4xl font-bold mb-4">Player Crash!</h1>
          <pre className="text-sm font-mono whitespace-pre-wrap">{this.state.error?.toString()}</pre>
          <pre className="text-sm font-mono mt-4 opacity-70">{this.state.error?.stack}</pre>
          <button onClick={() => window.location.reload()} className="mt-8 bg-white text-red-900 px-6 py-3 rounded font-bold">Reload</button>
        </div>
      );
    }
    return this.props.children;
  }
}

const getSocketUrl = () => {
  return getBackendUrl();
};

const DEFAULT_DEMO_CHANNELS: Channel[] = [
  { id: 'cidade-fm', name: 'Rádio Cidade FM (Ao Vivo)', logo: 'https://images.unsplash.com/photo-1598488035139-bdbb2231ce04?w=300', url: 'https://stream.zeno.fm/f3wvbbqmdg8uv', group: 'Rádios Ao Vivo' },
  { id: 'tv-brasil', name: 'TV Brasil (Ao Vivo)', logo: 'https://upload.wikimedia.org/wikipedia/commons/thumb/8/87/TV_Brasil_logo_2019.svg/320px-TV_Brasil_logo_2019.svg.png', url: 'https://ebc-tvbrasil.akamaized.net/hls/live/2042211/tvbrasil/master.m3u8', group: 'TV Aberta' },
  { id: 'tv-globo', name: 'TV Globo (Ao Vivo)', logo: 'https://upload.wikimedia.org/wikipedia/commons/thumb/6/62/TV_Globo_logo_2021.svg/320px-TV_Globo_logo_2021.svg.png', url: 'https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8', group: 'TV Aberta' },
  { id: 'band-news', name: 'Band News (Ao Vivo)', logo: 'https://upload.wikimedia.org/wikipedia/commons/thumb/e/e0/BandNews_TV.png/320px-BandNews_TV.png', url: 'https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8', group: 'Notícias' },
  { id: 'sbt-ao-vivo', name: 'SBT (Ao Vivo)', logo: 'https://upload.wikimedia.org/wikipedia/commons/thumb/0/02/Logo_SBT.svg/320px-Logo_SBT.svg.png', url: 'https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8', group: 'TV Aberta' },
  { id: 'record-tv', name: 'Record TV (Ao Vivo)', logo: 'https://upload.wikimedia.org/wikipedia/commons/thumb/2/2f/Record_TV_logo_2016.svg/320px-Record_TV_logo_2016.svg.png', url: 'https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8', group: 'TV Aberta' },
];

export default function TVApp() {
  const [isLoggedIn, setIsLoggedIn] = useState(() => {
    try { return !!localStorage.getItem('@beepapp_tv_user'); } catch { return false; }
  });
  const [tvUser, setTvUser] = useState<{ name: string; email: string } | null>(() => {
    try {
      const raw = localStorage.getItem('@beepapp_tv_user');
      return raw ? JSON.parse(raw) : null;
    } catch { return null; }
  });
  const [socket, setSocket] = useState<Socket | null>(null);
  const [channels, setChannels] = useState<Channel[]>(() => {
    try {
      const cached = localStorage.getItem('@beepapp_cached_channels');
      if (cached) {
        const parsed = JSON.parse(cached);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch { }
    return [];
  });
  const [channelsState, setChannelsState] = useState<'loading' | 'ready' | 'failed'>(() => {
    try {
      const cached = localStorage.getItem('@beepapp_cached_channels');
      if (cached) {
        const parsed = JSON.parse(cached);
        if (Array.isArray(parsed) && parsed.length > 0) return 'ready';
      }
    } catch { }
    return 'loading';
  });
  const [activeChannel, setActiveChannel] = useState<Channel | null>(null);
  const [view, setView] = useState<'home' | 'player'>('home');
  const [maximized, setMaximized] = useState(true);
  const [showProfile, setShowProfile] = useState(false);
  const [beepix, setBeepix] = useState<number>(0);
  interface ActiveAdItem {
    id: string;
    campaignId: string;
    advertiserId: string;
    layout: string;
    adUrl: string;
    targetUrl?: string;
    layoutDef?: {
      name?: string;
      adContainerCss: Record<string, string>;
      videoCss?: Record<string, string>;
    };
  }
  const [favorites, setFavorites] = useState<{ id: string; name: string; logo?: string; group?: string }[]>(() => {
    try {
      const raw = localStorage.getItem('@beepapp_tv_favorites');
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });
  const [activeAds, setActiveAds] = useState<ActiveAdItem[]>([]);
  const [lastPairSuccess, setLastPairSuccess] = useState<{ pin: string; ts: number } | null>(null);

  // Saldo Beepix compartilhado: fonte única de verdade entre Home, Profile e Player.
  useEffect(() => {
    fetchBeepixBalance().then(setBeepix).catch(() => { });
  }, []);

  const addBeepix = useCallback((amount: number) => {
    setBeepix((prev) => {
      const next = prev + amount;
      storeBalance(next); // persiste imediatamente (camada offline)
      return next;
    });
  }, []);

  const socketRef = useRef<Socket | null>(null);
  const channelsRef = useRef<Channel[]>([]);
  channelsRef.current = channels;

  const handleSelect = useCallback((ch: Channel) => {
    try {
      localStorage.setItem('@beepapp_last_channel', JSON.stringify({ channel: ch, ts: Date.now() }));
      // Salva array de recentes (máximo 10)
      const rawRecents = localStorage.getItem('@beepapp_recent_channels');
      let recents: Channel[] = rawRecents ? JSON.parse(rawRecents) : [];
      recents = recents.filter(r => r.id !== ch.id);
      recents.unshift(ch);
      if (recents.length > 10) recents = recents.slice(0, 10);
      localStorage.setItem('@beepapp_recent_channels', JSON.stringify(recents));
    } catch { }
    setActiveChannel(ch); setView('player'); setMaximized(true);
    socketRef.current?.emit('now_watching', { channelId: ch.id, name: ch.name, url: ch.url, logo: ch.logo });
  }, []);
  const handleMinimize = () => { setView('home'); setMaximized(false); };
  const handleMaximize = () => { setMaximized(true); setView('player'); };
  const handleClose = () => { setActiveChannel(null); setView('home'); setMaximized(false); };

  interface SystemConfig {
    debugLogEnabled: boolean;
    tvVisibility: {
      chat: boolean;
      qrCode: boolean;
      ads: boolean;
      polls: boolean;
      watermark: boolean;
      theme: string;
    };
    secretFeatures: {
      matrixMode: boolean;
      turboLatency: boolean;
      godMode: boolean;
    };
  }

  const [systemConfig, setSystemConfig] = useState<SystemConfig>({
    debugLogEnabled: false,
    tvVisibility: { chat: true, qrCode: true, ads: true, polls: true, watermark: true, theme: 'dark' },
    secretFeatures: { matrixMode: false, turboLatency: false, godMode: false }
  });
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [ghostReactionsActive, setGhostReactionsActive] = useState(false);

  useEffect(() => {
    // WebSocket primeiro: em Smart TV o handshake em polling custa 1-3s extra
    // por conexão e gera tráfego desnecessário. Polling fica como fallback.
    const s = io(getSocketUrl(), {
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 8000,
      timeout: 8000,
    });
    socketRef.current = s;
    setSocket(s);

    s.on('connect', () => {
      console.log('[TVApp] Conectado ao servidor socket');
      // PIN estável persistido: a TV se re-registra sozinha a cada conexão,
      // permitindo que celulares pareados restaurem o vínculo sem interação
      // (também após reinício do servidor ou da TV).
      let storedPin = '';
      try { storedPin = localStorage.getItem('@beepapp_tv_pin') || ''; } catch { }
      if (!/^\d{6}$/.test(storedPin)) {
        storedPin = String(Math.floor(100000 + Math.random() * 900000));
        try { localStorage.setItem('@beepapp_tv_pin', storedPin); } catch { }
      }
      s.emit('register_tv', { pin: storedPin });
      s.emit('ping_tv');
    });

    s.on('tv_config_update', (cfg: Partial<SystemConfig>) => {
      console.log('[TVApp] tv_config_update recebido:', cfg);
      setSystemConfig(prev => ({
        ...prev,
        ...cfg,
        tvVisibility: { ...prev.tvVisibility, ...(cfg.tvVisibility || {}) },
        secretFeatures: { ...prev.secretFeatures, ...(cfg.secretFeatures || {}) }
      }));
    });

    s.on('tv_remote_command', (cmd: { action: string; payload?: any }) => {
      console.log('[TVApp] tv_remote_command recebido:', cmd);
      if (!cmd || !cmd.action) return;

      if (cmd.action === 'toast_message') {
        const text = String(cmd.payload?.text || 'Mensagem do Administrador');
        setToastMessage(text);
        setTimeout(() => setToastMessage(null), 8000);
      } else if (cmd.action === 'reload_tv') {
        window.location.reload();
      } else if (cmd.action === 'force_channel') {
        const chId = cmd.payload?.channelId;
        if (chId && channelsRef.current.length > 0) {
          const target = channelsRef.current.find(c => c.id === chId || c.name.toLowerCase().includes(String(chId).toLowerCase()));
          if (target) handleSelect(target);
        }
      } else if (cmd.action === 'reaction_storm') {
        setGhostReactionsActive(true);
        setTimeout(() => setGhostReactionsActive(false), 12000);
      }
    });

    s.on('pair_success', (data: { pin?: string; beepix?: number }) => {
      console.log('[TVApp] Pareamento confirmado pelo servidor:', data);
      if (typeof data?.beepix === 'number') {
        setBeepix(data.beepix);
        storeBalance(data.beepix);
      }
      setLastPairSuccess({ pin: data?.pin || '', ts: Date.now() });
    });

    s.on('beepix_sync', (data: { beepix?: number }) => {
      if (typeof data?.beepix === 'number') {
        setBeepix(data.beepix);
        storeBalance(data.beepix);
      }
    });

    s.on('tv_channel_changed', (data: { channelName?: string; channelId?: string }) => {
      const name = (data?.channelName || '').trim();
      const id = data?.channelId;
      const ch = channelsRef.current.find((c) => (id ? c.id === id : c.name.toLowerCase() === name.toLowerCase()));
      if (ch) handleSelect(ch);
    });

    s.on('request_channels', (data: { from?: string }) => {
      s.emit('channels_list', {
        from: data?.from,
        channels: channelsRef.current.map((c) => ({ id: c.id, name: c.name, logo: c.logo, group: c.group })),
      });
    });

    s.on('favorites_list', (data: { favorites?: { id: string; name: string; logo?: string; group?: string }[] }) => {
      const list = Array.isArray(data?.favorites) ? data.favorites : [];
      setFavorites(list);
      try { localStorage.setItem('@beepapp_tv_favorites', JSON.stringify(list)); } catch {}
    });

    s.on('now_watching', (data: { channelId?: string; name?: string }) => {
      const id = data?.channelId; const name = (data?.name || '').trim();
      if (id || name) {
        const ch = channelsRef.current.find((c) => (id ? c.id === id : c.name.toLowerCase() === name.toLowerCase()));
        if (ch) handleSelect(ch);
      }
    });

    s.on('channels_updated', () => {
      console.log('[TVApp] Canais atualizados pelo Administrador. Recarregando grade...');
      loadChannels(true);
    });

    // Anúncios dinâmicos gerenciados na raiz da TV
    s.on('active_ads_update', (ads: ActiveAdItem[]) => {
      console.log('[TVApp] active_ads_update recebido:', ads);
      setActiveAds(Array.isArray(ads) ? ads : []);
    });

    s.on('tv_ad_start', (data: any) => {
      console.log('[TVApp] tv_ad_start recebido:', data);
      if (data?.activeAds) {
        setActiveAds(data.activeAds);
      } else if (data) {
        setActiveAds(prev => {
          const filtered = prev.filter(a => a.layout !== data.layout && a.campaignId !== data.campaignId);
          return [...filtered, data];
        });
      }
    });

    s.on('tv_ad_end', (data: any) => {
      console.log('[TVApp] tv_ad_end recebido:', data);
      if (data?.campaignId) {
        setActiveAds(prev => prev.filter(a => a.campaignId !== data.campaignId));
      } else if (data?.advertiserId) {
        setActiveAds(prev => prev.filter(a => a.advertiserId !== data.advertiserId));
      } else {
        setActiveAds([]);
      }
    });

    s.emit('get_active_ads');
    s.emit('favorites_get');

    // Heartbeat periódico a cada 15s para manter a TV registrada no servidor.
    // (Antes era 5s — o tráfego constante consumia CPU da TV e atrasava a UI)
    const heartbeatTimer = setInterval(() => {
      if (s.connected) {
        s.emit('ping_tv');
      }
    }, 15000);

    return () => {
      clearInterval(heartbeatTimer);
      s.disconnect();
      socketRef.current = null;
    };
  }, []);

  // Favorita/desfavorita um canal (persiste localmente e sincroniza com o backend/celular).
  const toggleFavorite = useCallback((ch: Channel) => {
    setFavorites((prev) => {
      const exists = prev.some((f) => f.id === ch.id);
      const next = exists ? prev.filter((f) => f.id !== ch.id) : [...prev, { id: ch.id, name: ch.name, logo: ch.logo, group: ch.group }];
      try { localStorage.setItem('@beepapp_tv_favorites', JSON.stringify(next)); } catch {}
      return next;
    });
    if (socket) {
      socket.emit('favorite_toggle', { item: { id: ch.id, name: ch.name, logo: ch.logo, group: ch.group } });
    }
  }, [socket]);

  const loadChannels = async (forceRefresh = false) => {
    // Se não tiver canais em memória, ativa loading; se já tiver cache, mantém tela ativa sem bloquear a TV
    if (channelsRef.current.length === 0) {
      setChannelsState('loading');
    }
    const all: Channel[] = [];
    let loadedFromBackend = false;

    // Lista de URLs candidatas para buscar os canais.
    // ANTES: cada URL era testada em SEQUÊNCIA com timeout de 3.5s — se a
    // primeira estivesse fora do ar a TV ficava até 14s sem canais.
    // AGORA: todas são testadas em PARALELO e vence a primeira que responder.
    // O cache-buster (?t=) só é usado quando o servidor avisa que os canais
    // mudaram, assim o navegador pode usar cache HTTP nas demais partidas.
    const cacheBuster = forceRefresh ? `?t=${Date.now()}` : '';
    const candidateUrls = Array.from(new Set([
      `${getBackendUrl()}/channels${cacheBuster}`,
      `http://192.168.15.56:13002/channels${cacheBuster}`,
      `https://api.gobeep.com.br/channels${cacheBuster}`,
      `http://localhost:3002/channels${cacheBuster}`
    ]));

    const fetchWithTimeout = async (url: string, ms: number): Promise<Channel[]> => {
      const ctrl = new AbortController();
      const timeoutId = setTimeout(() => ctrl.abort(), ms);
      try {
        const res = await fetch(url, { signal: ctrl.signal });
        if (!res.ok) return [];
        const localCh = await res.json();
        return Array.isArray(localCh) && localCh.length > 0 ? localCh : [];
      } catch {
        return [];
      } finally {
        clearTimeout(timeoutId);
      }
    };

    // Usa a PRIMEIRA resposta válida em vez de esperar todos os candidatos
    // terminarem (Promise.all esperava até 4s mesmo quando o local respondia
    // na hora — causava lentidão no carregamento dos canais na TV).
    const firstValid = await new Promise<Channel[]>((resolve) => {
      let pending = candidateUrls.length;
      let settled = false;
      candidateUrls.forEach((url) => {
        fetchWithTimeout(url, 4000).then((ch) => {
          if (!settled && ch.length > 0) {
            settled = true;
            resolve(ch);
          } else {
            pending--;
            if (pending === 0 && !settled) resolve([]);
          }
        });
      });
      // Caso nenhum responda a tempo, resolve vazio após o maior timeout.
      setTimeout(() => { if (!settled) { settled = true; resolve([]); } }, 4500);
    });

    if (firstValid.length > 0) {
      all.push(...firstValid);
      loadedFromBackend = true;
      try {
        localStorage.setItem('@beepapp_cached_channels', JSON.stringify(firstValid));
      } catch { }
      console.log(`[TVApp] Canais carregados com sucesso (${firstValid.length} canais)`);
    }

    // Se falhou carregar do backend, tenta restaurar do cache local imediatamente
    if (!loadedFromBackend && all.length === 0) {
      try {
        const cached = localStorage.getItem('@beepapp_cached_channels');
        if (cached) {
          const parsed = JSON.parse(cached);
          if (Array.isArray(parsed) && parsed.length > 0) {
            all.push(...parsed);
            loadedFromBackend = true;
            console.log(`[TVApp] Usando ${parsed.length} canais em cache local.`);
          }
        }
      } catch { }
    }

    // Só recorre a playlists e demos se o servidor e cache falharem de fato
    if (!loadedFromBackend && all.length === 0) {
      const playlists = FALLBACK_PLAYLISTS;
      try { localStorage.setItem('@beepapp_playlists', JSON.stringify(playlists)); } catch { }
      // Paraleliza também o fallback de playlists (antes era sequencial)
      const playlistResults = await Promise.all(
        playlists.map(p => fetchChannelsFromPlaylist(p).catch(() => [] as Channel[]))
      );
      playlistResults.forEach(ch => { if (ch && ch.length) all.push(...ch); });

      if (all.length === 0) {
        all.push(...DEFAULT_DEMO_CHANNELS);
      }
    }

    if (all.length > 0) {
      setChannels(all);
      try {
        localStorage.setItem('@beepapp_cached_channels', JSON.stringify(all));
      } catch { }
    }
    setChannelsState('ready');
  };

  useEffect(() => { loadChannels(); }, []);

  // Vincular Mobile: gera o PIN na TV e avisa o servidor (que repassa ao celular).
  const handlePairingRequest = useCallback((pin: string) => {
    if (socket) {
      socket.emit('tv_pair_request', { pin });
      // Registra esta TV no servidor associada ao PIN (suporta varias TVs no celular).
      socket.emit('register_tv', { pin });
    }
  }, [socket]);

  const isFull = view === 'player' && maximized;

  // Handle login
  const handleLogin = (user: { name: string; email: string }) => {
    try { localStorage.setItem('@beepapp_tv_user', JSON.stringify(user)); } catch { }
    setTvUser(user);
    setIsLoggedIn(true);
  };

  // Handle logoff — go to login screen
  const handleLogoff = () => {
    try { localStorage.removeItem('@beepapp_tv_user'); } catch { }
    setTvUser(null);
    setIsLoggedIn(false);
    if (socket) socket.emit('pair_lost');
  };

  if (!isLoggedIn) {
    return <TVLogin onLogin={handleLogin} />;
  }

  const currentTheme = systemConfig?.tvVisibility?.theme || 'dark';

  return (
    <div className={`relative w-screen h-screen bg-black overflow-hidden theme-${currentTheme}`}>
      {/* Player SEMPRE montado — só muda o container (não desmonta) */}
      {activeChannel && socket && (
        <div className={`absolute transition-all duration-300 ${isFull ? 'inset-0 z-20' : 'top-4 right-4 w-80 h-48 rounded-xl overflow-hidden z-30 shadow-[0_12px_40px_rgba(0,0,0,0.8)] border border-white/20'}`}>
          <PlayerErrorBoundary>
            <TVPlayerView
              socket={socket}
              activeChannel={activeChannel}
              channels={channels}
              onSelectChannel={handleSelect}
              onClose={handleClose}
              maximized={isFull}
              onMinimize={handleMinimize}
              onMaximize={handleMaximize}
              onBeepixEarned={addBeepix}
              systemConfig={systemConfig}
              toastMessage={toastMessage}
              ghostReactionsActive={ghostReactionsActive}
              isFavorite={favorites.some((f) => f.id === activeChannel.id)}
              onToggleFavorite={() => toggleFavorite(activeChannel)}
            />
          </PlayerErrorBoundary>
        </div>
      )}

      {/* Menu overlay quando minimizado / home */}
      {view === 'home' && (
        <div className="absolute inset-0 z-10">
          <TVHome
            channels={channels}
            channelsState={channelsState}
            beepix={beepix}
            favorites={favorites}
            onToggleFavorite={toggleFavorite}
            onSelectChannel={handleSelect}
            onRequestReload={loadChannels}
            onOpenProfile={() => setShowProfile(true)}
            onPairingRequest={handlePairingRequest}
            onLogoff={handleLogoff}
            socket={socket}
            lastPairSuccess={lastPairSuccess}
            hasActivePip={Boolean(activeChannel && !isFull)}
            pipChannel={activeChannel}
            onClosePip={handleClose}
            onMaximizePip={handleMaximize}
          />
        </div>
      )}

      {/* Perfil overlay */}
      {showProfile && (
        <TVProfile beepix={beepix} onClose={() => setShowProfile(false)} />
      )}

      {/* Camada Global de Anúncios na TV (Visível em qualquer tela ou canal) */}
      {activeAds.map((ad) => {
        const customCss = ad.layoutDef?.adContainerCss || {};

        // Coordenadas calculadas com fallbacks seguros
        const computedStyle: React.CSSProperties = {
          position: 'absolute',
          zIndex: 60,
          width: customCss.width || '28%',
          height: customCss.height || '38%',
          top: customCss.top || (customCss.bottom ? undefined : '26.8%'),
          left: customCss.left || (customCss.right ? undefined : '40.3%'),
          right: customCss.right,
          bottom: customCss.bottom,
          borderRadius: customCss.borderRadius || '16px',
          clipPath: customCss.clipPath && customCss.clipPath !== 'none' ? customCss.clipPath : undefined,
          backgroundImage: `url(${ad.adUrl})`,
          backgroundSize: 'cover',
          backgroundPosition: 'center',
          backgroundColor: '#18181b',
          boxShadow: '0 20px 60px rgba(0,0,0,0.9), 0 0 30px rgba(255,204,0,0.4)',
          border: '3px solid #ffcc00',
          transition: 'all 0.6s cubic-bezier(0.25,1,0.5,1)',
          pointerEvents: 'none',
          overflow: 'hidden',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        };

        return (
          <div key={ad.id || ad.campaignId || ad.layout} style={computedStyle}>
            {/* Fallback image tag */}
            <img
              src={ad.adUrl}
              alt="Anúncio"
              className="absolute inset-0 w-full h-full object-cover"
              onError={(e) => {
                (e.target as HTMLElement).style.display = 'none';
              }}
            />
            {ad.targetUrl && (
              <div className="absolute bottom-3 right-3 z-10 flex items-center gap-3 bg-black/90 p-2.5 rounded-2xl backdrop-blur-md shadow-[0_0_24px_rgba(255,204,0,0.4)] border border-[#ffcc00]/60">
                <div className="bg-white p-1 rounded-xl">
                  <img src={`https://api.qrserver.com/v1/create-qr-code/?size=80x80&data=${encodeURIComponent(ad.targetUrl)}`} alt="QR" className="w-14 h-14 object-contain" />
                </div>
                <div className="pr-2">
                  <div className="text-xs font-black text-white uppercase tracking-wider drop-shadow">Aponte a Câmera</div>
                  <div className="text-[9px] text-[#ffcc00] font-bold mt-0.5">Acesse pelo celular!</div>
                </div>
              </div>
            )}
            {!ad.targetUrl && (ad.layoutDef?.name || ad.layout) && (
              <div className="absolute top-2.5 left-2.5 z-10 bg-black/85 text-[#ffcc00] text-[11px] font-black px-3 py-1.5 rounded-lg backdrop-blur-sm border border-[#ffcc00]/40 shadow-lg">
                📢 {ad.layoutDef?.name || ad.layout}
              </div>
            )}
          </div>
        );
      })}

      {/* Camada Global de Efeitos Visuais FX na Smart TV */}
      <TVFxOverlay socket={socket} />
    </div>
  );
}
