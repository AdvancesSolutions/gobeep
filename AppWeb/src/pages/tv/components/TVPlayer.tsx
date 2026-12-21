import React, { useEffect, useRef, useState, useCallback, useMemo } from 'react';
import Hls from 'hls.js';
import { getBackendUrl } from '../../../services/backendUrl';

interface TVPlayerProps {
  url: string;
  autoPlay?: boolean;
  onError?: (msg: string) => void;
  /** Recebe a referência do elemento <video> para controle externo (celular). */
  videoRefExport?: React.MutableRefObject<HTMLVideoElement | null>;
  debugLogEnabled?: boolean;
  matrixMode?: boolean;
  turboLatency?: boolean;
}

const getProxyBase = (): string => {
  return `${getBackendUrl()}/api/stream-proxy.m3u8?url=`;
};

const unwrapProxyUrl = (u: string): string => {
  if (!u) return u;
  if (u.includes('/api/stream-proxy')) {
    try {
      const match = u.match(/[?&]url=([^&]+)/);
      if (match && match[1]) {
        return decodeURIComponent(match[1]);
      }
    } catch { }
  }
  return u;
};

const isWebOS = (): boolean => {
  if (typeof window === 'undefined') return false;
  if (!!(window as any).PalmSystem) return true;
  const ua = navigator.userAgent || '';
  if (/Tizen/i.test(ua)) return true;
  return window.location.protocol === 'file:';
};

const toProxy = (u: string): string => {
  if (!u) return u;
  if (u.includes('youtube.com') || u.includes('youtu.be')) return u;
  const raw = unwrapProxyUrl(u);
  if (isWebOS() || /^http:\/\//i.test(raw)) {
    return getProxyBase() + encodeURIComponent(raw);
  }
  return raw;
};

console.log('TVPlayer init');
console.log('UA:', navigator.userAgent);
export default function TVPlayer({ url, autoPlay = true, onError, videoRefExport, debugLogEnabled = false, matrixMode = false, turboLatency = false }: TVPlayerProps) {
  // React refs for video/hls.js paths
  const videoRef = useRef<HTMLVideoElement>(null);
  const hlsRef = useRef<Hls | null>(null);


  /** Bloqueio de autoplay ainda ativo (nem mesmo play() mudo passou). */
  const [awaitingGesture, setAwaitingGesture] = useState(false);
  /** Iniciou mudo por causa da política de autoplay — precisa do 1º gesto para liberar o som. */
  const [soundLocked, setSoundLocked] = useState(false);
  const [useProxy, setUseProxy] = useState(true);
  const retriedRef = useRef(false);
  const triedFallbackRef = useRef(false);
  const [screenLogs, setScreenLogs] = useState<string[]>([]);
  // Conta recarregamentos completos do stream (anti-travamento nível 2)
  const [reloadKey, setReloadKey] = useState(0);

  // Exporta o elemento <video> para o componente pai controlar (play/pause/volume).
  useEffect(() => {
    if (videoRefExport) videoRefExport.current = videoRef.current;
    return () => { if (videoRefExport) videoRefExport.current = null; };
  }, [videoRefExport]);

  // Reseta a estratégia de proxy e o anti-freeze quando troca de canal.
  useEffect(() => {
    setUseProxy(true);
    retriedRef.current = false;
    triedFallbackRef.current = false;
    setAwaitingGesture(false);
    setSoundLocked(false);
  }, [url]);

  /**
   * ═══ AUTOPLAY SEM BLOQUEIO ═══
   * Samsung, LG e Android TV bloqueiam `play()` COM SOM sem gesto do usuário e
   * exibem "pressione OK para iniciar o vídeo". A sequência abaixo evita essa
   * tela em 100% dos casos:
   *   1) tenta tocar com som (aproveita TVs/liberations que permitem);
   *   2) se recusar, toca MUDO (sempre permitido) e libera o som no 1º gesto
   *      do controle — que é um gesto real de usuário;
   *   3) só mostra a tela de "Pressione OK" se até o play mudo falhar E a mídia
   *      já estiver carregada (readyState ≥ 1) — evita falso-negativo quando
   *      hls.js ainda não abriu o MediaSource.
   */
  const startPlayback = useCallback(async () => {
    const video = videoRef.current;
    if (!video || !autoPlay) return;

    // Helper: compatível com engines que retornam undefined (Chromium < 50).
    const playSafe = (v: HTMLVideoElement): Promise<void> => {
      const p = v.play();
      return p && typeof (p as unknown as Promise<void>).then === 'function'
        ? (p as unknown as Promise<void>)
        : Promise.resolve();
    };

    try {
      video.muted = false;
      await playSafe(video);
      setSoundLocked(false);
      setAwaitingGesture(false);
      return;
    } catch {
      /* autoplay com som bloqueado — tenta mudo abaixo */
    }
    try {
      video.muted = true;
      await playSafe(video);
      setSoundLocked(true);
      setAwaitingGesture(false);
      return;
    } catch {
      /* nem play mudo passou */
    }
    // Só declara "precisa de gesto" se a mídia já tem metadados — evita
    // falso-negativo quando MANIFEST_PARSED dispara antes de attachMedia.
    if (video.readyState >= 1) {
      setAwaitingGesture(true);
    }
  }, [autoPlay]);

  // Libera o som / inicia a reprodução no primeiro toque do controle ou da tela.
  useEffect(() => {
    if (!awaitingGesture && !soundLocked) return;

    // Flag: só engolimos UMA tecla (a que dispara o unlock). Se o play falhar,
    // as teclas seguintes passam normalmente para a UI poder reagir (ex: OK no
    // overlay de "Pressione OK").
    let consumed = false;

    const unlock = (e: Event) => {
      const video = videoRef.current;
      if (!video) return;

      // Helper compat com Chromium < 50 (play() → undefined).
      const playSafe = (v: HTMLVideoElement): Promise<void> => {
        const p = v.play();
        return p && typeof (p as unknown as Promise<void>).then === 'function'
          ? (p as unknown as Promise<void>)
          : Promise.resolve();
      };

      if (awaitingGesture && !consumed) {
        // Engole UMA VEZ sincronamente — captura antes de propagar.
        consumed = true;
        e.stopPropagation();
        e.preventDefault();
        // Tenta com som; se falhar, inicia mudo (o vídeo COMEÇA de qualquer forma).
        const tryUnlock = async () => {
          try {
            video.muted = false;
            await playSafe(video);
            setSoundLocked(false);
            setAwaitingGesture(false);
            return;
          } catch { /* sem som */ }
          try {
            video.muted = true;
            await playSafe(video);
            setSoundLocked(true);   // overlay some; som liberado no próximo gesto
            setAwaitingGesture(false);
          } catch {
            // Ainda falhou: reseta consumed para a próxima tecla chegar à UI
            consumed = false;
          }
        };
        tryUnlock();
        return;
      }

      // soundLocked (sem overlay): só desmuta, não engole a tecla.
      if (soundLocked) {
        try { video.muted = false; } catch { /* ignore */ }
        playSafe(video)
          .then(() => setSoundLocked(false))
          .catch(() => { /* mantém mudo */ });
      }
    };

    // Capture garante prioridade sobre todos os handlers da UI em qualquer marca.
    window.addEventListener('keydown', unlock, true);
    window.addEventListener('pointerdown', unlock, true);
    window.addEventListener('mousedown', unlock, true);
    window.addEventListener('click', unlock, true);
    return () => {
      window.removeEventListener('keydown', unlock, true);
      window.removeEventListener('pointerdown', unlock, true);
      window.removeEventListener('mousedown', unlock, true);
      window.removeEventListener('click', unlock, true);
    };
  }, [awaitingGesture, soundLocked]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !url) return;

    const GLOBO_FALLBACK_URL = 'http://hls1.sua.tv/live/globotvbahiafhdbr2/s.m3u8';
    const isGloboRelated = url.toLowerCase().includes('satlabs') || url.toLowerCase().includes('verdes') || url.toLowerCase().includes('globo');
    const activeUrl = (isGloboRelated && triedFallbackRef.current) ? GLOBO_FALLBACK_URL : url;

    const isHls = activeUrl.includes('.m3u8') || activeUrl.includes('application/vnd.apple.mpegurl');
    const isYoutube = activeUrl.includes('youtube.com') || activeUrl.includes('youtu.be');
    const isHttps = typeof window !== 'undefined' && window.location.protocol === 'https:';
    const isHttpStream = /^http:\/\//i.test(activeUrl);
    const target = (!retriedRef.current || (isHttps && isHttpStream)) ? toProxy(activeUrl) : activeUrl;

    if (hlsRef.current) {
      hlsRef.current.destroy();
      hlsRef.current = null;
    }

    if (isYoutube) return;

    const failover = (msg: string) => {
      if (isGloboRelated && !triedFallbackRef.current && url !== GLOBO_FALLBACK_URL) {
        addLog('Tentando sinal de contingência da TV Globo / Afiliada...');
        triedFallbackRef.current = true;
        retriedRef.current = false;
        setReloadKey(k => k + 1);
        return;
      }
      if (!retriedRef.current && !(isHttps && isHttpStream)) {
        retriedRef.current = true;
        setUseProxy(false);
      } else {
        onError?.(msg);
      }
    };

    const addLog = (msg: string) => {
      console.log(`[TVPlayer] ${msg}`);
      if (debugLogEnabled) {
        setScreenLogs(prev => [`[${new Date().toLocaleTimeString()}] ${msg}`, ...prev.slice(0, 30)]);
      }
    };

    if (isHls) {
      addLog('Iniciando HLS...');

      // Diagnóstico remoto: reporta cada evento ao servidor
      // Usa GET com query params (POST JSON dispara CORS preflight que
      // falha silenciosamente em Tizen file://)
      const diag = (evt: string, extra?: Record<string, unknown>) => {
        try {
          const params = new URLSearchParams({ evt, data: JSON.stringify(extra || {}) });
          const xhr = new XMLHttpRequest();
          xhr.open('GET', `${getBackendUrl()}/api/tv-diag?${params.toString()}`, true);
          xhr.send();
        } catch { /* ignore */ }
      };

      // ═══════════════════════════════════════════════════════════════════
      //  HLS via hls.js (MSE) — usado como fallback e em não-Tizen
      // ═══════════════════════════════════════════════════════════════════
      const tryHlsJs = () => {
        if (!Hls.isSupported()) {
          addLog('hls.js não suportado neste dispositivo.');
          onError?.('Este dispositivo não suporta HLS.');
          return;
        }
        addLog(`Hls.js Suportado. ${turboLatency ? '🚀 Modo Turbo (Ultra Low Latency)' : 'Modo Padrão'}`);
        diag('HLS_INIT', { url: target.substring(0, 120), turbo: !!turboLatency });
        const hls = new Hls({
          // Web Worker causa falha silenciosa em Tizen (Samsung): o worker não
          // consegue buscar os segmentos e o hls.js entra em loop de retry do
          // playlist filho. Desabilitado em TV — o ganho de CPU é mínimo.
          enableWorker: !isWebOS(),
          // LL-HLS gera muito churn de buffer — só no modo turbo
          lowLatencyMode: !!turboLatency,
          // capLevelToPlayerSize Causa travamento em Tizen: se o <video> ainda
          // não tem dimensões no layout (comum em TVs), o hls.js "capa" o nível
          // para nenhum e NUNCA baixa fragmentos. Desabilitado em TV.
          capLevelToPlayerSize: !isWebOS(),
          startLevel: -1,
          backBufferLength: turboLatency ? 4 : 8,
          maxBufferLength: turboLatency ? 4 : 12,
          maxMaxBufferLength: turboLatency ? 12 : 24,
          maxBufferHole: 0.5,
          liveSyncDurationCount: turboLatency ? 1.0 : 3.0,
          liveMaxLatencyDurationCount: turboLatency ? 3 : 8,
          maxLiveSyncPlaybackRate: turboLatency ? 1.5 : 1.1,
          manifestLoadingTimeOut: 12000,
          manifestLoadingMaxRetry: 3,
          manifestLoadingRetryDelay: 1000,
          levelLoadingTimeOut: 12000,
          levelLoadingMaxRetry: 3,
          levelLoadingRetryDelay: 1000,
          fragLoadingTimeOut: 15000,
          fragLoadingMaxRetry: 4,
          fragLoadingRetryDelay: 1000,
        });
        hlsRef.current = hls;

        hls.on(Hls.Events.MANIFEST_PARSED, () => {
          addLog('Hls: MANIFEST_PARSED (sucesso!). Iniciando reprodução...');
          diag('MANIFEST_PARSED', { levels: hls.levels?.length, autoPlay });
          startPlayback();
        });

        // Rastreamento detalhado: onde o hls.js para de carregar.
        let levelLoadedAt = 0;
        let fragStarted = false;
        hls.on(Hls.Events.LEVEL_LOADED, (_evt, data) => {
          levelLoadedAt = Date.now();
          const fragCount = data.details?.fragments?.length ?? '?';
          addLog(`Hls: LEVEL_LOADED fragments=${fragCount}`);
          diag('LEVEL_LOADED', { fragCount, details: data.details?.totalduration });
          // Watchdog: se o playlist carregou mas nenhum fragmento começou
          // em 5s, o hls.js travou (bug comum em Tizen). Recarrega.
          setTimeout(() => {
            if (!fragStarted && hlsRef.current === hls) {
              addLog('Watchdog: playlist ok mas nenhum fragmento em 5s. Recarregando...');
              diag('WATCHDOG', {
                url: target.substring(0, 100),
                videoSize: video ? `${video.videoWidth}x${video.videoHeight}` : 'null',
                videoReadyState: video?.readyState,
                videoPaused: video?.paused,
                levels: hls.levels?.length,
                currentLevel: hls.currentLevel,
                loadLevel: hls.loadLevel,
                autoLevelEnabled: hls.autoLevelEnabled,
                mediaSource: !!video?.src,
              });
              try { hls.destroy(); } catch { /* ignore */ }
              hlsRef.current = null;
              setReloadKey(k => k + 1);
            }
          }, 5000);
        });
        hls.on(Hls.Events.FRAG_LOADING, (_evt, data) => {
          fragStarted = true;
          const fragName = data.frag?.url?.substring(data.frag.url.lastIndexOf('/') + 1, 60);
          addLog(`Hls: FRAG_LOADING ${fragName}`);
          diag('FRAG_LOADING', { frag: fragName });
        });
        hls.on(Hls.Events.FRAG_LOADED, () => {
          addLog('Hls: FRAG_LOADED (segmento ok!)');
        });

        let networkErrors = 0;
        let mediaErrors = 0;
        hls.on(Hls.Events.ERROR, (_evt, data) => {
          addLog(`Hls ERRO: ${data.type} (fatal: ${data.fatal}) - ${data.details}`);
          diag('ERROR', { type: data.type, fatal: data.fatal, details: data.details, url: data.url?.substring(0, 120) });
          if (!data.fatal) return;
          if (data.type === Hls.ErrorTypes.NETWORK_ERROR) {
            networkErrors++;
            if (networkErrors > 3) {
              addLog('Destruindo HLS por excesso de Network Errors...');
              failover('Erro de rede: O canal não pode ser carregado.');
              hls.destroy();
              hlsRef.current = null;
            } else {
              addLog('Tentando hls.startLoad()...');
              hls.startLoad();
            }
          } else if (data.type === Hls.ErrorTypes.MEDIA_ERROR) {
            mediaErrors++;
            if (mediaErrors > 2) {
              // Recuperação leve não resolveu: recarrega o stream do zero.
              addLog('Erro de mídia persistente. Recarregando stream...');
              mediaErrors = 0;
              try { hls.destroy(); } catch { /* ignore */ }
              hlsRef.current = null;
              setReloadKey(k => k + 1);
            } else {
              addLog('Tentando hls.recoverMediaError()...');
              hls.recoverMediaError();
            }
          } else {
            addLog('Erro fatal desconhecido. Destruindo.');
            failover('Erro fatal ao reproduzir o canal.');
            hls.destroy();
            hlsRef.current = null;
          }
        });

        // Ordem correta do hls.js: attachMedia primeiro, depois loadSource.
        // Se invertido, MANIFEST_PARSED pode disparar antes de attachMedia
        // setar video.src, tornando play() inútil (NotSupportedError).
        hls.on(Hls.Events.MEDIA_ATTACHED, () => {
          diag('MEDIA_ATTACHED', {});
        });
        hls.on(Hls.Events.BUFFER_CREATED, () => {
          diag('BUFFER_CREATED', {});
        });
        hls.attachMedia(video);
        hls.loadSource(target);

        // Safety-net: se startPlayback() rodou muito cedo (readyState < 1),
        // o canplay dispara quando a mídia está pronta de fato.
        video.addEventListener('canplay', function onCanPlay() {
          if (video.paused) startPlayback();
          video.removeEventListener('canplay', onCanPlay);
        });
      };

      // ═══════════════════════════════════════════════════════════════════
      //  TIZEN: usa HLS NATIVO (sem hls.js/MSE)
      //  hls.js no Tizen 9.0 carrega playlists mas NUNCA baixa fragmentos
      //  (bug do MSE na engine WebKit da Samsung). O player nativo da TV
      //  suporta HLS perfeitamente. NÃO usa canPlayType (retorna vazio
      //  no Tizen mesmo com suporte nativo) — força video.src direto.
      // ═══════════════════════════════════════════════════════════════════
      if (isWebOS()) {
        // Tenta URL DIRETA pura primeiro (sem proxy) — se falhar, tenta via proxy .m3u8
        const directUrl = unwrapProxyUrl(activeUrl);
        const proxyTarget = toProxy(activeUrl);
        addLog(`Smart TV detectada — HLS nativo direto: ${directUrl.substring(0, 80)}...`);
        diag('NATIVE_HLS_INIT', { url: directUrl.substring(0, 120), mode: 'direct' });
        video.src = directUrl;
        video.addEventListener('loadedmetadata', () => {
          addLog('Nativo direto: loadedmetadata. Iniciando reprodução...');
          diag('NATIVE_LOADED_META', { w: video.videoWidth, h: video.videoHeight, dur: video.duration });
          startPlayback();
        }, { once: true });
        video.addEventListener('canplay', () => {
          diag('NATIVE_CANPLAY', {});
        }, { once: true });
        video.addEventListener('error', () => {
          const errCode = video.error ? video.error.code : 'unknown';
          addLog(`Nativo ERRO direto: ${errCode}. Tentando via proxy .m3u8...`);
          diag('NATIVE_ERROR_DIRECT', { code: errCode });
          // Fallback 1: tenta via proxy com extensão .m3u8
          try { video.removeAttribute('src'); video.load(); } catch { /* ignore */ }
          video.src = proxyTarget;
          video.addEventListener('loadedmetadata', () => {
            addLog('Nativo proxy: loadedmetadata. Iniciando reprodução...');
            diag('NATIVE_LOADED_META_PROXY', { w: video.videoWidth, h: video.videoHeight });
            startPlayback();
          }, { once: true });
          video.addEventListener('error', () => {
            const errCode2 = video.error ? video.error.code : 'unknown';
            addLog(`Nativo ERRO proxy: ${errCode2}.`);
            diag('NATIVE_ERROR_PROXY', { code: errCode2 });
            try { video.removeAttribute('src'); video.load(); } catch { /* ignore */ }
            if (isGloboRelated && !triedFallbackRef.current) {
              failover('Tentando contingência Globo...');
            } else {
              tryHlsJs();
            }
          }, { once: true });
        }, { once: true });
      } else {
        // Navegador / webOS sem HLS nativo → hls.js
        tryHlsJs();
      }
    } else {
      // URL direta (mp4, etc).
      video.src = target;
      video.addEventListener('loadedmetadata', () => startPlayback(), { once: true });
      video.addEventListener('error', () => failover('Erro ao carregar o vídeo.'), { once: true });
    }

    // ═══ WATCHDOG ANTI-TRAVAMENTO ═══
    // Detecta stream congelado e recupera sem interferir na UI.
    let lastTime = video.currentTime;
    let freezeCount = 0;
    let lastRecoveryAt = 0;
    const freezeWatchdog = setInterval(() => {
      if (!video || video.paused || video.seeking) { freezeCount = 0; return; }
      if (video.readyState < 3) { return; } // ainda bufferizando (normal)
      if (Math.abs(video.currentTime - lastTime) < 0.05) {
        freezeCount++;
        if (freezeCount === 3) addLog('Alerta: Possível travamento detectado (3s)...');
        if (freezeCount >= 4) {
          addLog('Travamento confirmado! Executando auto-recuperação do stream...');
          freezeCount = 0;
          const now = Date.now();
          try {
            if (hlsRef.current) {
              // 1º nível: realinha o buffer do HLS sem buscar (evita novo stall)
              hlsRef.current.startLoad(video.currentTime);
              video.play().catch(() => { });
              // 2º nível: se travou de novo em menos de 30s, recarrega tudo
              if (now - lastRecoveryAt < 30000) {
                addLog('Recuperação leve falhou. Recarregando o stream...');
                try { hlsRef.current.destroy(); } catch { /* ignore */ }
                hlsRef.current = null;
                setReloadKey(k => k + 1);
              }
              lastRecoveryAt = now;
            } else {
              video.play().catch(() => { });
            }
          } catch {
            addLog('Erro na auto-recuperação.');
          }
        }
        lastTime = video.currentTime;
      } else {
        freezeCount = 0;
        lastTime = video.currentTime;
      }
    }, 1000);

    return () => {
      clearInterval(freezeWatchdog);
      if (hlsRef.current) {
        hlsRef.current.destroy();
        hlsRef.current = null;
      }
      try { video.removeAttribute('src'); video.load(); } catch { /* ignore */ }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [url, autoPlay, useProxy, reloadKey]);

  // Chuva Matrix gerada UMA vez (renderizar aleatório a cada frame trava TVs).
  const matrixLines = useMemo(() => {
    if (!matrixMode) return [];
    const chars = 'アイウエオカキクケコサシスセソタチツテトナニヌネノ0123456789';
    return Array.from({ length: 45 }, () =>
      Array.from({ length: 90 }, () => chars[Math.floor(Math.random() * chars.length)]).join('')
    );
  }, [matrixMode]);

  if (url.includes('youtube.com') || url.includes('youtu.be')) {
    const videoIdMatch = url.match(/(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|watch\?v=|watch\?.+&v=))([\w-]{11})/);
    const videoId = videoIdMatch ? videoIdMatch[1] : null;
    if (videoId) {
      return (
        <iframe
          className="w-full h-full border-none"
          src={`https://www.youtube.com/embed/${videoId}?autoplay=1&controls=0&modestbranding=1&rel=0&playsinline=1`}
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          allowFullScreen
        ></iframe>
      );
    }
  }

  return (
    <>
      <video
        ref={videoRef}
        className="w-full h-full object-cover bg-black"
        controls={false}
        autoPlay={autoPlay}
        muted={false}
        playsInline
        preload="auto"
        // Desliga recursos que gastam GPU sem necessidade em Smart TV
        disablePictureInPicture
        onContextMenu={(e) => e.preventDefault()}
      />
      {debugLogEnabled && (
        <div className="absolute top-4 left-4 z-[99999] w-96 max-h-64 overflow-y-auto bg-black/85 text-emerald-400 font-mono text-[10px] p-3 border border-emerald-500/60 rounded shadow-2xl backdrop-blur-md pointer-events-none">
          <div className="flex items-center justify-between border-b border-emerald-500/30 pb-1 mb-2 font-bold text-emerald-300">
            <span>🐛 TV DEBUG LOG</span>
            <span className="animate-pulse">● LIVE</span>
          </div>
          {screenLogs.map((l, i) => (
            <div key={i} className="leading-tight py-[1px] border-b border-emerald-900/30">{l}</div>
          ))}
        </div>
      )}

      {matrixMode && matrixLines.length > 0 && (
        <div className="absolute inset-0 z-[99990] pointer-events-none overflow-hidden opacity-40 mix-blend-screen">
          <div className="w-full h-full text-emerald-400 font-mono text-[11px] p-4 whitespace-pre-wrap leading-tight select-none">
            {matrixLines.map((line, i) => (
              <div key={i} className="tracking-widest opacity-80">{line}</div>
            ))}
          </div>
        </div>
      )}

      {/* Aviso de som silenciado pela política de autoplay (não bloqueia o vídeo) */}
      {soundLocked && !awaitingGesture && (
        <div className="absolute bottom-24 left-1/2 -translate-x-1/2 z-[90] pointer-events-none bg-black/70 border border-white/15 text-white text-lg font-bold px-6 py-3 rounded-full backdrop-blur-md">
          🔇 Pressione qualquer tecla do controle para ativar o som
        </div>
      )}

      {/* Só aparece se NEM play() mudo for aceito pela TV */}
      {awaitingGesture && (
        <button
          aria-label="Iniciar vídeo"
          onClick={(e) => { e.stopPropagation(); startPlayback(); }}
          className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-black/70 cursor-pointer focus:outline-none"
        >
          <div className="text-6xl mb-4">▶️</div>
          <div className="text-white font-black text-2xl">Pressione OK para iniciar o vídeo</div>
          <div className="text-white/60 text-base mt-2">Confirme com o botão OK do controle remoto</div>
        </button>
      )}
    </>
  );
}
