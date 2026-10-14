import React, { useEffect, useRef, useState } from 'react';
import Hls from 'hls.js';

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

// Detecta se roda na TV webOS (LG) ou num browser comum.
const isWebOS = typeof window !== 'undefined' && !!(window as any).PalmSystem;

const getProxyBase = (): string => {
  if (isWebOS) return 'https://api.gobeep.com.br/api/stream-proxy?url=';
  if (typeof window !== 'undefined') {
    return `${window.location.protocol}//${window.location.hostname}:3002/proxy?url=`;
  }
  return 'http://localhost:3002/proxy?url=';
};
const toProxy = (u: string): string => {
  if (!u) return u;
  if (u.includes('youtube.com') || u.includes('youtu.be')) return u;
  if (!/^https?:\/\//i.test(u)) return u;
  return getProxyBase() + encodeURIComponent(u);
};

export default function TVPlayer({ url, autoPlay = true, onError, videoRefExport, debugLogEnabled = false, matrixMode = false, turboLatency = false }: TVPlayerProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const hlsRef = useRef<Hls | null>(null);
  const [awaitingGesture, setAwaitingGesture] = useState(false);
  const [useProxy, setUseProxy] = useState(true);
  const retriedRef = useRef(false);
  const [screenLogs, setScreenLogs] = useState<string[]>([]);

  // Exporta o elemento <video> para o componente pai controlar (play/pause/volume).
  useEffect(() => {
    if (videoRefExport) videoRefExport.current = videoRef.current;
    return () => { if (videoRefExport) videoRefExport.current = null; };
  }, [videoRefExport]);

  // Reseta a estratégia de proxy quando troca de canal.
  useEffect(() => {
    setUseProxy(true);
    retriedRef.current = false;
  }, [url]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !url) return;

    setAwaitingGesture(false);

    const isHls = url.includes('.m3u8') || url.includes('application/vnd.apple.mpegurl');
    const isYoutube = url.includes('youtube.com') || url.includes('youtu.be');
    const target = useProxy ? toProxy(url) : url;

    if (hlsRef.current) {
      hlsRef.current.destroy();
      hlsRef.current = null;
    }

    if (isYoutube) return;

    const failover = (msg: string) => {
      if (useProxy && !retriedRef.current) {
        retriedRef.current = true;
        setUseProxy(false);
      } else {
        onError?.(msg);
      }
    };

    const tryPlay = (withGesture = false) => {
      if (!autoPlay && !withGesture) return;
      video.muted = false;
      video.play()
        .then(() => setAwaitingGesture(false))
        .catch(() => {
          if (withGesture) {
            video.muted = true;
            video.play().catch((e2) => console.error('Erro ao dar play (mesmo após gesto):', e2));
          } else {
            setAwaitingGesture(true);
          }
        });
    };

    const addLog = (msg: string) => {
      console.log(`[TVPlayer] ${msg}`);
      if (debugLogEnabled) {
        setScreenLogs(prev => [`[${new Date().toLocaleTimeString()}] ${msg}`, ...prev.slice(0, 30)]);
      }
    };

    if (isHls) {
      addLog('Iniciando HLS...');
      if (Hls.isSupported()) {
        addLog(`Hls.js Suportado. ${turboLatency ? '🚀 Modo Turbo (Ultra Low Latency)' : 'Modo Padrão'}`);
        const hls = new Hls({ 
          lowLatencyMode: true, 
          enableWorker: true,
          backBufferLength: turboLatency ? 5 : 10,
          maxBufferLength: turboLatency ? 5 : 15,
          maxMaxBufferLength: turboLatency ? 10 : 30,
          liveSyncDurationCount: turboLatency ? 1.0 : 2.5,
          liveMaxLatencyDurationCount: turboLatency ? 3 : 6,
          maxLiveSyncPlaybackRate: turboLatency ? 1.5 : 1.25,
          manifestLoadingTimeOut: 15000,
          manifestLoadingMaxRetry: 8,
          levelLoadingTimeOut: 15000,
          levelLoadingMaxRetry: 8,
          fragLoadingTimeOut: 15000,
          fragLoadingMaxRetry: 8,
        });
        hlsRef.current = hls;
        
        hls.on(Hls.Events.MEDIA_ATTACHING, () => addLog('Hls: MEDIA_ATTACHING'));
        hls.on(Hls.Events.MEDIA_ATTACHED, () => addLog('Hls: MEDIA_ATTACHED'));
        hls.on(Hls.Events.MANIFEST_LOADING, () => addLog('Hls: MANIFEST_LOADING -> ' + target));
        hls.on(Hls.Events.MANIFEST_PARSED, () => {
          addLog('Hls: MANIFEST_PARSED (sucesso!). Chamando tryPlay...');
          tryPlay();
        });
        
        let networkErrors = 0;
        hls.on(Hls.Events.ERROR, (_evt, data) => {
          addLog(`Hls ERRO: ${data.type} (fatal: ${data.fatal}) - ${data.details}`);
          if (data.fatal) {
            if (data.type === Hls.ErrorTypes.NETWORK_ERROR) {
              networkErrors++;
              addLog(`Network error count: ${networkErrors}`);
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
              addLog('Tentando hls.recoverMediaError()...');
              hls.recoverMediaError();
            } else {
              addLog('Erro fatal desconhecido. Destruindo.');
              failover('Erro fatal ao reproduzir o canal.');
              hls.destroy();
              hlsRef.current = null;
            }
          }
        });

        hls.loadSource(target);
        hls.attachMedia(video);
      } else if (video.canPlayType('application/vnd.apple.mpegurl')) {
        addLog('Hls.js Nao Suportado. Usando HLS nativo...');
        video.src = target;
        video.addEventListener('loadedmetadata', () => {
          addLog('Nativo: loadedmetadata disparado. Chamando tryPlay...');
          tryPlay();
        }, { once: true });
        video.addEventListener('error', (e) => {
          addLog('Nativo ERRO: ' + (video.error ? video.error.code : 'unknown'));
          failover('Erro ao carregar o canal (HLS nativo).');
        }, { once: true });
        
        // Anti-freeze nativo
        video.addEventListener('stalled', () => {
          addLog('Nativo: travamento detectado (stalled). Tentando reconectar...');
          video.play().catch(() => {});
        });
        video.addEventListener('waiting', () => {
          addLog('Nativo: aguardando buffer...');
        });
      } else {
        addLog('Nenhum suporte a HLS encontrado.');
        video.src = target;
        video.addEventListener('error', () => failover('Este dispositivo não suporta HLS.'), { once: true });
        tryPlay();
      }
    } else {
      // URL direta (mp4, etc).
      video.src = target;
      video.addEventListener('loadedmetadata', () => tryPlay(), { once: true });
      video.addEventListener('error', () => failover('Erro ao carregar o vídeo.'), { once: true });
    }

    // Monitor de travamento ativo (Watchdog anti-freeze e anti-lag)
    let lastTime = 0;
    let freezeCount = 0;
    const freezeWatchdog = setInterval(() => {
      if (video && !video.paused && !video.seeking) {
        if (video.currentTime === lastTime) {
          freezeCount++;
          addLog(`Alerta: Possível travamento detectado (${freezeCount}s)...`);
          if (freezeCount >= 3) { // 3 segundos congelado
            addLog("Travamento confirmado! Executando auto-recuperação do stream...");
            freezeCount = 0;
            try {
              if (hlsRef.current) {
                // Pula o frame corrompido avançando 0.5s e forçando recarga do HLS
                const currentPos = video.currentTime;
                addLog(`Pulando buffer: ${currentPos} -> ${currentPos + 0.5}`);
                video.currentTime = currentPos + 0.5;
                hlsRef.current.startLoad();
                video.play().catch(() => {});
              } else {
                video.currentTime += 0.5;
                video.play().catch(() => {});
              }
            } catch (e) {
              addLog("Erro na auto-recuperação.");
            }
          }
        } else {
          freezeCount = 0;
        }
        lastTime = video.currentTime;
      } else {
        freezeCount = 0;
      }
    }, 1000);

    return () => {
      clearInterval(freezeWatchdog);
      if (hlsRef.current) {
        hlsRef.current.destroy();
        hlsRef.current = null;
      }
    };
  }, [url, autoPlay, onError, useProxy]);

  const startWithGesture = () => {
    const video = videoRef.current;
    if (!video) return;
    setAwaitingGesture(false);
    video.muted = false;
    video.play()
      .then(() => setAwaitingGesture(false))
      .catch(() => {
        video.muted = true;
        video.play().catch((e) => console.error('Erro ao dar play (muted):', e));
      });
  };

  if (url.includes('youtube.com') || url.includes('youtu.be')) {
    const videoIdMatch = url.match(/(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|watch\?v=|watch\?.+&v=))([\w-]{11})/);
    const videoId = videoIdMatch ? videoIdMatch[1] : null;
    if (videoId) {
      return (
        <iframe
          className="w-full h-full border-none"
          src={`https://www.youtube.com/embed/${videoId}?autoplay=1&controls=0&modestbranding=1&rel=0`}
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

      {matrixMode && (
        <div className="absolute inset-0 z-[99990] pointer-events-none overflow-hidden opacity-40 mix-blend-screen">
          <div className="w-full h-full text-emerald-400 font-mono text-[11px] p-4 whitespace-pre-wrap leading-tight select-none">
            {Array.from({ length: 45 }).map((_, i) => (
              <div key={i} className="tracking-widest opacity-80">
                {Array.from({ length: 90 }).map(() => String.fromCharCode(0x30A0 + Math.floor(Math.random() * 96))).join('')}
              </div>
            ))}
          </div>
        </div>
      )}

      {awaitingGesture && (
        <button
          aria-label="Iniciar vídeo"
          onClick={startWithGesture}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ' || e.keyCode === 13 || e.keyCode === 32) {
              e.stopPropagation();
              startWithGesture();
            }
          }}
          className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-black/70 cursor-pointer focus:outline-none"
        >
          <div className="text-6xl mb-4">▶️</div>
          <div className="text-white font-black text-2xl">Pressione OK para iniciar o vídeo</div>
          <div className="text-white/60 text-base mt-2">O autoplay foi bloqueado pela TV</div>
        </button>
      )}
    </>
  );
}
