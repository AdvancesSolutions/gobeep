import React, { useState, useEffect, useRef, memo } from 'react';
import { io, Socket } from 'socket.io-client';
import { Zap, Flame, Sparkles, Trophy } from 'lucide-react';
import { getBackendUrl } from '../../../services/backendUrl';

export interface ActiveFxData {
  fx: 'fire_border' | 'matrix' | 'confetti' | 'cyberpunk_neon' | 'golden_glow' | string;
  name: string;
  duration?: number;
  startedAt?: number;
}

interface TVFxOverlayProps {
  socket?: Socket | null;
}

const getSocketUrl = () => {
  return getBackendUrl();
};

export const TVFxOverlay: React.FC<TVFxOverlayProps> = memo(function TVFxOverlay({ socket: propSocket }) {
  const [activeFx, setActiveFx] = useState<ActiveFxData | null>(null);
  const [timeLeft, setTimeLeft] = useState(15);
  const [energyProgress, setEnergyProgress] = useState(0);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const internalSocketRef = useRef<Socket | null>(null);

  useEffect(() => {
    const s = propSocket || internalSocketRef.current || io(getSocketUrl(), { transports: ['websocket', 'polling'] });
    if (!propSocket && !internalSocketRef.current) {
      internalSocketRef.current = s;
    }

    const handleActivate = (data: ActiveFxData) => {
      console.log('[TVFxOverlay] activate_tv_fx recebido:', data);
      if (data && data.fx) {
        setActiveFx(data);
        const durationSec = Math.round((data.duration || 15000) / 1000);
        setTimeLeft(durationSec);
      }
    };

    const handleProgress = (data: any) => {
      if (data && typeof data.percent === 'number') {
        setEnergyProgress(data.percent);
      }
      if (data && data.activeFx) {
        setActiveFx(data.activeFx);
      }
    };

    s.on('activate_tv_fx', handleActivate);
    s.on('fx_energy_progress', handleProgress);

    return () => {
      s.off('activate_tv_fx', handleActivate);
      s.off('fx_energy_progress', handleProgress);
    };
  }, [propSocket]);

  // Countdown timer
  useEffect(() => {
    if (!activeFx) return;

    const interval = setInterval(() => {
      setTimeLeft(prev => {
        if (prev <= 1) {
          clearInterval(interval);
          setActiveFx(null);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [activeFx]);

  // Canvas animations for Matrix or Confetti
  useEffect(() => {
    if (!activeFx) return;
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId: number;
    // Smart TVs antigas (Chromium/Tizen 2016+) não sustentam 1920x1080 @60fps
    // em canvas: renderiza em 60% da resolução e limita a ~30fps. O efeito
    // continua idêntico aos olhos, mas sem roubar CPU do vídeo.
    const scale = 0.6;
    const width = (canvas.width = Math.round((window.innerWidth || 1920) * scale));
    const height = (canvas.height = Math.round((window.innerHeight || 1080) * scale));
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    let lastFrame = 0;
    const FRAME_MS = 33; // ~30fps

    if (activeFx.fx === 'matrix') {
      // Matrix Digital Rain
      const letters = '01アイウエオカキクケコサシスセソタチツテトナニヌネノハヒフヘホマミムメモヤユヨラリルレロワヲン0123456789ABCDEF⚡⚡';
      const fontSize = Math.max(10, Math.round(20 * scale));
      const columns = Math.floor(width / fontSize);
      const drops: number[] = Array.from({ length: columns }).map(() => Math.floor(Math.random() * -60));

      const drawMatrix = (ts: number) => {
        if (ts - lastFrame >= FRAME_MS) {
          lastFrame = ts;
          ctx.fillStyle = 'rgba(0, 0, 0, 0.12)';
          ctx.fillRect(0, 0, width, height);

          ctx.fillStyle = '#00ff66';
          ctx.font = `bold ${fontSize}px monospace`;

          for (let i = 0; i < drops.length; i++) {
            const text = letters[Math.floor(Math.random() * letters.length)];
            const x = i * fontSize;
            const y = drops[i] * fontSize;

            // Glowing tip
            ctx.fillStyle = '#ffffff';
            ctx.fillText(text, x, y);
            ctx.fillStyle = '#00ff66';

            if (y > height && Math.random() > 0.975) {
              drops[i] = 0;
            }
            drops[i]++;
          }
        }
        animId = requestAnimationFrame(drawMatrix);
      };
      animId = requestAnimationFrame(drawMatrix);
    } else if (activeFx.fx === 'confetti') {
      // Confetti Explosion
      const colors = ['#f59e0b', '#ef4444', '#10b981', '#3b82f6', '#ec4899', '#ffd700', '#8b5cf6'];
      const confettis = Array.from({ length: 120 }).map(() => ({
        x: Math.random() * width,
        y: Math.random() * -height * 0.5,
        r: Math.random() * 10 + 4,
        d: Math.random() * 140 + 10,
        color: colors[Math.floor(Math.random() * colors.length)],
        tilt: Math.floor(Math.random() * 10) - 10,
        tiltAngleIncremental: Math.random() * 0.07 + 0.05,
        tiltAngle: 0,
      }));

      const drawConfetti = (ts: number) => {
        if (ts - lastFrame >= FRAME_MS) {
          lastFrame = ts;
          ctx.clearRect(0, 0, width, height);
          confettis.forEach(c => {
            c.tiltAngle += c.tiltAngleIncremental;
            c.y += (Math.cos(c.d) + 3 + c.r / 2) / 1.5;
            c.x += Math.sin(c.d);
            c.tilt = Math.sin(c.tiltAngle) * 15;

            ctx.beginPath();
            ctx.lineWidth = c.r;
            ctx.strokeStyle = c.color;
            ctx.moveTo(c.x + c.tilt + c.r / 2, c.y);
            ctx.lineTo(c.x + c.tilt, c.y + c.tilt + c.r / 2);
            ctx.stroke();

            if (c.y > height) {
              c.x = Math.random() * width;
              c.y = -20;
            }
          });
        }
        animId = requestAnimationFrame(drawConfetti);
      };
      animId = requestAnimationFrame(drawConfetti);
    }

    return () => {
      cancelAnimationFrame(animId);
    };
  }, [activeFx]);

  return (
    <>
      {/* 1. Indicador sutil de Progresso da Energia Coletiva (quando > 10% e sem FX ativo) */}
      {!activeFx && energyProgress > 10 && (
        <div 
          className="fixed top-8 right-12 z-[9999] flex items-center gap-3 bg-black/90 px-5 py-2.5 rounded-2xl border-2 border-amber-500/80 shadow-[0_0_30px_rgba(245,158,11,0.5)] pointer-events-none animate-bounce-subtle"
          style={{ pointerEvents: 'none' }}
        >
          <Zap size={22} className="text-amber-400 animate-pulse" />
          <div className="flex flex-col">
            <span className="text-[11px] font-black text-amber-400 uppercase tracking-widest leading-none">
              ⚡ Energia FX da Audiência
            </span>
            <div className="w-36 h-2 bg-white/20 rounded-full mt-1.5 overflow-hidden">
              <div 
                className="h-full bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-500 rounded-full transition-all duration-200"
                style={{ width: `${energyProgress}%` }}
              />
            </div>
          </div>
          <span className="text-sm font-mono font-black text-white ml-1">{energyProgress}%</span>
        </div>
      )}

      {/* 2. Camada Visual de Efeito FX Ativo */}
      {activeFx && (
        <div 
          className="fixed inset-0 z-[99999] pointer-events-none overflow-hidden select-none"
          style={{ pointerEvents: 'none' }}
        >
          {/* Top Floating Badge */}
          <div className="absolute top-8 left-1/2 -translate-x-1/2 z-[100000] flex items-center gap-3.5 bg-[#0c0c16]/95 backdrop-blur-2xl px-8 py-3.5 rounded-full border-2 border-amber-400 shadow-[0_0_50px_rgba(245,158,11,0.8)]">
            <div className="w-8 h-8 rounded-full bg-gradient-to-br from-amber-400 to-yellow-500 flex items-center justify-center text-black shadow-[0_0_20px_rgba(245,158,11,1)]">
              <Zap size={18} strokeWidth={3} />
            </div>
            <span className="font-black text-base text-white uppercase tracking-wider drop-shadow-md">
              {activeFx.name}
            </span>
            <div className="bg-amber-400 text-black font-mono font-black px-3 py-1 rounded-full text-xs shadow-md">
              {timeLeft}s
            </div>
          </div>

          {/* EFEITO 1: FIRE BORDER (Chamas, borda pulsante e calor) */}
          {activeFx.fx === 'fire_border' && (
            <div className="absolute inset-0 border-[20px] border-orange-500 shadow-[inset_0_0_100px_rgba(239,68,68,0.9),0_0_140px_rgba(245,158,11,1)]">
              <div className="absolute inset-0 bg-gradient-to-t from-red-600/30 via-transparent to-orange-500/25 animate-pulse" />
              <div className="absolute inset-0 bg-gradient-to-r from-amber-500/25 via-transparent to-red-600/25 animate-pulse" />
            </div>
          )}

          {/* EFEITO 2: MATRIX RAIN */}
          {activeFx.fx === 'matrix' && (
            <>
              <canvas ref={canvasRef} className="absolute inset-0 w-full h-full opacity-80 mix-blend-screen" />
              <div className="absolute inset-0 bg-green-500/15 pointer-events-none mix-blend-color-dodge" />
              <div 
                className="absolute inset-0 pointer-events-none opacity-35"
                style={{
                  backgroundImage: 'repeating-linear-gradient(0deg, transparent, transparent 2px, rgba(0, 255, 100, 0.3) 2px, rgba(0, 255, 100, 0.3) 4px)'
                }}
              />
            </>
          )}

          {/* EFEITO 3: CONFETTI */}
          {activeFx.fx === 'confetti' && (
            <canvas ref={canvasRef} className="absolute inset-0 w-full h-full" />
          )}

          {/* EFEITO 4: CYBERPUNK NEON */}
          {activeFx.fx === 'cyberpunk_neon' && (
            <div className="absolute inset-0 border-[18px] border-cyan-400 shadow-[inset_0_0_120px_rgba(6,182,212,0.8),0_0_140px_rgba(236,72,153,1)]">
              <div className="absolute inset-0 bg-gradient-to-tr from-fuchsia-600/25 via-transparent to-cyan-500/25 animate-pulse" />
              <div 
                className="absolute inset-0 pointer-events-none opacity-30"
                style={{
                  backgroundImage: 'repeating-linear-gradient(0deg, transparent, transparent 3px, rgba(236, 72, 153, 0.5) 3px, rgba(236, 72, 153, 0.5) 6px)'
                }}
              />
            </div>
          )}

          {/* EFEITO 5: GOLDEN GLOW */}
          {activeFx.fx === 'golden_glow' && (
            <div className="absolute inset-0 border-[20px] border-yellow-400 shadow-[inset_0_0_140px_rgba(255,215,0,0.85),0_0_160px_rgba(245,158,11,1)]">
              <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(255,215,0,0.2),transparent_70%)] animate-pulse" />
            </div>
          )}

        </div>
      )}
    </>
  );
});

export default TVFxOverlay;
