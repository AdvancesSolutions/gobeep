import React, { useState, useEffect, useRef, useMemo, memo, useCallback } from 'react';
import { Socket } from 'socket.io-client';
import { Search, Home, Tv, Film, User, Play, ListVideo, Smartphone, CheckCircle2, Zap, X, ChevronLeft, LogOut } from 'lucide-react';
import type { Channel, PlaylistConfig } from '../../../services/iptvService';
import { formatBeepix } from '../../../services/beepixService';
import PlaylistManager from './PlaylistManager';
import { TVProductBanner } from './TVProductBanner';
import { TVFxOverlay } from './TVFxOverlay';
import logoSlogan from '../../../../public/Logo Beep - Slogan.png';
import sidebarIcon from '../../../../public/icon.png';

interface TVHomeProps {
  channels: Channel[];
  channelsState?: 'loading' | 'ready' | 'failed';
  beepix?: number;
  favorites?: { id: string; name: string; logo?: string; group?: string }[];
  onToggleFavorite?: (channel: Channel) => void;
  onSelectChannel: (channel: Channel) => void;
  onRequestReload: () => void;
  onOpenProfile?: () => void;
  onPairingRequest?: (pin: string) => void;
  onLogoff?: () => void;
  /** Socket da TV para receber D-Pad virtual do celular. */
  socket?: Socket | null;
  /** Evento de pareamento bem-sucedido. */
  lastPairSuccess?: { pin: string; ts: number } | null;
  /** Configuracoes globais do Super Admin */
  systemConfig?: any;
}

export interface Banner {
  id: string;
  name: string;
  imageUrl: string;
  linkUrl?: string;
  slot: 'hero_overlay' | 'below_hero' | 'between_categories' | 'sidebar' | 'fullscreen';
  startDate?: string;
  endDate?: string;
  active: boolean;
  createdAt?: number;
}

type Section = 'sidebar' | 'recents' | 'hero' | 'carousel' | 'categoryRow' | 'movies' | 'live_premium' | 'groups';

const BEEP_FALLBACK_LOGO = sidebarIcon;
const isWebOS = typeof window !== 'undefined' && (!!(window as any).PalmSystem || window.location.protocol === 'file:');

const getBackendUrl = () => {
  if (isWebOS) return 'http://192.168.15.38:3002';
  if (typeof window !== 'undefined' && window.location.hostname) {
    if (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') {
      return 'http://localhost:3002';
    }
    return `http://${window.location.hostname}:3002`;
  }
  return 'http://192.168.15.38:3002';
};

const LIVE_KEYWORDS = ['futebol', 'jogo', 'show', 'ao vivo', 'live', 'esporte', 'campeonato', 'liga', 'partida', 'clássico', 'final', 'copa'];
const MOVIE_KEYWORDS = ['filme', 'movie', 'cinema', 'filmes', 'movies', 'vod', 'film'];
const isLiveEvent = (ch: Channel): boolean => {
  const hay = `${ch.name} ${ch.group}`.toLowerCase();
  return LIVE_KEYWORDS.some(k => hay.includes(k));
};
const isMovieChannel = (ch: Channel): boolean => {
  const hay = `${ch.name} ${ch.group}`.toLowerCase();
  return MOVIE_KEYWORDS.some(k => hay.includes(k));
};

// Monta a URL do QR Code via API pública (evita libs extras e o '//' em template literal).
const buildSyncUrl = (pin: string): string => {
  return 'beepapp:' + '//sync?pin=' + pin;
};
const buildQrImage = (pin: string): string => {
  const data = encodeURIComponent(buildSyncUrl(pin));
  return 'https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=' + data;
};

export const TVHome: React.FC<TVHomeProps> = ({ channels, channelsState = 'ready', beepix = 0, favorites = [], onToggleFavorite, onSelectChannel, onRequestReload, onOpenProfile, onPairingRequest, onLogoff, socket, lastPairSuccess, systemConfig }) => {
  const [focusedSection, setFocusedSection] = useState<Section>('hero');
  const [sidebarIndex, setSidebarIndex] = useState(2);
  const [recentIndex, setRecentIndex] = useState(0);
  const [carouselIndex, setCarouselIndex] = useState(0);
  const [groupIndex, setGroupIndex] = useState(0);
  const [categoryRowIndex, setCategoryRowIndex] = useState(0);
  const [moviesIndex, setMoviesIndex] = useState(0);
  const [livePremiumIndex, setLivePremiumIndex] = useState(0);
  const [activeGroup, setActiveGroup] = useState('Todos');
  const [showPlaylistManager, setShowPlaylistManager] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [lastChannel, setLastChannel] = useState<Channel | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchIndex, setSearchIndex] = useState(0);
  const [recentChannels, setRecentChannels] = useState<Channel[]>([]);
  const [searchHistory, setSearchHistory] = useState<string[]>([]);
  const [showPairModal, setShowPairModal] = useState(false);
  const [pairPin, setPairPin] = useState('');
  const [pairSuccessNotice, setPairSuccessNotice] = useState(false);
  const [pairToast, setPairToast] = useState<string | null>(null);
  const [activeBanners, setActiveBanners] = useState<Banner[]>([]);
  const recentsRowRef = useRef<HTMLDivElement>(null);
  const categoryRowRef = useRef<HTMLDivElement>(null);
  const moviesRowRef = useRef<HTMLDivElement>(null);
  const livePremiumGridRef = useRef<HTMLDivElement>(null);
  const lastKeyTimeRef = useRef<number>(0);

  const fetchActiveBanners = useCallback(async () => {
    try {
      const res = await fetch(`${getBackendUrl()}/banners/active`);
      if (res.ok) {
        const data = await res.json();
        setActiveBanners(data);
      }
    } catch {}
  }, []);

  useEffect(() => {
    fetchActiveBanners();
    if (!socket) return;
    const onBannersUpdated = (data?: Banner[]) => {
      if (Array.isArray(data)) {
        setActiveBanners(data.filter(b => b.active));
      } else {
        fetchActiveBanners();
      }
    };
    socket.on('banners_updated', onBannersUpdated);
    return () => {
      socket.off('banners_updated', onBannersUpdated);
    };
  }, [socket, fetchActiveBanners]);

  const openPairing = () => {
    const pin = String(Math.floor(100000 + Math.random() * 900000));
    setPairPin(pin);
    setPairSuccessNotice(false);
    setShowPairModal(true);
    onPairingRequest?.(pin);
  };

  // Reage ao sucesso do pareamento vindo do socket
  useEffect(() => {
    if (lastPairSuccess?.ts) {
      setPairSuccessNotice(true);
      setPairToast(`Celular conectado! PIN: ${lastPairSuccess.pin || pairPin}`);
      const t = setTimeout(() => {
        setShowPairModal(false);
        setPairSuccessNotice(false);
      }, 2000);
      const toastTimer = setTimeout(() => {
        setPairToast(null);
      }, 5000);
      return () => {
        clearTimeout(t);
        clearTimeout(toastTimer);
      };
    }
  }, [lastPairSuccess]);

  const handleDashLogoff = () => {
    if (socket) {
      socket.emit('pair_lost');
    }
    if (onLogoff) { onLogoff(); } else { window.location.href = 'http://localhost:5175'; }
  };

  useEffect(() => {
    try {
      const raw = localStorage.getItem('@beepapp_last_channel');
      if (raw) setLastChannel(JSON.parse(raw).channel ?? null);
      
      const rawRecents = localStorage.getItem('@beepapp_recent_channels');
      if (rawRecents) setRecentChannels(JSON.parse(rawRecents));

      const rawHist = localStorage.getItem('@beepapp_search_history');
      if (rawHist) setSearchHistory(JSON.parse(rawHist));
    } catch {}
  }, []);

  const carouselRef = useRef<HTMLDivElement>(null);
  const groupsRef = useRef<HTMLDivElement>(null);
  const mainContentRef = useRef<HTMLDivElement>(null);

  const groups = useMemo(() => {
    const set = new Set<string>();
    channels.forEach(c => { if (c.group) set.add(c.group); });
    const base = Array.from(set).sort();
    return favorites.length > 0 ? ['Todos', 'Favoritos', ...base] : ['Todos', ...base];
  }, [channels, favorites]);

  // IDs de favoritos para lookup O(1).
  const favSet = useMemo(() => new Set((favorites || []).map(f => f.id)), [favorites]);

  // Filtro memoizado (performance).
  const filteredChannels = useMemo(() => {
    if (activeGroup === 'Todos') return channels;
    if (activeGroup === 'Favoritos') return channels.filter(c => favSet.has(c.id));
    return channels.filter(c => c.group === activeGroup);
  }, [channels, activeGroup, favSet]);

  const livePremiumChannels = useMemo(() => {
    return channels.filter(c => isLiveEvent(c) || c.group.toLowerCase().includes('vivo')).slice(0, 80);
  }, [channels]);

  const movieChannels = useMemo(() => {
    return channels.filter(isMovieChannel).slice(0, 30);
  }, [channels]);

  // Window the carousel: only render channels within a visible window to save memory/DOM nodes.
  const visibleChannels = useMemo(() => {
    const start = Math.max(0, carouselIndex - 10);
    const end = Math.min(filteredChannels.length, carouselIndex + 10);
    return filteredChannels.slice(start, end).map((ch, i) => ({ ch, index: start + i }));
  }, [filteredChannels, carouselIndex]);

  const featuredChannel = filteredChannels.length > 0 ? filteredChannels[carouselIndex] : null;

  // D-Pad virtual do celular: despacha evento nativo para que a TV reaja da mesma forma que um controle físico.
  useEffect(() => {
    if (!socket) return;
    const onRemoteKey = (data: { key?: string; keyCode?: number }) => {
      const key = data?.key;
      if (!key) return;
      const event = new KeyboardEvent('keydown', { key, keyCode: data?.keyCode || 0, bubbles: true, cancelable: true });
      window.dispatchEvent(event);
    };
    socket.on('tv_keypress', onRemoteKey);
    return () => { socket.off('tv_keypress', onRemoteKey); };
  }, [socket]);

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    return channels.filter(c => c.name.toLowerCase().includes(q));
  }, [channels, searchQuery]);

  // Debounce para digitação na TV (evita re-render de centenas de canais a cada letra)
  useEffect(() => {
    const t = setTimeout(() => {
      setSearchQuery(searchInput);
      setSearchIndex(0);
    }, 400);
    return () => clearTimeout(t);
  }, [searchInput]);

  useEffect(() => {
    if (groupIndex > groups.length - 1) setGroupIndex(0);
  }, [groups, groupIndex]);

  useEffect(() => {
    if (searchIndex > searchResults.length - 1) setSearchIndex(0);
  }, [searchResults, searchIndex]);

  useEffect(() => {
    setCarouselIndex(0);
  }, [activeGroup]);

  useEffect(() => {
    const t = setTimeout(() => setMounted(true), 30);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    if (showPlaylistManager) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      const now = Date.now();
      if (now - lastKeyTimeRef.current < 85) {
        e.preventDefault();
        return;
      }
      lastKeyTimeRef.current = now;
      e.preventDefault();
      const k = e.key;
      const c = e.keyCode;
      const isUp = k === 'ArrowUp' || k === 'Up' || c === 38;
      const isDown = k === 'ArrowDown' || k === 'Down' || c === 40;
      const isLeft = k === 'ArrowLeft' || k === 'Left' || c === 37;
      const isRight = k === 'ArrowRight' || k === 'Right' || c === 39;
      const isEnter = k === 'Enter' || k === 'Ok' || k === 'OK' || c === 13;
      const isEsc = k === 'Escape' || k === 'Backspace' || k === 'GoBack' || c === 461 || c === 8;

      if (showPairModal) {
        if (isEsc || isEnter) {
          setShowPairModal(false);
          setPairSuccessNotice(false);
        }
        return;
      }

      if (searchOpen) {
        if (isEsc) { setSearchOpen(false); setSearchInput(''); setSearchQuery(''); setSearchIndex(0); }
        else if (isUp && searchIndex > 0) setSearchIndex(prev => prev - 1);
        else if (isDown && searchIndex < searchResults.length - 1) setSearchIndex(prev => prev + 1);
        else if (isLeft && searchIndex > 0) setSearchIndex(prev => prev - 1);
        else if (isRight && searchIndex < searchResults.length - 1) setSearchIndex(prev => prev + 1);
        else if (isEnter && searchResults.length > 0) {
          const q = searchQuery.trim();
          if (q) {
            const newHistory = [q, ...searchHistory.filter(h => h !== q)].slice(0, 5);
            setSearchHistory(newHistory);
            try { localStorage.setItem('@beepapp_search_history', JSON.stringify(newHistory)); } catch {}
          }
          onSelectChannel(searchResults[searchIndex]);
          setSearchOpen(false); setSearchInput(''); setSearchQuery(''); setSearchIndex(0);
        }
        return;
      }

      if (focusedSection === 'sidebar') {
        if (isUp && sidebarIndex > 0) setSidebarIndex(prev => prev - 1);
        else if (isDown && sidebarIndex < 7) setSidebarIndex(prev => prev + 1);
        else if (isRight) {
          if (recentChannels.length > 0) {
            setFocusedSection('recents');
            setRecentIndex(0);
          } else {
            setFocusedSection('hero');
          }
        }
        else if (isEnter) {
          if (sidebarIndex === 0) openPairing();
          else if (sidebarIndex === 1) setSearchOpen(true);
          else if (sidebarIndex === 2) { setActiveGroup('Todos'); setFocusedSection('hero'); }
          else if (sidebarIndex === 3) {
            setFocusedSection('live_premium');
            setLivePremiumIndex(0);
          }
          else if (sidebarIndex === 4) {
            const series = groups.find(g => g.toLowerCase().includes('série') || g.toLowerCase().includes('series')) || groups[0];
            setActiveGroup(series); setFocusedSection('carousel');
          }
          else if (sidebarIndex === 5) setShowPlaylistManager(true);
          else if (sidebarIndex === 6) handleDashLogoff();
          else if (sidebarIndex === 7) setFocusedSection('hero');
        }
      } else if (focusedSection === 'recents') {
        const maxRecent = Math.min(5, recentChannels.length) - 1;
        if (isLeft) {
          if (recentIndex > 0) setRecentIndex(prev => prev - 1);
          else setFocusedSection('sidebar');
        } else if (isRight && recentIndex < maxRecent) {
          setRecentIndex(prev => prev + 1);
        } else if (isDown) {
          setFocusedSection('hero');
        } else if (isEnter && recentChannels[recentIndex]) {
          onSelectChannel(recentChannels[recentIndex]);
        }
      } else if (focusedSection === 'hero') {
        if (isLeft) {
          setFocusedSection('sidebar');
        } else if (isUp) {
          if (recentChannels.length > 0) {
            setFocusedSection('recents');
            setRecentIndex(0);
          }
        } else if (isDown) {
          setFocusedSection('carousel');
          setCarouselIndex(0);
        } else if (isEnter && featuredChannel) {
          onSelectChannel(featuredChannel);
        }
      } else if (focusedSection === 'carousel') {
        if (isLeft) {
          if (carouselIndex > 0) setCarouselIndex(prev => prev - 1);
          else setFocusedSection('sidebar');
        } else if (isRight && carouselIndex < filteredChannels.length - 1) {
          setCarouselIndex(prev => prev + 1);
        } else if (isUp) {
          setFocusedSection('hero');
        } else if (isDown) {
          if (groups.length > 0) {
            setFocusedSection('categoryRow');
            setCategoryRowIndex(0);
          } else if (movieChannels.length > 0) {
            setFocusedSection('movies');
            setMoviesIndex(0);
          }
        } else if (isEnter && filteredChannels[carouselIndex]) {
          onSelectChannel(filteredChannels[carouselIndex]);
        }
      } else if (focusedSection === 'categoryRow') {
        if (isLeft) {
          if (categoryRowIndex > 0) setCategoryRowIndex(prev => prev - 1);
          else setFocusedSection('sidebar');
        } else if (isRight && categoryRowIndex < groups.length - 1) {
          setCategoryRowIndex(prev => prev + 1);
        } else if (isUp) {
          setFocusedSection('carousel');
        } else if (isDown) {
          if (movieChannels.length > 0) {
            setFocusedSection('movies');
            setMoviesIndex(0);
          }
        } else if (isEnter && groups.length > 0) {
          setActiveGroup(groups[categoryRowIndex]);
          setCarouselIndex(0);
          setFocusedSection('carousel');
        }
      } else if (focusedSection === 'movies') {
        if (isLeft) {
          if (moviesIndex > 0) setMoviesIndex(prev => prev - 1);
          else setFocusedSection('sidebar');
        } else if (isRight && moviesIndex < movieChannels.length - 1) {
          setMoviesIndex(prev => prev + 1);
        } else if (isUp) {
          if (groups.length > 0) {
            setFocusedSection('categoryRow');
          } else {
            setFocusedSection('carousel');
          }
        } else if (isEnter && movieChannels[moviesIndex]) {
          onSelectChannel(movieChannels[moviesIndex]);
        }
      } else if (focusedSection === 'live_premium') {
        const COLUMNS = 4; // grid-cols-4
        if (isLeft) {
          if (livePremiumIndex % COLUMNS === 0) setFocusedSection('sidebar');
          else setLivePremiumIndex(Math.max(0, livePremiumIndex - 1));
        } else if (isRight && livePremiumIndex < livePremiumChannels.length - 1) {
          setLivePremiumIndex(livePremiumIndex + 1);
        } else if (isUp) {
          if (livePremiumIndex >= COLUMNS) setLivePremiumIndex(livePremiumIndex - COLUMNS);
          else setFocusedSection('sidebar'); // go up out of grid if needed, or stay
        } else if (isDown && livePremiumIndex + COLUMNS < livePremiumChannels.length) {
          setLivePremiumIndex(livePremiumIndex + COLUMNS);
        } else if (isDown && livePremiumIndex + COLUMNS >= livePremiumChannels.length && livePremiumIndex < livePremiumChannels.length - 1) {
          setLivePremiumIndex(livePremiumChannels.length - 1);
        } else if (isEnter && livePremiumChannels[livePremiumIndex]) {
          onSelectChannel(livePremiumChannels[livePremiumIndex]);
        } else if (isEsc) {
          setFocusedSection('carousel');
        }
      } else if (c === 461) {
        setShowPlaylistManager(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [focusedSection, sidebarIndex, recentIndex, carouselIndex, categoryRowIndex, moviesIndex, groupIndex, groups, filteredChannels, showPlaylistManager, searchOpen, searchResults, searchIndex, onSelectChannel, livePremiumIndex, livePremiumChannels, recentChannels, movieChannels, featuredChannel]);

  useEffect(() => {
    if (focusedSection === 'recents' && recentsRowRef.current) {
      recentsRowRef.current.scrollTo({ left: recentIndex * 310, behavior: 'smooth' });
    }
  }, [recentIndex, focusedSection]);

  useEffect(() => {
    if (focusedSection === 'carousel' && carouselRef.current) {
      const container = carouselRef.current;
      const itemWidth = 288 + 24;
      container.scrollTo({ left: carouselIndex * itemWidth, behavior: 'smooth' });
    }
  }, [carouselIndex, focusedSection]);

  useEffect(() => {
    if (focusedSection === 'categoryRow' && categoryRowRef.current) {
      const container = categoryRowRef.current;
      const itemWidth = 160;
      container.scrollTo({ left: categoryRowIndex * itemWidth, behavior: 'smooth' });
    }
  }, [categoryRowIndex, focusedSection]);

  useEffect(() => {
    if (focusedSection === 'movies' && moviesRowRef.current) {
      moviesRowRef.current.scrollTo({ left: moviesIndex * 180, behavior: 'smooth' });
    }
  }, [moviesIndex, focusedSection]);

  useEffect(() => {
    if (focusedSection === 'live_premium' && livePremiumGridRef.current) {
      const row = Math.floor(livePremiumIndex / 4);
      livePremiumGridRef.current.scrollTo({ top: row * 220, behavior: 'smooth' });
    }
  }, [livePremiumIndex, focusedSection]);

  useEffect(() => {
    if (mainContentRef.current) {
      if (focusedSection === 'recents' || focusedSection === 'hero') {
        mainContentRef.current.scrollTo({ top: 0, behavior: 'smooth' });
      } else if (focusedSection === 'carousel') {
        mainContentRef.current.scrollTo({ top: 240, behavior: 'smooth' });
      } else if (focusedSection === 'categoryRow') {
        mainContentRef.current.scrollTo({ top: 560, behavior: 'smooth' });
      } else if (focusedSection === 'movies') {
        mainContentRef.current.scrollTo({ top: 860, behavior: 'smooth' });
      }
    }
  }, [focusedSection]);

  const renderedCategories = useMemo(() => (
    <div ref={groupsRef} className="flex gap-2 overflow-x-hidden py-1 flex-wrap">
      {groups.map((g, i) => {
        const isFocused = focusedSection === 'groups' && groupIndex === i;
        const isSelected = activeGroup === g;
        return (
          <button
            key={g}
            onClick={() => { setActiveGroup(g); setGroupIndex(i); }}
            className={`flex-shrink-0 px-4 py-1.5 rounded-lg text-sm font-bold whitespace-nowrap transition-all duration-200
              ${isSelected ? 'bg-[#ffcc00] text-black shadow-[0_2px_12px_rgba(255,204,0,0.45)]' : 'bg-white/[0.07] text-white/60 hover:bg-white/14 hover:text-white'}
              ${isFocused ? 'ring-2 ring-white/60 scale-105 z-10' : ''}`}
          >
            {g}
          </button>
        );
      })}
    </div>
  ), [groups, focusedSection, groupIndex, activeGroup]);

  const isFailed = channelsState === 'failed';
  const isLoading = channelsState === 'loading';
  const qrImage = buildQrImage(pairPin);

  const themeName = systemConfig?.tvVisibility?.theme || 'dark';
  const themeGlowClass = useMemo(() => {
    switch (themeName) {
      case 'cyberpunk': return 'bg-gradient-to-br from-yellow-950/80 via-pink-950/50 to-cyan-950/80';
      case 'gold': return 'bg-gradient-to-br from-amber-950/80 via-yellow-900/60 to-zinc-950';
      case 'emerald': return 'bg-gradient-to-br from-emerald-950/80 via-teal-950/60 to-zinc-950';
      case 'neon': return 'bg-gradient-to-br from-cyan-950/80 via-blue-950/60 to-zinc-950';
      default: return 'bg-[#0a0a0c]';
    }
  }, [themeName]);

  return (
    <div className={`relative w-screen h-screen overflow-hidden ${themeGlowClass} text-white font-sans select-none transition-all duration-700 ${mounted ? 'opacity-100' : 'opacity-0'}`}>

      <div className="tv-ambient" aria-hidden>
        <div className="tv-ambient__blob tv-ambient__blob--1" />
        <div className="tv-ambient__blob tv-ambient__blob--2" />
        <div className="tv-ambient__blob tv-ambient__blob--3" />
        <div className="tv-ambient__grain" />
      </div>

      {showPlaylistManager && (
        <PlaylistManager
          onClose={() => setShowPlaylistManager(false)}
          onListUpdated={() => { setShowPlaylistManager(false); onRequestReload(); }}
        />
      )}

      {/* Sombra preta protetora sob a área da sidebar para legibilidade perfeita */}
      <div className="absolute top-0 left-0 bottom-0 w-80 bg-gradient-to-r from-black/95 via-black/60 to-transparent z-40 pointer-events-none" />

      {/* Sidebar com fundo 100% transparente quando recolhido */}
      <div className={`absolute top-0 left-0 h-full w-24 bg-transparent border-none !border-0 flex flex-col items-center py-8 z-50 transition-all duration-300 ${focusedSection === 'sidebar' ? 'w-64 items-start px-4 !bg-black/85 backdrop-blur-md shadow-2xl' : ''}`}>
        <button
          aria-label={focusedSection === 'sidebar' ? 'Recolher menu' : 'Abrir menu'}
          onClick={() => setFocusedSection(focusedSection === 'sidebar' ? 'carousel' : 'sidebar')}
          className={`mb-12 flex justify-center w-full cursor-pointer ${focusedSection === 'sidebar' ? 'justify-start pl-4' : ''}`}
        >
          {focusedSection === 'sidebar' ? (
            <img src={logoSlogan} alt="Beep" className="h-12 object-contain" />
          ) : (
            <img src={sidebarIcon} alt="Beep" className="w-12 h-12 object-contain drop-shadow-md" />
          )}
        </button>

        <nav className="flex-1 w-full flex flex-col gap-4">
          <SidebarButton icon={<Smartphone size={28} />} label="Vincular Mobile" isActive={focusedSection === 'sidebar' && sidebarIndex === 0} isExpanded={focusedSection === 'sidebar'} onClick={openPairing} onMouseEnter={() => { setSidebarIndex(0); setFocusedSection('sidebar'); }} />
          <SidebarButton icon={<Search size={28} />} label="Busca" isActive={focusedSection === 'sidebar' && sidebarIndex === 1} isExpanded={focusedSection === 'sidebar'} onClick={() => setSearchOpen(true)} onMouseEnter={() => { setSidebarIndex(1); setFocusedSection('sidebar'); }} />
          <SidebarButton icon={<Home size={28} />} label="Início" isActive={focusedSection === 'sidebar' && sidebarIndex === 2} isExpanded={focusedSection === 'sidebar'} onClick={() => { setActiveGroup('Todos'); setFocusedSection('groups'); }} onMouseEnter={() => { setSidebarIndex(2); setFocusedSection('sidebar'); }} />
          <SidebarButton icon={<Tv size={28} />} label="Ao Vivo" isActive={focusedSection === 'sidebar' && sidebarIndex === 3} isExpanded={focusedSection === 'sidebar'} onClick={() => { const vivo = groups.find(g => g.toLowerCase().includes('vivo')) || groups[0]; setActiveGroup(vivo); setFocusedSection('groups'); }} onMouseEnter={() => { setSidebarIndex(3); setFocusedSection('sidebar'); }} />
          <SidebarButton icon={<Film size={28} />} label="Séries" isActive={focusedSection === 'sidebar' && sidebarIndex === 4} isExpanded={focusedSection === 'sidebar'} onClick={() => { const series = groups.find(g => g.toLowerCase().includes('série') || g.toLowerCase().includes('series')) || groups[0]; setActiveGroup(series); setFocusedSection('groups'); }} onMouseEnter={() => { setSidebarIndex(4); setFocusedSection('sidebar'); }} />
          <SidebarButton icon={<ListVideo size={28} />} label="Gerenciar Listas" isActive={focusedSection === 'sidebar' && sidebarIndex === 5} isExpanded={focusedSection === 'sidebar'} onClick={() => setShowPlaylistManager(true)} onMouseEnter={() => { setSidebarIndex(5); setFocusedSection('sidebar'); }} />
          <SidebarButton icon={<LogOut size={28} className="text-red-500" />} label="Logoff Dash" isActive={focusedSection === 'sidebar' && sidebarIndex === 6} isExpanded={focusedSection === 'sidebar'} onClick={handleDashLogoff} onMouseEnter={() => { setSidebarIndex(6); setFocusedSection('sidebar'); }} />
          <SidebarButton icon={<ChevronLeft size={28} />} label="Recolher Menu" isActive={focusedSection === 'sidebar' && sidebarIndex === 7} isExpanded={focusedSection === 'sidebar'} onClick={() => { setFocusedSection('carousel'); }} />
        </nav>

        {/* Botão Meu Perfil com espaçamento adequado */}
        <div className="w-full mt-6 mb-3">
          <button
            aria-label="Meu Perfil"
            onClick={onOpenProfile}
            className={`w-full bg-gradient-to-r from-[#ffcc00] to-[#ff9d00] hover:from-[#ffd700] hover:to-[#ffb300] rounded-2xl p-4 flex items-center gap-4 shadow-[0_8px_24px_rgba(255,204,0,0.35)] shimmer transition-all border-none !border-0 ${focusedSection === 'sidebar' ? 'justify-start' : 'justify-center'}`}
          >
            <User size={24} className="text-black" />
            {focusedSection === 'sidebar' && (
              <span className="text-black font-black text-lg">Meu Perfil</span>
            )}
          </button>
        </div>

        {/* Saldo Beepix isolado com fundo transparente e sem bordas */}
        <div className="w-full mt-auto pt-2">
          <div className={`w-full bg-transparent rounded-2xl p-4 flex items-center justify-center gap-4 border-none !border-0 ${focusedSection === 'sidebar' ? 'justify-start bg-white/[0.04]' : ''}`}>
            <div className="w-10 h-10 rounded-full bg-gradient-to-br from-[#ffcc00] to-[#ff9d00] flex items-center justify-center shrink-0 shadow-[0_0_18px_rgba(255,204,0,0.5)]">
              <Zap size={20} className="text-black" />
            </div>
            {focusedSection === 'sidebar' && (
              <div className="flex-col flex">
                <span className="text-xs text-white/50 font-bold uppercase tracking-wider">Saldo Beepix</span>
                <span className="text-lg font-black text-gradient-gold leading-none mt-0.5">{formatBeepix(beepix)}</span>
              </div>
            )}
          </div>
        </div>
      </div>

      <div ref={mainContentRef} className="flex-1 relative flex flex-col ml-24 w-[calc(100vw-6rem)] overflow-y-auto h-screen scroll-smooth custom-scrollbar">

        {focusedSection === 'live_premium' ? (
          <div className="w-full h-full flex flex-col pt-12 px-16 relative">
            <div className="absolute inset-0 bg-gradient-to-br from-indigo-900/40 via-fuchsia-900/20 to-[#0a0a0c] z-0" />
            <div className="relative z-10 mb-8 flex items-end gap-6 animate-slide-up">
              <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-[#ffcc00] to-[#ff9d00] flex items-center justify-center shadow-[0_0_28px_rgba(255,204,0,0.5)]">
                <Tv size={34} className="text-black" />
              </div>
              <div>
                <h1 className="text-5xl font-black tracking-tighter text-gradient-gold drop-shadow-xl">Ao Vivo Supremo</h1>
                <p className="text-white/60 text-xl mt-1">Os melhores canais ao vivo, em tempo real.</p>
              </div>
            </div>

            <div ref={livePremiumGridRef} className="relative z-10 flex-1 overflow-y-auto pb-12 custom-scrollbar">
              <div className="grid grid-cols-4 gap-6">
                {livePremiumChannels.map((ch, i) => {
                  const isFocused = livePremiumIndex === i;
                  return (
                    <button
                      key={ch.id}
                      onClick={() => onSelectChannel(ch)}
                      onMouseEnter={() => setLivePremiumIndex(i)}
                      className={`relative flex flex-col items-center justify-center p-6 rounded-3xl transition-all duration-300 border-2 overflow-hidden group
                        ${isFocused ? 'border-[#ffcc00] ring-4 ring-[#ffcc00] shadow-[0_0_30px_rgba(255,204,0,0.6)] scale-110 bg-white/10 z-10' : 'border-white/10 bg-white/[0.04] hover:bg-white/10'}`}
                    >
                      <div className={`absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-transparent opacity-0 transition-opacity duration-300 ${isFocused ? 'opacity-100' : 'group-hover:opacity-100'}`} />
                      <img
                        src={ch.logo || BEEP_FALLBACK_LOGO}
                        alt={ch.name}
                        onError={(e) => { if (e.currentTarget.src !== BEEP_FALLBACK_LOGO) e.currentTarget.src = BEEP_FALLBACK_LOGO; }}
                        className="w-32 h-24 object-contain drop-shadow-2xl z-10 mb-4 transition-transform duration-300 group-hover:scale-105"
                      />
                      <span className="relative z-10 font-bold text-xl text-center text-white line-clamp-1">{ch.name}</span>
                      <span className="relative z-10 text-white/50 text-sm mt-1">{ch.group}</span>
                      {isFocused && (
                        <div className="absolute top-3 right-3 flex gap-1 items-center">
                          <span className="w-2 h-2 rounded-full bg-red-500 animate-ping" />
                          <span className="text-[10px] text-red-400 font-bold uppercase tracking-widest">Live</span>
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        ) : (
          <>
            {/* Logo duplicada removida. As categorias foram isoladas em um bloco memoizado para performance. */}

        {!isLoading && !isFailed && recentChannels.length > 0 && (
          <div className="px-16 pt-8 pb-4 relative z-40">
            <h2 className="text-xl font-bold text-white/80 mb-4 flex items-center gap-2">
              <Play fill="#ffcc00" size={18} className="text-[#ffcc00]" /> Canais Recentes
            </h2>
            <div ref={recentsRowRef} className="flex gap-4 overflow-x-hidden py-2">
              {recentChannels.slice(0, 5).map((ch, i) => {
                const isRecentFocused = focusedSection === 'recents' && recentIndex === i;
                return (
                  <button
                    key={`recent-${ch.id}`}
                    onClick={() => onSelectChannel(ch)}
                    className={`group flex items-center gap-4 card-premium rounded-2xl p-3 w-72 transition-all duration-200 outline-none
                      ${isRecentFocused 
                        ? 'border-2 border-[#ffcc00] ring-4 ring-[#ffcc00] shadow-[0_0_30px_rgba(255,204,0,0.6)] scale-105 bg-white/20 z-10' 
                        : 'border border-white/10 bg-white/[0.04] hover:bg-white/10 hover:border-[#ffcc00]/50'}`}
                  >
                    <img
                      src={ch.logo || BEEP_FALLBACK_LOGO}
                      alt={ch.name}
                      onError={(e) => { if (e.currentTarget.src !== BEEP_FALLBACK_LOGO) e.currentTarget.src = BEEP_FALLBACK_LOGO; }}
                      className="w-16 h-12 object-contain bg-black/50 rounded-lg p-1"
                    />
                    <div className="flex-col flex text-left w-full overflow-hidden">
                      <span className="text-white font-bold text-sm leading-tight line-clamp-1">{ch.name}</span>
                      <span className="text-[#ffcc00] text-[10px] uppercase font-bold mt-1">Retomar</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Hero background — preenche 100% da tela (100vh) com fusão suave para o conteúdo */}
        <div className="absolute left-0 right-0 top-0 z-0 overflow-hidden h-screen min-h-screen">
           {featuredChannel ? (
             <img
               src={featuredChannel.logo || BEEP_FALLBACK_LOGO}
               className="w-full h-full object-cover opacity-25 object-top kenburns"
               style={{opacity: 0.25}}
               onError={(e) => {
                 if (e.currentTarget.src !== BEEP_FALLBACK_LOGO) e.currentTarget.src = BEEP_FALLBACK_LOGO;
               }}
             />
           ) : (
             <div className="w-full h-full bg-zinc-900/30" />
           )}
           {/* Gradiente vertical: topo sólido (#0a0a0c), meio suave e fundo desvanecendo para transparente */}
           <div className="absolute inset-0 bg-gradient-to-b from-[#0a0a0c] via-[#0a0a0c]/60 to-transparent z-10 pointer-events-none" />
           {/* Gradiente horizontal da esquerda para proteger a leitura */}
           <div className="absolute inset-0 bg-gradient-to-r from-[#0a0a0c] via-[#0a0a0c]/85 to-transparent z-10 pointer-events-none" />
           {/* Gradiente de fusão inferior suave para conectar perfeitamente com a lista de canais */}
           <div className="absolute inset-x-0 bottom-0 h-96 bg-gradient-to-t from-[#0a0a0c] via-[#0a0a0c]/80 to-transparent z-10 pointer-events-none" />
           <div className="absolute inset-0 z-0 bg-[radial-gradient(ellipse_at_30%_10%,rgba(255,204,0,0.12),transparent_60%)] pointer-events-none" />
        </div>

        {/* Hero content — ancorado ao topo com espaçamento compacto */}
        <div className="relative z-20 px-16 pt-10 pb-0">
           {/* Banner Overlay se houver banner configurado para o hero */}
           <BannerSlot slot="hero_overlay" banners={activeBanners} />

           {featuredChannel ? (
             <div className="w-[52%]">
                <span className="text-gradient-gold font-black tracking-[0.3em] uppercase text-sm mb-2 block drop-shadow-lg">{isLiveEvent(featuredChannel) ? '● Ao Vivo • ' + activeGroup : 'Em Destaque • ' + activeGroup}</span>
                <h1 className="text-5xl font-black mb-3 leading-[1.05] drop-shadow-2xl text-gradient-subtle line-clamp-2">{featuredChannel.name}</h1>
                <p className="text-base text-white/65 mb-5 line-clamp-2 leading-relaxed">
                  Assista agora à programação ao vivo via IPTV. Interaja pelo celular e ganhe recompensas.
                </p>
                <div className="flex gap-4">
                  <button 
                    onClick={() => featuredChannel && onSelectChannel(featuredChannel)}
                    className={`group relative bg-gradient-to-r from-[#ffcc00] to-[#ff9d00] text-black px-8 py-3.5 rounded-2xl font-black text-xl flex items-center gap-3 transition-all duration-300 shimmer outline-none ${focusedSection === 'hero' ? 'ring-4 ring-white border-2 border-white shadow-[0_0_35px_rgba(255,204,0,0.8)] scale-110' : 'hover:scale-[1.03] shadow-[0_8px_24px_rgba(255,204,0,0.4)]'}`}
                  >
                    <Play fill="black" size={24} />
                    Assistir Agora
                  </button>
                </div>
             </div>
           ) : (
             <div className="w-1/2">
                <h1 className="text-4xl font-black mb-4">Bem-vindo à BeepApp TV</h1>
                {isFailed ? (
                  <React.Fragment>
                    <p className="text-lg text-white/70 mb-4">Não foi possível carregar os canais. Verifique sua conexão ou adicione sua própria lista.</p>
                  <button
                    aria-label="Adicionar lista"
                    onClick={() => setShowPlaylistManager(true)}
                    className={`bg-gradient-to-r from-[#ffcc00] to-[#ff9d00] hover:from-[#ffd700] hover:to-[#ffb300] text-black px-8 py-4 rounded-2xl font-black text-xl flex items-center gap-3 mt-2 transition-all shadow-[0_10px_30px_rgba(255,204,0,0.4)] ${focusedSection === 'sidebar' ? 'premium-focus-soft' : ''}`}
                  >
                      <ListVideo size={24} /> Adicionar Lista M3U / Xtream
                    </button>
                  </React.Fragment>
                ) : activeGroup !== 'Todos' ? (
                  <p className="text-lg text-white/70 mb-6">Nenhum canal nesta categoria ({activeGroup}).</p>
                ) : (
                  <p className="text-lg text-white/70 mb-6">Acesse o menu lateral para adicionar sua lista M3U ou conta Xtream Codes.</p>
                )}
             </div>
           )}
        </div>

        {/* Slot de Banner Promocional: Abaixo do Hero com espaçamento vertical generoso */}
        <BannerSlot slot="below_hero" banners={activeBanners} className="mt-24 mb-10" />

        {/* Seção TV Aberta e IPTV — rebaixada com amplo respiro visual */}
        <div className="relative z-20 pb-32 mt-12">
          <div className="mb-10">
            <h2 className="text-3xl font-bold mb-6 text-white px-16 flex items-center gap-3">
              <span className="w-1.5 h-8 rounded-full bg-gradient-to-b from-[#ffcc00] to-[#ff9d00] inline-block shadow-[0_0_14px_rgba(255,204,0,0.6)]" />
              {isLoading ? 'Carregando canais...' : isFailed ? 'Nenhum canal disponível' : activeGroup === 'Todos' ? 'TV Aberta e IPTV' : activeGroup}
            </h2>
            <div ref={carouselRef} className="flex gap-6 overflow-x-hidden px-20 pb-6 pt-2">
              {isLoading ? (
                Array.from({ length: 8 }).map((_, i) => <ChannelCardSkeleton key={i} />)
              ) : (
                visibleChannels.map(({ ch: channel, index }) => (
                  <ChannelCard
                    key={channel.id}
                    channel={channel}
                    isFocused={focusedSection === 'carousel' && carouselIndex === index}
                    live={isLiveEvent(channel)}
                    isFavorite={favSet.has(channel.id)}
                    onToggleFavorite={onToggleFavorite}
                    onSelect={onSelectChannel}
                  />
                ))
              )}
            </div>
          </div>

          {/* Slot de Banner Promocional: Entre Seções / Categorias */}
          <BannerSlot slot="between_categories" banners={activeBanners} />

          {!isLoading && !isFailed && groups.length > 0 && (
            <div className="mb-6">
              <h2 className="text-xl font-bold mb-4 text-white/80 px-16 flex items-center gap-2">
                <span className="w-1 h-5 rounded-full bg-gradient-to-b from-[#ffcc00] to-[#ff9d00] inline-block" />
                Navegar por Categoria
              </h2>
              <div ref={categoryRowRef} className="flex gap-3 overflow-x-hidden px-16 pb-4 pt-1 flex-wrap">
                {groups.map((group, index) => {
                  const isFocused = focusedSection === 'categoryRow' && categoryRowIndex === index;
                  const isSelected = activeGroup === group;
                  return (
                    <button
                      key={group}
                      onClick={() => {
                        setActiveGroup(group);
                        setCarouselIndex(0);
                        setFocusedSection('carousel');
                      }}
                      className={`flex-shrink-0 px-5 py-2 rounded-xl text-sm font-bold whitespace-nowrap transition-all duration-200 outline-none
                        ${isSelected ? 'bg-gradient-to-r from-[#ffcc00] to-[#ff9d00] text-black shadow-[0_3px_14px_rgba(255,204,0,0.45)]' : 'bg-white/[0.07] text-white/65 hover:bg-white/14 hover:text-white border border-white/10'}
                        ${isFocused ? 'ring-2 ring-[#ffcc00]/70 scale-105 z-10' : ''}`}
                    >
                      {group}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Seção Filmes — estilo Netflix/Amazon, só aparece se houver conteúdo VOD na lista */}
          {!isLoading && !isFailed && movieChannels.length > 0 && (
            <div className="mb-8">
              <h2 className="text-xl font-bold mb-4 text-white/80 px-16 flex items-center gap-2">
                <span className="w-1 h-5 rounded-full bg-gradient-to-b from-purple-500 to-pink-500 inline-block" />
                Filmes & VOD
              </h2>
              <div ref={moviesRowRef} className="flex gap-4 overflow-x-hidden px-16 pb-4">
                {movieChannels.map((ch, i) => {
                  const isMovieFocused = focusedSection === 'movies' && moviesIndex === i;
                  return (
                    <button
                      key={`movie-${ch.id}`}
                      onClick={() => onSelectChannel(ch)}
                      className={`group flex-shrink-0 w-40 rounded-xl overflow-hidden transition-all duration-200 shadow-lg text-left outline-none
                        ${isMovieFocused 
                          ? 'border-2 border-purple-400 ring-4 ring-purple-400 shadow-[0_0_25px_rgba(168,85,247,0.7)] scale-105 bg-white/20 z-10' 
                          : 'bg-white/[0.05] border border-white/10 hover:border-purple-400/50 hover:scale-105'}`}
                    >
                      <div className="w-full h-24 bg-black/40 flex items-center justify-center overflow-hidden">
                        <img
                          src={ch.logo || BEEP_FALLBACK_LOGO}
                          alt={ch.name}
                          onError={(e) => { if (e.currentTarget.src !== BEEP_FALLBACK_LOGO) e.currentTarget.src = BEEP_FALLBACK_LOGO; }}
                          className="w-full h-full object-cover object-top group-hover:scale-105 transition-transform duration-300"
                        />
                      </div>
                      <div className="p-2">
                        <span className="text-white text-xs font-bold line-clamp-2 leading-tight">{ch.name}</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
          </div>
          </>
        )}
      </div>

      {searchOpen && (
        <div className="absolute inset-0 z-[60] glass-strong flex flex-col items-center justify-center p-16">
          <div className="relative bg-[#15151a]/90 border border-white/20 rounded-[2rem] p-10 flex flex-col max-w-4xl w-full h-[80vh] shadow-[0_30px_80px_rgba(0,0,0,0.8)] backdrop-blur-2xl">
            <div className="flex items-center justify-between mb-8">
              <h2 className="text-3xl font-black text-white flex items-center gap-3">
                <Search size={32} className="text-[#ffcc00]" /> Busca
              </h2>
              <button onClick={() => setSearchOpen(false)} className="p-2 bg-white/10 rounded-xl"><X size={24} className="text-white" /></button>
            </div>
            
            <input
              type="text"
              autoFocus
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Digite o nome do canal..."
              className="w-full bg-black/50 border-2 border-white/20 rounded-2xl px-6 py-5 text-2xl text-white outline-none focus:border-[#ffcc00] focus:shadow-[0_0_20px_rgba(255,204,0,0.3)] transition-all mb-8"
            />
            
            {!searchInput && searchHistory.length > 0 && (
              <div className="mt-2 w-full text-left">
                <h3 className="text-white/50 text-sm font-bold uppercase tracking-wider mb-4">Últimas Buscas</h3>
                <div className="flex gap-3 flex-wrap">
                  {searchHistory.map((h, idx) => (
                    <button key={idx} onClick={() => { setSearchInput(h); setSearchQuery(h); }} className="px-5 py-3 bg-white/5 border border-white/10 rounded-xl text-white/80 font-semibold hover:bg-[#ffcc00]/20 hover:text-[#ffcc00] transition-colors">
                      {h}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {searchInput && (
              <div className="flex-1 w-full overflow-y-auto pr-4 custom-scrollbar">
                <h3 className="text-white/50 text-sm font-bold uppercase tracking-wider mb-4 flex justify-between">
                  <span>{searchResults.length} Resultados encontrados</span>
                </h3>
                {searchResults.length === 0 ? (
                  <div className="py-12 flex flex-col items-center justify-center text-center">
                    <Search size={48} className="text-white/20 mb-4" />
                    <p className="text-white/60 text-xl">Nenhum canal encontrado para "{searchQuery}".</p>
                  </div>
                ) : (
                  <div className="grid grid-cols-3 gap-4">
                    {searchResults.map((ch, i) => (
                      <button
                        key={ch.id}
                        onClick={() => onSelectChannel(ch)}
                        className={`flex items-center gap-4 p-4 rounded-xl border transition-all ${
                          searchIndex === i 
                            ? 'border-[#ffcc00] bg-[#ffcc00]/10 shadow-[0_0_20px_rgba(255,204,0,0.4)] scale-[1.02]' 
                            : 'border-white/10 bg-white/5 hover:bg-white/10'
                        }`}
                      >
                        <img
                          src={ch.logo || BEEP_FALLBACK_LOGO}
                          alt={ch.name}
                          onError={(e) => { if (e.currentTarget.src !== BEEP_FALLBACK_LOGO) e.currentTarget.src = BEEP_FALLBACK_LOGO; }}
                          className="w-16 h-12 object-contain rounded"
                        />
                        <span className="font-bold text-sm text-left line-clamp-2">{ch.name}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
            <p className="text-white/30 text-xs font-bold uppercase tracking-widest mt-8">Pressione ESC para voltar</p>
          </div>
        </div>
      )}

      {showPairModal && (
        <div className="absolute inset-0 z-[70] glass-strong flex items-center justify-center animate-fade-in">
          <div className="relative bg-[#15151a]/90 border border-[#ffcc00]/40 rounded-[2rem] p-10 flex flex-col items-center max-w-md w-full shadow-[0_30px_80px_rgba(0,0,0,0.6)] glow-soft">
            <div className="absolute -top-3 left-1/2 -translate-x-1/2 px-4 py-1 rounded-full bg-gradient-to-r from-[#ffcc00] to-[#ff9d00] text-black text-xs font-black tracking-widest shadow-[0_0_18px_rgba(255,204,0,0.6)]">BEEPAPP TV</div>
            {pairSuccessNotice ? (
              <div className="flex flex-col items-center py-6 text-center">
                <div className="w-20 h-20 bg-green-500/20 text-green-400 rounded-full flex items-center justify-center mb-4 border border-green-500/40 animate-bounce">
                  <CheckCircle2 size={48} className="text-green-400" />
                </div>
                <h2 className="text-white font-black text-2xl mb-2">Celular Vinculado!</h2>
                <p className="text-white/70">Seu smartphone já está conectado e pronto para controlar a TV.</p>
              </div>
            ) : (
              <>
                <div className="w-16 h-16 bg-gradient-to-br from-[#ffcc00] to-[#ff9d00] rounded-2xl flex items-center justify-center mb-4 shadow-[0_0_24px_rgba(255,204,0,0.55)]">
                  <Smartphone size={30} className="text-black" />
                </div>
                <h2 className="text-white font-black text-2xl mb-2">Vincular Mobile</h2>
                <p className="text-white/60 text-center mb-6 leading-relaxed">Abra o app BeepApp no celular e escaneie o QR Code ou digite o PIN.</p>
                <div className="bg-white p-4 rounded-2xl mb-4 shadow-[0_12px_30px_rgba(0,0,0,0.4)]">
                  <img src={qrImage} width={200} height={200} alt="QR Code de vinculacao" />
                </div>
                <div className="flex items-center gap-3 mb-6">
                  <span className="text-white/50 text-sm uppercase tracking-wider">PIN</span>
                  <span className="text-gradient-gold font-black text-4xl tracking-[0.3em]">{pairPin}</span>
                </div>
                <button
                  aria-label="Fechar"
                  onClick={() => setShowPairModal(false)}
                  className="bg-gradient-to-r from-[#ffcc00] to-[#ff9d00] hover:from-[#ffd700] hover:to-[#ffb300] text-black font-black px-8 py-3 rounded-xl transition shadow-[0_8px_24px_rgba(255,204,0,0.4)]"
                >Fechar</button>
              </>
            )}
          </div>
        </div>
      )}

      {/* Toast de conexão se o modal já estiver fechado */}
      {pairToast && (
        <div className="absolute top-8 right-8 z-[80] glass-strong text-white px-6 py-3 rounded-2xl shadow-2xl flex items-center gap-3 border border-green-400/40 pointer-events-none">
          <CheckCircle2 size={24} className="text-white" />
          <span className="font-bold text-base">{pairToast}</span>
        </div>
      )}

      {/* Banner Shop-the-Look animado flutuante */}
      <TVProductBanner socket={socket} />

      {/* Camada de Efeitos Visuais FX ativados por Engajamento da Audiência */}
      <TVFxOverlay socket={socket} />
    </div>
  );
};

// Lista padrão da operação: carregada como a fonte única de canais da BeepApp TV.
// Sobrescreve qualquer playlist salva no localStorage para garantir que a TV
// sempre use esta URL como a lista de canais.
export const FALLBACK_PLAYLISTS: PlaylistConfig[] = [
  {
    id: 'iptv-org-br',
    name: 'Brasil IPTV (Oficial)',
    type: 'm3u',
    url: 'https://iptv-org.github.io/iptv/countries/br.m3u',
  },
  {
    id: 'brasil-up',
    name: 'Brasil UP (Local)',
    type: 'm3u',
    url: 'http://192.168.15.34:8080/brasil_up.m3u',
  },
];

export default TVHome;

function ChannelCardSkeleton() {
  return (
    <div className="flex-shrink-0 w-72 h-44 rounded-2xl card-premium overflow-hidden flex flex-col">
      <div className="flex-1 flex items-center justify-center shimmer">
        <div className="w-24 h-24 rounded-xl bg-white/[0.06]" />
      </div>
      <div className="p-4 flex flex-col gap-2">
        <div className="h-3 w-3/4 rounded bg-white/[0.06]" />
        <div className="h-3 w-1/2 rounded bg-white/[0.06]" />
      </div>
    </div>
  );
}

interface ChannelCardProps {
  channel: Channel;
  isFocused: boolean;
  live: boolean;
  isFavorite?: boolean;
  onToggleFavorite?: (channel: Channel) => void;
  onSelect?: (channel: Channel) => void;
}

const ChannelCard = memo(function ChannelCard({ channel, isFocused, live, isFavorite, onToggleFavorite, onSelect }: ChannelCardProps) {
  // Enter no card favorita/desfavorita (além de abrir o player no container pai).
  const handleKey = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === 'Ok' || e.key === 'OK') {
      e.stopPropagation();
      onToggleFavorite?.(channel);
    }
  };
  return (
    <div
      tabIndex={0}
      onKeyDown={handleKey}
      onClick={() => onSelect?.(channel)}
      className={`group relative flex-shrink-0 w-72 h-44 rounded-2xl overflow-hidden outline-none transition-all duration-300 cursor-pointer
        ${live ? 'bg-gradient-to-br from-red-950/50 via-zinc-900/60 to-zinc-900/80' : 'card-premium'}
        ${isFocused ? 'premium-focus scale-[1.06] z-10' : 'border border-white/10 hover:border-[#ffcc00] hover:scale-105 hover:shadow-[0_0_25px_rgba(255,204,0,0.35)]'}`}
    >
      <img
        src={channel.logo || BEEP_FALLBACK_LOGO}
        alt={channel.name}
        loading="lazy"
        decoding="async"
        onError={(e) => {
          if (e.currentTarget.src !== BEEP_FALLBACK_LOGO) e.currentTarget.src = BEEP_FALLBACK_LOGO;
        }}
        className="w-full h-full object-contain p-5 transition-transform duration-300 group-hover:scale-[1.04]"
      />
      {live && (
        <div className="absolute top-3 left-3 flex items-center gap-1.5 bg-gradient-to-r from-red-600 to-red-500 rounded-full px-3 py-1 shadow-[0_0_16px_rgba(239,68,68,0.6)]">
          <span className="w-2 h-2 rounded-full bg-white animate-ping" />
          <span className="text-white font-black text-[11px] tracking-wide">AO VIVO</span>
        </div>
      )}
      {isFavorite && (
        <div className="absolute top-3 right-3 bg-gradient-to-br from-[#ffcc00] to-[#ff9d00] rounded-full w-7 h-7 flex items-center justify-center shadow-[0_0_14px_rgba(255,204,0,0.6)]">
          <span className="text-black text-sm font-black">★</span>
        </div>
      )}
      <button
        aria-label={isFavorite ? 'Remover dos favoritos' : 'Adicionar aos favoritos'}
        onClick={(e) => { e.stopPropagation(); onToggleFavorite?.(channel); }}
        className={`absolute bottom-3 right-3 rounded-full w-9 h-9 flex items-center justify-center transition-all ${isFavorite ? 'bg-gradient-to-br from-[#ffcc00] to-[#ff9d00] text-black shadow-[0_0_14px_rgba(255,204,0,0.6)]' : 'bg-black/50 hover:bg-white/15 text-white'}`}
      >
        <span className="text-sm font-black">★</span>
      </button>
      <div className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/30 to-transparent flex items-end p-4 pointer-events-none">
        <span className="font-bold text-lg leading-tight drop-shadow-lg">{channel.name}</span>
      </div>
    </div>
  );
});

interface SidebarButtonProps {
  icon: React.ReactNode;
  label: string;
  isActive: boolean;
  isExpanded: boolean;
  onClick?: () => void;
  onMouseEnter?: () => void;
}

const SidebarButton = memo(function SidebarButton({ icon, label, isActive, isExpanded, onClick, onMouseEnter }: SidebarButtonProps) {
  return (
    <button onMouseEnter={onMouseEnter} onClick={onClick} className={`w-full flex items-center px-6 py-4 rounded-2xl transition-all duration-300 cursor-pointer border-none !border-0 ${isActive ? 'bg-gradient-to-r from-[#ffcc00] to-[#ff9d00] text-black font-bold scale-[1.04] shadow-[0_8px_26px_rgba(255,204,0,0.4)]' : 'text-white/70 bg-transparent hover:text-white hover:bg-white/10'} ${!isExpanded ? 'justify-center px-0' : ''}`}>
      <div className={`${isActive ? 'text-black' : 'text-white/70'}`}>
        {icon}
      </div>
      {isExpanded && <span className="ml-6 font-semibold text-lg whitespace-nowrap">{label}</span>}
    </button>
  );
});

interface BannerSlotProps {
  slot: 'hero_overlay' | 'below_hero' | 'between_categories' | 'sidebar' | 'fullscreen';
  banners: Banner[];
  className?: string;
}

export const BannerSlot = memo(function BannerSlot({ slot, banners, className = '' }: BannerSlotProps) {
  const matching = useMemo(() => banners.filter(b => b.slot === slot && b.active), [banners, slot]);
  const [currentIndex, setCurrentIndex] = useState(0);

  useEffect(() => {
    if (matching.length <= 1) return;
    const timer = setInterval(() => {
      setCurrentIndex(prev => (prev + 1) % matching.length);
    }, 6000);
    return () => clearInterval(timer);
  }, [matching.length]);

  if (matching.length === 0) return null;
  const banner = matching[currentIndex % matching.length];

  const handleClick = () => {
    if (banner?.linkUrl) {
      window.open(banner.linkUrl, '_blank');
    }
  };

  if (slot === 'below_hero') {
    return (
      <div className={`px-16 my-4 relative z-20 ${className}`}>
        <div 
          onClick={handleClick}
          className={`relative w-full h-32 md:h-36 rounded-2xl overflow-hidden shadow-2xl bg-black/40 border border-white/10 ${banner.linkUrl ? 'cursor-pointer hover:border-emerald-500/50 hover:scale-[1.01]' : ''} transition-all duration-500`}
        >
          <img 
            key={banner.id}
            src={banner.imageUrl} 
            alt={banner.name}
            className="w-full h-full object-cover animate-fade-in"
            onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
          />
          {banner.name && (
            <div className="absolute bottom-0 inset-x-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent p-3 flex items-center justify-between pointer-events-none">
              <span className="text-white text-xs font-bold drop-shadow">{banner.name}</span>
              {matching.length > 1 && (
                <div className="flex gap-1.5">
                  {matching.map((_, i) => (
                    <span key={i} className={`w-2 h-2 rounded-full transition-all ${i === (currentIndex % matching.length) ? 'bg-emerald-400 w-4' : 'bg-white/40'}`} />
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    );
  }

  if (slot === 'between_categories') {
    return (
      <div className={`px-16 my-4 relative z-20 ${className}`}>
        <div 
          onClick={handleClick}
          className={`relative w-full h-24 md:h-28 rounded-xl overflow-hidden shadow-xl bg-black/40 border border-white/10 ${banner.linkUrl ? 'cursor-pointer hover:border-purple-500/50 hover:scale-[1.01]' : ''} transition-all duration-500`}
        >
          <img 
            key={banner.id}
            src={banner.imageUrl} 
            alt={banner.name}
            className="w-full h-full object-cover animate-fade-in"
            onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
          />
        </div>
      </div>
    );
  }

  if (slot === 'hero_overlay') {
    return (
      <div 
        onClick={handleClick}
        className={`absolute top-6 right-16 z-30 max-w-xs rounded-xl overflow-hidden shadow-2xl border border-white/20 bg-black/60 backdrop-blur-md transition-all duration-300 ${banner.linkUrl ? 'cursor-pointer hover:scale-105' : ''} ${className}`}
      >
        <img 
          key={banner.id}
          src={banner.imageUrl} 
          alt={banner.name}
          className="w-full max-h-24 object-cover"
          onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
        />
      </div>
    );
  }

  return null;
});
