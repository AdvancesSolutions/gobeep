import React, { useEffect, useRef, useState, useCallback } from 'react';
import { Socket } from 'socket.io-client';
import TVPlayer from './TVPlayer';
import { TVProductBanner } from './TVProductBanner';
import { TVFxOverlay } from './TVFxOverlay';
import { Flame, Activity, Info, Menu, Share2, Sparkles, Trophy, Vote, Minimize2, Maximize2, Send, MessageCircle, X, Volume2, VolumeX, Star } from 'lucide-react';
import type { Channel } from '../../../services/iptvService';
import { useTVRemoteHandler, isTypingTarget } from '../../../lib/tvRemote';
import beepIcon from '../../../assets/beep_icon.png';

// Lista de amigos: preparada para sincronizar com a API de contatos do app mobile.
// Atualmente vazia — será populada quando a lista de amigos estiver disponível no backend.
const FRIENDS: string[] = [];

interface TVAlert {
  title: string;
  message: string;
  type: 'promo' | 'alert' | 'news';
}

interface Reaction {
  id: string;
  emoji: string;
  xPos: number;
}

interface ReactionCount {
  emoji: string;
  count: number;
  lastAt: number;
}

interface ScorePopup {
  id: string;
  amount: number;
}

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

interface TVPlayerViewProps {
  socket: Socket;
  activeChannel: Channel;
  channels?: Channel[];
  onSelectChannel?: (ch: Channel) => void;
  onClose: () => void;
  maximized?: boolean;
  onMinimize?: () => void;
  onMaximize?: () => void;
  onBeepixEarned?: (amount: number) => void;
  systemConfig?: SystemConfig;
  toastMessage?: string | null;
  ghostReactionsActive?: boolean;
  isFavorite?: boolean;
  onToggleFavorite?: () => void;
}

export default function TVPlayerView({ socket, activeChannel, channels = [], onSelectChannel, onClose, maximized = true, onMinimize, onMaximize, onBeepixEarned, systemConfig, toastMessage, ghostReactionsActive, isFavorite = false, onToggleFavorite }: TVPlayerViewProps) {
  const [activeAlert, setActiveAlert] = useState<TVAlert | null>(null);
  const [chatInvite, setChatInvite] = useState<{ sender: string, text: string } | null>(null);
  const [reactions, setReactions] = useState<Reaction[]>([]);
  const [reactionCounts, setReactionCounts] = useState<ReactionCount[]>([]);
  const [scores, setScores] = useState<ScorePopup[]>([]);
  const [isUIHide, setIsUIHide] = useState(false);
  const [showVote, setShowVote] = useState(false);
  const [votePoll, setVotePoll] = useState<{ id: string; question: string; options: string[]; tally: number[]; open: boolean } | null>(null);
  const [voteQuestion, setVoteQuestion] = useState('');
  const [voteOptionsText, setVoteOptionsText] = useState('');
  const [showShare, setShowShare] = useState(false);
  const [controlIndex, setControlIndex] = useState(0);
  const [playerError, setPlayerError] = useState<string | null>(null);
  const [showChat, setShowChat] = useState(false);
  const [showMiniEPG, setShowMiniEPG] = useState(false);
  const [epgIndex, setEpgIndex] = useState(0);
  const [chatInput, setChatInput] = useState('');
  const [chatMessages, setChatMessages] = useState<{ id: string; from: 'tv' | 'mobile'; text: string; ts: number }[]>([]);
  interface ActiveAdItem {
    id: string;
    campaignId: string;
    advertiserId: string;
    layout: string;
    adUrl: string;
    targetUrl?: string;
    layoutDef?: {
      adContainerCss: Record<string, string>;
      videoCss: Record<string, string>;
      name?: string;
    };
  }
  const [activeAds, setActiveAds] = useState<ActiveAdItem[]>([]);
  const chatEndRef = useRef<HTMLDivElement>(null);
  const videoControlRef = useRef<HTMLVideoElement | null>(null);
  const [volumeFeedback, setVolumeFeedback] = useState<{ visible: boolean; level: number; muted: boolean }>({ visible: false, level: 100, muted: false });
  
  const handleShareClick = () => {
    socket.emit('tv_trigger_share_text', {
      title: `Assista ${activeChannel.name} comigo no BeepApp!`,
      url: `https://beepapp.com.br/channel/${activeChannel.id}`
    });
    // Assuming a triggerAlert helper or equivalent mechanism exists
    setActiveAlert({ title: 'Pronto!', message: 'Olhe o seu celular para compartilhar o canal com seus contatos.', type: 'alert' });
    setTimeout(() => setActiveAlert(null), 5000);
  };

  const handleMomentosClick = () => {
    const captureAndSend = () => {
      // Tenta capturar o frame atual do vídeo
      const video = videoControlRef.current || document.querySelector('video');
      const canvas = document.createElement('canvas');
      const W = 640, H = 360;
      canvas.width = W;
      canvas.height = H;
      const ctx = canvas.getContext('2d');
      if (!ctx) return sendFallback();

      let captureSucceeded = false;
      if (video && video.readyState >= 2) {
        try {
          ctx.drawImage(video, 0, 0, W, H);
          // Verifica se o canvas não está preto (soma de pixels)
          const imgData = ctx.getImageData(0, 0, 10, 10);
          const sum = imgData.data.reduce((a, b) => a + b, 0);
          if (sum > 50) captureSucceeded = true;
        } catch (e) {
          captureSucceeded = false;
        }
      }

      if (!captureSucceeded) {
        // Fallback visual rico: gradiente + nome do canal
        const gradient = ctx.createLinearGradient(0, 0, W, H);
        gradient.addColorStop(0, '#0f0f1a');
        gradient.addColorStop(1, '#1a0f2e');
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, W, H);
        // Grade de linhas decorativas
        ctx.strokeStyle = 'rgba(255, 204, 0, 0.07)';
        ctx.lineWidth = 1;
        for (let x = 0; x < W; x += 40) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
        for (let y = 0; y < H; y += 40) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
        // Ícone BeepApp
        ctx.fillStyle = '#ffcc00';
        ctx.font = 'bold 48px Arial';
        ctx.textAlign = 'center';
        ctx.fillText('🐝', W / 2, H / 2 - 30);
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 22px Arial';
        ctx.fillText('BeepApp · Ao Vivo', W / 2, H / 2 + 10);
        ctx.fillStyle = '#ffcc00';
        ctx.font = 'bold 18px Arial';
        ctx.fillText(activeChannel.name, W / 2, H / 2 + 40);
        ctx.fillStyle = 'rgba(255,255,255,0.4)';
        ctx.font = '13px Arial';
        ctx.fillText(new Date().toLocaleString('pt-BR'), W / 2, H - 16);
        ctx.textAlign = 'left';
      } else {
        // Sobrepõe watermark no frame real
        ctx.fillStyle = 'rgba(0,0,0,0.55)';
        ctx.fillRect(0, H - 44, W, 44);
        ctx.fillStyle = '#ffcc00';
        ctx.font = 'bold 15px Arial';
        ctx.fillText(`🐝 BeepApp · ${activeChannel.name}`, 14, H - 14);
        ctx.fillStyle = 'rgba(255,255,255,0.6)';
        ctx.font = '12px Arial';
        ctx.textAlign = 'right';
        ctx.fillText(new Date().toLocaleTimeString('pt-BR'), W - 14, H - 14);
        ctx.textAlign = 'left';
      }

      const dataUrl = canvas.toDataURL('image/jpeg', 0.7);
      socket.emit('tv_trigger_share_image', {
        imageBase64: dataUrl,
        channelName: activeChannel.name
      });
    };

    const sendFallback = () => {
      socket.emit('tv_trigger_share_image', {
        fallbackLogo: activeChannel.logo,
        channelName: activeChannel.name
      });
    };

    try { captureAndSend(); } catch (e) { sendFallback(); }

    setActiveAlert({ title: '📸 Momento Capturado!', message: 'Abra o seu celular para ver e compartilhar.', type: 'alert' });
    setTimeout(() => setActiveAlert(null), 4000);
  };
  
  const uiTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const volumeFeedbackTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  
  // Magic Mouse trackpad cursor
  const cursorRef = useRef<HTMLDivElement>(null);
  const cursorPos = useRef({ x: 960, y: 540 }); // centro em 1080p

  useEffect(() => {
    socket.emit('tv_channel_changed', { channelName: activeChannel.name });
    setPlayerError(null);

    socket.on('tv_alert', (data: TVAlert) => {
      setActiveAlert(data);
      setTimeout(() => setActiveAlert(null), 15000);
    });

    socket.on('tv_reaction', (emoji: string) => {
      const id = Math.random().toString(36).substring(7);
      const xPos = Math.random() * 80 + 10;
      setReactions(prev => [...prev, { id, emoji, xPos }]);
      setTimeout(() => { setReactions(prev => prev.filter(r => r.id !== id)); }, 3000);

      // Contador acumulado por emoji (janela de 4s).
      const now = Date.now();
      setReactionCounts(prev => {
        const existing = prev.find(r => r.emoji === emoji);
        if (existing) {
          return prev.map(r => r.emoji === emoji ? { ...r, count: r.count + 1, lastAt: now } : r);
        }
        return [...prev, { emoji, count: 1, lastAt: now }];
      });
    });

    socket.on('tv_score', (data: { amount: number }) => {
      const id = Math.random().toString(36).substring(7);
      const amount = data.amount ?? 10;
      setScores(prev => [...prev, { id, amount }]);
      setTimeout(() => { setScores(prev => prev.filter(s => s.id !== id)); }, 5000);
      // Gamificação ao vivo: atualiza o saldo Beepix compartilhado.
      onBeepixEarned?.(amount);
    });

    socket.on('chat_message', (msg: { id: string; from: 'tv' | 'mobile'; text: string; ts: number }) => {
      if (!msg || !msg.text) return;
      setChatMessages(prev => {
        // Se o chat está fechado e a mensagem veio do mobile, aciona o invite.
        if (!showChat && msg.from === 'mobile') {
          setChatInvite({ sender: 'Celular pareado', text: msg.text });
          setTimeout(() => setChatInvite(null), 10000); // 10s para decidir
        }
        return [...prev, msg].slice(-50);
      });
    });

    // Controle remoto do vídeo vindo do celular (play/pause/volup/voldown/mute).
    socket.on('tv_control', (cmd: { action?: string }) => {
      const v = videoControlRef.current || document.querySelector('video');
      const action = cmd?.action;
      if (!v) {
        return;
      }
      resetUITimeout();
      try {
        const showVol = (level: number, muted: boolean) => {
          setVolumeFeedback({ visible: true, level, muted });
          setTimeout(() => setVolumeFeedback(prev => ({ ...prev, visible: false })), 3000);
        };
        if (action === 'play') { v.play().catch(() => {}); }
        else if (action === 'pause') { v.pause(); }
        else if (action === 'volup') { v.volume = Math.min(1, v.volume + 0.1); showVol(Math.round(v.volume*100), v.muted); }
        else if (action === 'voldown') { v.volume = Math.max(0, v.volume - 0.1); showVol(Math.round(v.volume*100), v.muted); }
        else if (action === 'mute') { v.muted = !v.muted; showVol(Math.round(v.volume*100), v.muted); }
      } catch (e) {}
    });

    // Resultados de votação (TV ou celular votou).
    socket.on('vote_results', (poll: { id: string; question: string; options: string[]; tally: number[]; open: boolean }) => {
      setVotePoll(poll);
    });

    // Início de votação disparado remotamente (Dashboard)
    socket.on('tv_poll_start', (data: any) => {
      const opts = Array.isArray(data.candidates) ? data.candidates.map((c: any) => c.nome) : [];
      if (opts.length < 2) return;
      const poll = { 
        id: data.pollId || Date.now().toString(36), 
        question: data.title || 'Votação', 
        options: opts, 
        tally: opts.map(() => 0), 
        open: true 
      };
      setVotePoll(poll);
      setShowVote(true);
      socket.emit('vote_start', { question: poll.question, options: poll.options });
    });

    // D-Pad virtual do celular:
    const onRemoteKey = (data: { key?: string; keyCode?: number }) => {
      const key = data?.key;
      if (!key) return;
      resetUITimeout();
      
      const idx = channels.findIndex(c => c.id === activeChannel.id);
      if (key === 'ArrowUp') {
        if (idx > 0 && onSelectChannel) onSelectChannel(channels[idx - 1]);
      } else if (key === 'ArrowDown') {
        if (idx !== -1 && idx < channels.length - 1 && onSelectChannel) onSelectChannel(channels[idx + 1]);
      } else if (key === 'Enter') {
        setIsUIHide(prev => !prev);
      } else {
        const event = new KeyboardEvent('keydown', { key, keyCode: data?.keyCode || 0, bubbles: true, cancelable: true });
        document.dispatchEvent(event);
      }
    };
    socket.on('tv_keypress', onRemoteKey);

    // Sistema de anúncios in-stream dinâmicos (suporte a múltiplos slots simultâneos)
    socket.on('active_ads_update', (ads: ActiveAdItem[]) => {
      setActiveAds(Array.isArray(ads) ? ads : []);
    });

    socket.on('tv_ad_start', (data: any) => {
      if (data?.activeAds) {
        setActiveAds(data.activeAds);
      } else if (data) {
        setActiveAds(prev => {
          const filtered = prev.filter(a => a.layout !== data.layout && a.campaignId !== data.campaignId);
          return [...filtered, data];
        });
      }
    });

    socket.on('tv_ad_end', (data: any) => {
      if (data?.campaignId) {
        setActiveAds(prev => prev.filter(a => a.campaignId !== data.campaignId));
      } else if (data?.advertiserId) {
        setActiveAds(prev => prev.filter(a => a.advertiserId !== data.advertiserId));
      } else {
        setActiveAds([]);
      }
    });

    socket.emit('get_active_ads');

    // Magic Mouse do celular
    socket.on('tv_mouse', (data: { dx: number; dy: number }) => {
      if (!cursorRef.current) return;
      const mult = 2.0; // Sensibilidade
      cursorPos.current.x = Math.max(0, Math.min(window.innerWidth, cursorPos.current.x + (data.dx * mult)));
      cursorPos.current.y = Math.max(0, Math.min(window.innerHeight, cursorPos.current.y + (data.dy * mult)));
      cursorRef.current.style.transform = `translate(${cursorPos.current.x}px, ${cursorPos.current.y}px)`;
      cursorRef.current.style.opacity = '1';
      window.dispatchEvent(new MouseEvent('mousemove'));
    });

    socket.on('tv_mouse_click', () => {
      const el = document.elementFromPoint(cursorPos.current.x, cursorPos.current.y);
      if (el && el instanceof HTMLElement) {
        el.click();
        if (cursorRef.current) {
          cursorRef.current.style.transform = `translate(${cursorPos.current.x}px, ${cursorPos.current.y}px) scale(0.8)`;
          setTimeout(() => {
            if (cursorRef.current) cursorRef.current.style.transform = `translate(${cursorPos.current.x}px, ${cursorPos.current.y}px) scale(1)`;
          }, 150);
        }
      }
    });

    // Cleanup total
    return () => {
      socket.off('tv_alert');
      socket.off('tv_reaction');
      socket.off('tv_score');
      socket.off('chat_message');
      socket.off('tv_control');
      socket.off('vote_results');
      socket.off('tv_poll_start');
      socket.off('tv_keypress');
      socket.off('active_ads_update');
      socket.off('tv_ad_start');
      socket.off('tv_ad_end');
      socket.off('tv_mouse');
      socket.off('tv_mouse_click');
    };
  }, [socket, activeChannel, channels, onSelectChannel]);

  // Point Drop Randomizer
  useEffect(() => {
    const minDelay = 60000; // 1 minuto
    const maxDelay = 180000; // 3 minutos
    
    let timerId: ReturnType<typeof setTimeout>;

    const scheduleNextDrop = () => {
      const delay = Math.floor(Math.random() * (maxDelay - minDelay + 1)) + minDelay;
      timerId = setTimeout(() => {
        const points = Math.floor(Math.random() * 41) + 10; // 10 a 50 pontos
        socket.emit('tv_score', { amount: points });
        scheduleNextDrop();
      }, delay);
    };

    scheduleNextDrop();

    return () => clearTimeout(timerId);
  }, [socket]);

  // Auto-scroll do chat para a última mensagem.
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatMessages]);
  useEffect(() => {
    const t = setInterval(() => {
      const cutoff = Date.now() - 4000;
      setReactionCounts(prev => (prev.some(r => r.lastAt < cutoff) ? prev.filter(r => r.lastAt >= cutoff) : prev));
    }, 1000);
    return () => clearInterval(t);
  }, []);

  const resetUITimeout = () => {
    setIsUIHide(false);
    if (uiTimeoutRef.current) clearTimeout(uiTimeoutRef.current);
    if (!showMiniEPG) {
      uiTimeoutRef.current = setTimeout(() => { setIsUIHide(true); }, 5000);
    }
  };

  // ═══ Controles de áudio/mídia do CONTROLE REMOTO REAL (Samsung, LG, Android) ═══
  const getVideo = useCallback((): HTMLVideoElement | null => {
    return videoControlRef.current || (document.querySelector('video') as HTMLVideoElement | null);
  }, []);

  const showVolFeedback = useCallback((level: number, muted: boolean) => {
    setVolumeFeedback({ visible: true, level, muted });
    if (volumeFeedbackTimerRef.current) clearTimeout(volumeFeedbackTimerRef.current);
    volumeFeedbackTimerRef.current = setTimeout(() => {
      setVolumeFeedback(prev => ({ ...prev, visible: false }));
    }, 2500);
  }, []);

  const changeVolume = useCallback((delta: number) => {
    const v = getVideo();
    if (!v) return;
    try {
      v.muted = false;
      const next = Math.min(1, Math.max(0, (v.volume ?? 1) + delta));
      v.volume = next;
      showVolFeedback(Math.round(next * 100), false);
    } catch { /* ignore */ }
  }, [getVideo, showVolFeedback]);

  const toggleMute = useCallback(() => {
    const v = getVideo();
    if (!v) return;
    try {
      v.muted = !v.muted;
      showVolFeedback(Math.round((v.volume ?? 1) * 100), v.muted);
    } catch { /* ignore */ }
  }, [getVideo, showVolFeedback]);

  const togglePlayPause = useCallback(() => {
    const v = getVideo();
    if (!v) return;
    try {
      if (v.paused) { v.play().catch(() => { }); }
      else { v.pause(); }
    } catch { /* ignore */ }
  }, [getVideo]);

  const handleMinimizeWithPiP = async () => {
    const v = videoControlRef.current || document.querySelector('video');
    if (v && document.pictureInPictureEnabled && document.pictureInPictureElement !== v) {
      try {
        await v.requestPictureInPicture();
      } catch (e) {
        console.warn('Falha ao tentar ativar PiP nativo', e);
      }
    }
    onMinimize?.();
  };

  const handleZap = useCallback((direction: 1 | -1) => {
    if (!channels.length || !onSelectChannel) return;
    const currentIndex = channels.findIndex(c => c.id === activeChannel.id);
    if (currentIndex === -1) return;
    let nextIndex = currentIndex + direction;
    if (nextIndex < 0) nextIndex = channels.length - 1;
    if (nextIndex >= channels.length) nextIndex = 0;
    onSelectChannel(channels[nextIndex]);
  }, [channels, activeChannel, onSelectChannel]);

  // ═══ CONTROLE REMOTO UNIVERSAL ═══
  // Uma única assinatura de keydown que entende Samsung (Return 10009),
  // LG (GoBack 461), Android TV (Back 4 / DPAD 19-22) e navegador.
  // Teclas de mídia (play/pause) e áudio (volume/mute) também funcionam.
  useTVRemoteHandler((key, e) => {
    // Nunca engole a digitação (chat, campos de texto).
    if (isTypingTarget(e)) return;

    resetUITimeout();

    // ---- Áudio (Samsung/LG/Android enviam códigos próprios) ----
    if (key === 'volumeUp') { e.preventDefault(); e.stopPropagation(); changeVolume(0.1); return; }
    if (key === 'volumeDown') { e.preventDefault(); e.stopPropagation(); changeVolume(-0.1); return; }
    if (key === 'mute') { e.preventDefault(); e.stopPropagation(); toggleMute(); return; }

    // ---- Mídia ----
    if (key === 'play' || key === 'playPause') { e.preventDefault(); togglePlayPause(); return; }
    if (key === 'pause') { e.preventDefault(); getVideo()?.pause(); return; }
    if (key === 'stop') { e.preventDefault(); getVideo()?.pause(); return; }

    // ---- Canais (Channel +/- do controle) ----
    if (key === 'channelUp') { e.preventDefault(); handleZap(1); return; }
    if (key === 'channelDown') { e.preventDefault(); handleZap(-1); return; }

    // ---- Voltar / sair (fecha a camada aberta antes de sair) ----
    if (key === 'back' || key === 'exit') {
      e.preventDefault();
      if (showChat) { setShowChat(false); return; }
      if (showVote) { setShowVote(false); return; }
      if (showShare) { setShowShare(false); return; }
      if (showMiniEPG) { setShowMiniEPG(false); return; }
      if (maximized) handleMinimizeWithPiP(); else onClose();
      return;
    }

    const isLeft = key === 'left';
    const isRight = key === 'right';
    const isEnter = key === 'ok';
    const isUp = key === 'up';
    const isDown = key === 'down';
    if (!isLeft && !isRight && !isEnter && !isUp && !isDown) return;
    e.preventDefault();

    // Zapping ou Mini EPG
    if (maximized && !showChat && !showVote && !showShare) {
      if (showMiniEPG) {
        if (isUp) setEpgIndex((i) => Math.max(0, i - 1));
        else if (isDown) setEpgIndex((i) => Math.min(channels.length - 1, i + 1));
        else if (isEnter) {
          if (channels[epgIndex]) onSelectChannel?.(channels[epgIndex]);
          setShowMiniEPG(false);
        }
        else if (isRight) {
          setShowMiniEPG(false);
          e.stopPropagation();
        }
        return;
      } else {
        // Zapping direto (Up/Down) sem UI aberta
        if (isUp) { handleZap(-1); return; }
        if (isDown) { handleZap(1); return; }
      }
    }

    // Navegação D-Pad na barra de controles (apenas em tela cheia).
    if (maximized && !showMiniEPG && !showChat && !showVote && !showShare) {
      const CONTROLS = 8; // Voltar, Canais, Compartilhar, Momentos, Pontos, Votação, Chat, Favoritar
      if (isLeft) { setControlIndex((i) => Math.max(0, i - 1)); return; }
      if (isRight) { setControlIndex((i) => Math.min(CONTROLS - 1, i + 1)); return; }
      if (isEnter) {
        if (controlIndex === 0) handleMinimizeWithPiP(); // Voltar is index 0
        else if (controlIndex === 1) {
          const idx = channels.findIndex(c => c.id === activeChannel.id);
          setEpgIndex(idx >= 0 ? idx : 0);
          setShowMiniEPG(true);
        }
        else if (controlIndex === 2) setShowShare(true);
        else if (controlIndex === 3) setShowShare(false); // momentos
        else if (controlIndex === 5) setShowVote(true);
        else if (controlIndex === 6) setShowChat((s) => !s);
        else if (controlIndex === 7) onToggleFavorite?.();
        return;
      }
    }
  });

  // Esconde a UI automaticamente quando o player está em tela cheia.
  useEffect(() => {
    resetUITimeout();
    return () => {
      if (uiTimeoutRef.current) clearTimeout(uiTimeoutRef.current);
      if (volumeFeedbackTimerRef.current) clearTimeout(volumeFeedbackTimerRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [maximized, activeChannel]);

  // ---- Dynamic layout via activeAds from server ----
  const mainResizingAd = activeAds.find(a => a.layoutDef?.videoCss && a.layoutDef.videoCss.width && a.layoutDef.videoCss.width !== '100%');
  const videoInlineStyle: React.CSSProperties = mainResizingAd?.layoutDef?.videoCss
    ? Object.fromEntries(Object.entries(mainResizingAd.layoutDef.videoCss).filter(([, v]) => v !== 'none'))
    : {};
  const videoPositionClass = mainResizingAd ? 'absolute z-0 transition-all duration-700' : 'absolute z-0 inset-0 w-full h-full';

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#0a0a0c] text-white select-none">
      {/* Magic Mouse Cursor Overlay */}
      <div 
        ref={cursorRef} 
        className="absolute top-0 left-0 z-[9999] pointer-events-none"
        style={{ opacity: 0, transition: 'transform 0.05s linear', willChange: 'transform' }}
      >
        <div className="w-6 h-6 flex items-center justify-center relative">
          <div className="w-2 h-2 bg-[#ffcc00] rounded-full shadow-[0_0_10px_rgba(0,0,0,0.8)] border border-black z-10" />
          {/* Anel estático (o animate-ping continuava rodando em GPU mesmo com o
              cursor invisível, gerando carga constante na Smart TV) */}
          <div className="absolute inset-0 border-2 border-white/40 rounded-full" />
        </div>
      </div>

      {/* Banner de Mensagem remota (Toast) do Super Admin */}
      {toastMessage && (
        <div className="absolute top-8 left-1/2 -translate-x-1/2 z-[99999] bg-gradient-to-r from-yellow-400 via-amber-400 to-yellow-500 text-black font-black text-xl px-8 py-4 rounded-2xl shadow-[0_0_50px_rgba(255,204,0,0.9)] border-2 border-white flex items-center gap-4 animate-bounce">
          <span className="text-3xl">📢</span>
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Player de Vídeo — muda de tamanho se algum anúncio definir videoCss (ex: L-Bar) */}
      <div
        className={videoPositionClass}
        style={mainResizingAd ? { transition: 'all 0.7s cubic-bezier(0.25,1,0.5,1)', ...videoInlineStyle } : {}}
      >
        <TVPlayer 
          url={activeChannel.url} 
          onError={setPlayerError} 
          videoRefExport={videoControlRef}
          debugLogEnabled={systemConfig?.debugLogEnabled}
          matrixMode={systemConfig?.secretFeatures?.matrixMode}
          turboLatency={systemConfig?.secretFeatures?.turboLatency}
        />
      </div>

      {/* Sombra para legibilidade */}
      <div className={`absolute inset-0 z-10 bg-gradient-to-t from-black/80 via-transparent to-black/40 transition-opacity duration-700 pointer-events-none ${isUIHide && maximized ? 'opacity-0' : 'opacity-100'}`} />

      {/* Volume Feedback */}
      {volumeFeedback.visible && (
        <div className="absolute top-10 right-10 z-[60] flex items-center gap-3 bg-black/80 backdrop-blur-md px-6 py-4 rounded-3xl border border-white/20 shadow-2xl animate-fade-in-down">
          {volumeFeedback.muted ? <VolumeX size={32} color="#ffcc00" /> : <Volume2 size={32} color="#ffcc00" />}
          <div className="w-32 h-3 bg-white/20 rounded-full overflow-hidden">
            <div className="h-full bg-gradient-to-r from-[#ffcc00] to-[#ff9d00] transition-all duration-300" style={{ width: `${volumeFeedback.muted ? 0 : volumeFeedback.level}%` }} />
          </div>
          <span className="text-white font-black text-xl ml-2">{volumeFeedback.muted ? 'Mudo' : `${volumeFeedback.level}%`}</span>
        </div>
      )}

      {/* Cursor Virtual (o Magic Mouse do celular controla o cursorRef do topo) */}

      {/* Aviso de erro de reprodução */}
      {playerError && (
        <div className="absolute inset-0 z-[60] flex items-center justify-center bg-black/95 pointer-events-auto">
          <div className="text-center px-8 max-w-lg glass-strong border border-red-500/30 p-10 rounded-3xl shadow-[0_30px_80px_rgba(0,0,0,0.6)]">
            <div className="w-20 h-20 mx-auto mb-6 rounded-full bg-red-500/15 border border-red-500/40 flex items-center justify-center text-4xl animate-pulse">⚠️</div>
            <h3 className="text-white font-black text-3xl mb-2">Canal Indisponível</h3>
            <p className="text-white/80 text-lg mb-8 leading-relaxed">{playerError}</p>
            <button 
              autoFocus
              onClick={() => { if (maximized) handleMinimizeWithPiP(); else onClose(); }}
              className="bg-gradient-to-r from-[#ffcc00] to-[#ff9d00] hover:from-[#ffd700] hover:to-[#ffb300] text-black font-black text-lg py-4 px-10 rounded-full transition-all hover:scale-105 shadow-[0_10px_30px_rgba(255,204,0,0.4)] premium-focus-soft"
            >
              Voltar para o BeepTV
            </button>
          </div>
        </div>
      )}

      {/* Reações animadas (sempre visíveis) */}
      <div className="absolute inset-0 z-50 pointer-events-none">
        {reactions.map((reaction) => (
          <div
            key={reaction.id}
            className="absolute bottom-0 text-6xl"
            style={{
              left: `${reaction.xPos}%`,
              animation: `flyUp 3s cubic-bezier(0.2, 0.8, 0.2, 1) forwards`,
            }}
          >
            {reaction.emoji}
          </div>
        ))}
      </div>

      {/* Contadores acumulados (topo central, sempre visíveis) */}
      <div className="absolute top-4 left-1/2 -translate-x-1/2 z-50 flex gap-3 pointer-events-none">
        {reactionCounts.map((r) => (
          <div
            key={r.emoji}
            className="flex items-center gap-2 bg-black/60 backdrop-blur-md border border-white/10 rounded-full px-4 py-2 animate-[fadeIn_.3s_ease]"
          >
            <span className="text-3xl leading-none">{r.emoji}</span>
            <span className="text-white font-black text-xl">x{r.count}</span>
          </div>
        ))}
      </div>

      {/* Pontuação animada (+X pontos) */}
      <div className="absolute inset-0 z-50 pointer-events-none flex items-start justify-center pt-24">
        {scores.map((s) => (
          <div key={s.id} className="absolute text-4xl font-black text-gradient-gold drop-shadow-[0_0_20px_rgba(255,204,0,0.6)]"
            style={{ animation: `scorePop 5s ease-out forwards` }}>
            +{s.amount} Beepix ⚡
          </div>
        ))}
      </div>

      {/* Alertas */}
      {activeAlert && (
        <div className="absolute top-12 right-12 z-50 w-96 glass-strong border border-[#ffcc00]/50 rounded-3xl p-6 shadow-[0_24px_60px_rgba(0,0,0,0.6)] animate-fade-in pointer-events-none">
          <div className="flex items-center gap-4 mb-4">
            <div className="w-12 h-12 bg-gradient-to-br from-[#ffcc00] to-[#ff9d00] rounded-xl flex items-center justify-center animate-bounce shadow-[0_0_20px_rgba(255,204,0,0.5)]">
              <img src={beepIcon} alt="Beep" className="w-10 h-10 object-contain" />
            </div>
            <h3 className="text-white font-black text-xl leading-tight">{activeAlert.title}</h3>
          </div>
          <p className="text-white/70 text-base leading-relaxed">{activeAlert.message}</p>
        </div>
      )}

      {/* Alerta interativo de Chat */}
      {chatInvite && (
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-[70] w-full max-w-md bg-black/90 backdrop-blur-xl border-2 border-[#ffcc00] rounded-3xl p-8 shadow-[0_30px_80px_rgba(0,0,0,0.8)] animate-fade-in-up flex flex-col items-center text-center">
          <div className="w-16 h-16 bg-gradient-to-br from-[#ffcc00] to-[#ff9d00] rounded-full flex items-center justify-center mb-6 shadow-[0_0_30px_rgba(255,204,0,0.5)]">
            <MessageCircle size={32} color="#000" />
          </div>
          <h3 className="text-white font-black text-2xl mb-2">Nova Mensagem!</h3>
          <p className="text-[#ffcc00] font-bold text-lg mb-2">{chatInvite.sender}</p>
          <p className="text-white/80 text-base italic mb-8">"{chatInvite.text}"</p>
          <div className="flex gap-4 w-full">
            <button 
              autoFocus
              onClick={() => { setShowChat(true); setChatInvite(null); }}
              className="flex-1 bg-gradient-to-r from-[#ffcc00] to-[#ff9d00] text-black font-black py-4 rounded-xl shadow-[0_10px_20px_rgba(255,204,0,0.3)] transition hover:scale-105 premium-focus-soft"
            >
              Abrir Chat
            </button>
            <button 
              onClick={() => setChatInvite(null)}
              className="flex-1 bg-white/10 text-white font-bold py-4 rounded-xl transition hover:bg-white/20 premium-focus-soft"
            >
              Ignorar
            </button>
          </div>
        </div>
      )}

      {/* Barra de controles (fullscreen) */}
      {maximized && (
        <div className={`absolute bottom-0 left-0 right-0 z-50 flex items-center gap-4 px-12 py-6 bg-gradient-to-t from-black/95 via-black/70 to-transparent transition-opacity duration-700 pointer-events-auto ${isUIHide && !showMiniEPG ? 'opacity-0 pointer-events-none' : 'opacity-100'}`}>
          <button aria-label="Voltar" onClick={(e) => { e.stopPropagation(); handleMinimizeWithPiP(); }} className={`flex items-center gap-2 bg-gradient-to-r from-[#ffcc00] to-[#ff9d00] hover:from-[#ffd700] hover:to-[#ffb300] rounded-full px-5 py-3 transition shadow-[0_8px_24px_rgba(255,204,0,0.4)] ${controlIndex === 0 ? 'ring-4 ring-white scale-105' : ''}`}>
            <Minimize2 size={22} color="#000" /><span className="text-black font-black">Voltar</span>
          </button>
          <div className="w-2" />
          <button aria-label="Canais" onClick={(e) => {
            e.stopPropagation();
            const idx = channels.findIndex(c => c.id === activeChannel.id);
            setEpgIndex(idx >= 0 ? idx : 0);
            setShowMiniEPG(true);
          }} className={`flex items-center gap-2 bg-white/10 hover:bg-white/20 rounded-full px-4 py-3 transition ${controlIndex === 1 ? 'premium-focus scale-105' : ''}`}>
            <Menu size={22} color="#fff" /><span className="text-white font-bold">Canais</span>
          </button>
          <button aria-label="Compartilhar canal" onClick={(e) => { e.stopPropagation(); handleShareClick(); }} className={`flex items-center gap-2 bg-white/10 hover:bg-white/20 rounded-full px-4 py-3 transition ${controlIndex === 2 ? 'premium-focus scale-105' : ''}`}>
            <Share2 size={22} color="#fff" /><span className="text-white font-bold">Compartilhar</span>
          </button>
          <button aria-label="Momentos" onClick={(e) => { e.stopPropagation(); handleMomentosClick(); }} className={`flex items-center gap-2 bg-white/10 hover:bg-white/20 rounded-full px-4 py-3 transition ${controlIndex === 3 ? 'premium-focus scale-105' : ''}`}>
            <Sparkles size={22} color="#fff" /><span className="text-white font-bold">Momentos</span>
          </button>
          <button aria-label="Pontos" className={`flex items-center gap-2 bg-white/10 hover:bg-white/20 rounded-full px-4 py-3 transition ${controlIndex === 4 ? 'premium-focus scale-105' : ''}`}>
            <Trophy size={22} color="#ffcc00" /><span className="text-[#ffcc00] font-bold">Pontos</span>
          </button>
          <button aria-label="Votação" onClick={(e) => { e.stopPropagation(); setShowVote(true); }} className={`flex items-center gap-2 bg-white/10 hover:bg-white/20 rounded-full px-4 py-3 transition ${controlIndex === 5 ? 'premium-focus scale-105' : ''}`}>
            <Vote size={22} color="#fff" /><span className="text-white font-bold">Votação</span>
          </button>
          <button aria-label="Chat" onClick={(e) => { e.stopPropagation(); setShowChat((s) => !s); }} className={`flex items-center gap-2 bg-white/10 hover:bg-white/20 rounded-full px-4 py-3 transition ${controlIndex === 6 ? 'premium-focus scale-105' : ''}`}>
            <MessageCircle size={22} color="#fff" /><span className="text-white font-bold">Chat</span>
            {chatMessages.length > 0 && <span className="ml-1 bg-[#ffcc00] text-black text-xs font-black rounded-full px-2 py-0.5">{chatMessages.length}</span>}
          </button>
          <button
            aria-label={isFavorite ? 'Remover dos favoritos' : 'Adicionar aos favoritos'}
            onClick={(e) => { e.stopPropagation(); onToggleFavorite?.(); }}
            className={`flex items-center gap-2 rounded-full px-4 py-3 transition ${controlIndex === 7 ? 'premium-focus scale-105' : ''} ${isFavorite ? 'bg-gradient-to-br from-[#ffcc00] to-[#ff9d00] text-black shadow-[0_0_18px_rgba(255,204,0,0.5)]' : 'bg-white/10 hover:bg-white/20'}`}
          >
            <Star size={22} fill={isFavorite ? 'currentColor' : 'none'} color={isFavorite ? '#000' : '#fff'} />
            <span className={isFavorite ? 'text-black font-bold' : 'text-white font-bold'}>{isFavorite ? 'Favoritado' : 'Favoritar'}</span>
          </button>

          <div className="flex-1" />

          <div className="flex items-center gap-3 bg-black/60 backdrop-blur-md border border-white/10 rounded-full px-6 py-3 pointer-events-none">
            <Activity size={20} className="text-[#ffcc00] animate-pulse" />
            <span className="text-[#ffcc00] font-black text-lg tracking-widest">BEEP</span>
          </div>
        </div>
      )}

      {/* Controles do modo PiP: maximizar e fechar (encerra a reprodução) */}
      {!maximized && (
        <div className="absolute top-2 right-2 z-[100] flex items-center gap-2 pointer-events-auto">
          <button
            aria-label="Fechar"
            title="Fechar"
            onClick={(e) => { e.stopPropagation(); onClose(); }}
            className="bg-black/70 hover:bg-red-500/90 backdrop-blur-sm rounded-full p-2 transition-colors border border-white/20 hover:border-red-400/60 shadow-lg pointer-events-auto"
          >
            <X size={18} color="#fff" />
          </button>
          <button
            aria-label="Maximizar"
            title="Maximizar"
            onClick={(e) => { e.stopPropagation(); onMaximize?.(); }}
            className="bg-[#ffcc00] hover:bg-[#ffd700] rounded-full p-2 transition-colors shadow-lg pointer-events-auto"
          >
            <Maximize2 size={18} color="#000" />
          </button>
        </div>
      )}

      {/* Mini EPG Suspenso */}
      {showMiniEPG && (
        <>
          <div className="absolute inset-0 z-[54]" onClick={(e) => { e.stopPropagation(); setShowMiniEPG(false); }} />
          <div className="absolute top-0 left-0 h-full w-[450px] z-[55] glass-strong border-r border-white/10 flex flex-col pointer-events-auto cursor-default" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between px-8 py-6 border-b border-white/10">
              <div className="flex items-center gap-4">
                <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-[#ffcc00] to-[#ff9d00] flex items-center justify-center shadow-[0_0_18px_rgba(255,204,0,0.5)]">
                  <Menu size={22} color="#000" />
                </div>
                <span className="text-white font-black text-2xl tracking-wide">Canais</span>
              </div>
              <button onClick={(e) => { e.stopPropagation(); setShowMiniEPG(false); }} className="w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center transition cursor-pointer">
                <X size={20} color="#fff" />
              </button>
            </div>
          <div className="flex-1 overflow-y-auto px-6 pb-6 flex flex-col gap-2 custom-scrollbar">
            {/* Janela de renderização: só desenha os canais próximos do foco.
                Listas com centenas de canais travavam a Samsung/LG ao abrir o EPG. */}
            {(() => {
              const start = Math.max(0, Math.min(epgIndex - 12, channels.length - 36));
              return channels.slice(start, start + 36).map((ch, localIdx) => {
              const i = start + localIdx;
              const isActive = ch.id === activeChannel.id;
              const isFocused = epgIndex === i;
              return (
                <button
                  key={ch.id}
                  ref={isFocused ? (el) => { el?.scrollIntoView({ block: 'nearest' }); } : undefined}
                  onClick={() => { onSelectChannel?.(ch); setShowMiniEPG(false); }}
                  onMouseEnter={() => setEpgIndex(i)}
                  className={`flex items-center gap-4 p-3 rounded-2xl transition-all duration-200 text-left border ${isFocused ? 'premium-focus scale-105 bg-white/10 border-transparent z-10' : 'bg-transparent border-transparent hover:bg-white/5 opacity-70'} ${isActive ? 'bg-white/5 border-white/10 opacity-100' : ''}`}
                >
                  <img
                    src={ch.logo || beepIcon}
                    onError={(e) => { e.currentTarget.src = beepIcon; }}
                    className="w-20 h-14 object-contain bg-black rounded-xl p-1 shrink-0 shadow-lg"
                    alt={ch.name}
                  />
                  <div className="flex flex-col flex-1 overflow-hidden">
                    <span className={`font-bold text-lg truncate ${isActive ? 'text-[#ffcc00]' : 'text-white'}`}>{ch.name}</span>
                    <span className="text-xs text-white/50">{ch.group}</span>
                  </div>
                  {isActive && <Activity size={16} className="text-[#ffcc00] animate-pulse shrink-0 mr-2" />}
                </button>
              );
              });
            })()}
          </div>
        </div>
        </>
      )}

      {/* Painel Chat ao vivo (lado direito) */}
      {showChat && (
        <div className="absolute bottom-28 right-8 h-[500px] max-h-[60vh] w-80 z-[55] glass-strong border border-white/10 rounded-3xl flex flex-col pointer-events-auto shadow-[0_20px_60px_rgba(0,0,0,0.6)]">
          <div className="flex items-center gap-2 px-5 py-4 border-b border-white/10">
            <div className="w-9 h-9 rounded-full bg-gradient-to-br from-[#ffcc00] to-[#ff9d00] flex items-center justify-center shadow-[0_0_12px_rgba(255,204,0,0.4)]">
              <MessageCircle size={16} color="#000" />
            </div>
            <span className="text-white font-black text-lg">Chat</span>
            <button aria-label="Fechar chat" onClick={() => setShowChat(false)} className="ml-auto text-white/60 hover:text-white text-xl transition">✕</button>
          </div>
          <div className="flex-1 overflow-y-auto px-4 py-4 flex flex-col gap-3 custom-scrollbar">
            {chatMessages.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-full text-center opacity-40">
                <MessageCircle size={32} className="mb-2" />
                <p className="text-sm leading-relaxed">Converse pelo celular.</p>
              </div>
            ) : (
              chatMessages.map((m) => (
                <div key={m.id} className={`max-w-[90%] rounded-2xl px-4 py-2 shadow-lg ${m.from === 'tv' ? 'self-end bg-gradient-to-br from-[#ffcc00] to-[#ff9d00] text-black rounded-tr-sm' : 'self-start bg-white/10 text-white border border-white/10 rounded-tl-sm'}`}>
                  <span className="text-[10px] opacity-60 block mb-0.5">{m.from === 'tv' ? 'TV' : 'Celular'}</span>
                  <span className="text-sm leading-snug break-words">{m.text}</span>
                </div>
              ))
            )}
            <div ref={chatEndRef} />
          </div>
          <form
            className="p-4 border-t border-white/10 flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              const text = chatInput.trim();
              if (!text) return;
              socket.emit('chat_message', { text });
              setChatInput('');
            }}
          >
            <input
              autoFocus
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder="Digite e OK para enviar..."
              className="flex-1 bg-white/10 rounded-xl px-4 py-3 text-white outline-none placeholder:text-white/30 border border-white/10 focus:border-[#ffcc00]/50 transition"
            />
            <button type="submit" aria-label="Enviar" className="bg-gradient-to-br from-[#ffcc00] to-[#ff9d00] rounded-xl px-4 py-3 shadow-[0_6px_18px_rgba(255,204,0,0.4)]">
              <Send size={18} color="#000" />
            </button>
          </form>
        </div>
      )}

      {/* Painel Votação */}
      {showVote && (
        <div className="absolute inset-0 z-[60] flex items-center justify-center bg-black/70 backdrop-blur-sm pointer-events-auto" onClick={() => setShowVote(false)}>
          <div className="w-[680px] max-w-[92vw] glass-strong border border-white/10 rounded-3xl p-8 shadow-[0_30px_80px_rgba(0,0,0,0.6)]" onClick={(e) => e.stopPropagation()}>
            {!votePoll ? (
              <>
                <div className="flex items-center gap-3 mb-5">
                  <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-[#ffcc00] to-[#ff9d00] flex items-center justify-center shadow-[0_0_18px_rgba(255,204,0,0.5)]">
                    <Vote size={22} color="#000" />
                  </div>
                  <span className="text-white font-black text-2xl">Nova Votação</span>
                </div>
                <input
                  value={voteQuestion}
                  onChange={(e) => setVoteQuestion(e.target.value)}
                  placeholder="Pergunta (ex: Qual o melhor momento?)"
                  className="w-full bg-white/10 rounded-xl px-4 py-3 text-white outline-none placeholder:text-white/30 mb-3 border border-white/10 focus:border-[#ffcc00]/50 transition"
                />
                <input
                  value={voteOptionsText}
                  onChange={(e) => setVoteOptionsText(e.target.value)}
                  placeholder="Opções separadas por vírgula (ex: Gol, Defesa, Comemoração)"
                  className="w-full bg-white/10 rounded-xl px-4 py-3 text-white outline-none placeholder:text-white/30 mb-5 border border-white/10 focus:border-[#ffcc00]/50 transition"
                />
                <div className="flex gap-3 justify-end">
                  <button onClick={() => setShowVote(false)} className="bg-white/10 hover:bg-white/20 rounded-xl px-5 py-3 text-white font-bold transition">Cancelar</button>
                  <button
                    onClick={() => {
                      const opts = voteOptionsText.split(',').map((o) => o.trim()).filter(Boolean);
                      if (!voteQuestion.trim() || opts.length < 2) return;
                      const poll = { id: Date.now().toString(36), question: voteQuestion.trim(), options: opts, tally: opts.map(() => 0), open: true };
                      setVotePoll(poll);
                      socket.emit('vote_start', { question: poll.question, options: poll.options });
                    }}
                    className="bg-gradient-to-r from-[#ffcc00] to-[#ff9d00] hover:from-[#ffd700] hover:to-[#ffb300] rounded-xl px-5 py-3 text-black font-black transition shadow-[0_8px_24px_rgba(255,204,0,0.4)]"
                  >Iniciar</button>
                </div>
              </>
            ) : (
              <>
                <div className="flex items-center gap-3 mb-2">
                  <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-[#ffcc00] to-[#ff9d00] flex items-center justify-center shadow-[0_0_18px_rgba(255,204,0,0.5)]">
                    <Vote size={22} color="#000" />
                  </div>
                  <span className="text-white font-black text-2xl">{votePoll.question}</span>
                </div>
                <span className="text-white/50 text-xs uppercase tracking-wider">{votePoll.open ? 'Votação aberta — vote no celular' : 'Votação encerrada'}</span>
                <div className="mt-5 flex flex-col gap-3">
                  {votePoll.options.map((opt, i) => {
                    const total = votePoll.tally.reduce((a, b) => a + b, 0);
                    const pct = total > 0 ? Math.round((votePoll.tally[i] / total) * 100) : 0;
                    return (
                      <div key={i} className="bg-white/[0.05] border border-white/10 rounded-xl px-4 py-3">
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-white font-bold">{opt}</span>
                          <span className="text-gradient-gold font-black">{pct}% ({votePoll.tally[i]})</span>
                        </div>
                        <div className="h-2.5 bg-white/10 rounded-full overflow-hidden">
                          <div className="h-full bg-gradient-to-r from-[#ffcc00] to-[#ff9d00] transition-all duration-500 shadow-[0_0_12px_rgba(255,204,0,0.6)]" style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
                <div className="flex gap-3 justify-end mt-6">
                  {votePoll.open && (
                    <button
                      onClick={() => { socket.emit('vote_close'); setVotePoll((p) => (p ? { ...p, open: false } : p)); }}
                      className="bg-white/10 hover:bg-white/20 rounded-xl px-5 py-3 text-white font-bold transition"
                    >Encerrar</button>
                  )}
                  <button onClick={() => { setShowVote(false); setVotePoll(null); setVoteQuestion(''); setVoteOptionsText(''); }} className="bg-gradient-to-r from-[#ffcc00] to-[#ff9d00] hover:from-[#ffd700] hover:to-[#ffb300] rounded-xl px-5 py-3 text-black font-black transition shadow-[0_8px_24px_rgba(255,204,0,0.4)]">Fechar</button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Painel Compartilhar overlay */}
      {showShare && (
        <div className="absolute inset-0 z-[60] flex items-center justify-center bg-black/70 backdrop-blur-sm" onClick={() => setShowShare(false)}>
          <div className="glass-strong border border-[#ffcc00]/40 rounded-3xl p-8 max-w-lg w-full shadow-[0_30px_80px_rgba(0,0,0,0.6)]" onClick={e => e.stopPropagation()}>
            <h2 className="text-white font-black text-2xl mb-2">Compartilhar Canal</h2>
            <p className="text-white/60 mb-2">Canal: <span className="text-gradient-gold font-bold">{activeChannel.name}</span></p>
            <p className="text-white/40 text-xs mb-4">Selecione os amigos para enviar o convite pelo Chat.</p>
            <div className="flex flex-col gap-2 mb-6 max-h-64 overflow-y-auto custom-scrollbar">
              {FRIENDS.length === 0 ? (
                <p className="text-white/40 text-sm leading-relaxed">Nenhum amigo salvo ainda. A lista de amigos será sincronizada quando a API de contatos estiver disponível.</p>
              ) : (
                FRIENDS.map((f) => (
                  <label key={f} className="flex items-center gap-3 bg-white/5 rounded-xl p-3 cursor-pointer border border-white/10 hover:border-white/20 transition">
                    <input type="checkbox" className="accent-[#ffcc00]" />
                    <span className="text-white font-medium">{f}</span>
                  </label>
                ))
              )}
            </div>
            <button onClick={() => setShowShare(false)} className="bg-gradient-to-r from-[#ffcc00] to-[#ff9d00] hover:from-[#ffd700] hover:to-[#ffb300] text-black font-black px-6 py-3 rounded-xl w-full transition shadow-[0_8px_24px_rgba(255,204,0,0.4)]">Enviar Convite</button>
          </div>
        </div>
      )}

      {/* Banner Shop-the-Look animado durante a reprodução */}
      <TVProductBanner socket={socket} />

      {/* Camada de Efeitos Visuais FX sobre o Player */}
      <TVFxOverlay socket={socket} />
    </div>
  );
}
