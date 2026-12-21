import React, { useEffect, useRef, useState } from 'react';
import { X, Play, Film } from 'lucide-react';
import type { Channel } from '../../../services/iptvService';
import { normalizeKey } from '../../../lib/tvRemote';
import logoBeep from '../../../../public/Logo Beep TV.png';
import fallbackLogo from '../../../../public/icon.png';

interface Props {
  movies: Channel[];
  onSelect: (c: Channel) => void;
  onClose: () => void;
  onManagePlaylists: () => void;
}

const COLS = 6;

export default function TVVodPanel({ movies, onSelect, onClose, onManagePlaylists }: Props) {
  const [index, setIndex] = useState(0);
  const refs = useRef<(HTMLButtonElement | null)[]>([]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const k = normalizeKey(e);
      if (!k) return;
      e.preventDefault();
      e.stopPropagation();
      if (k === 'back' || k === 'exit' || k === 'menu') { onClose(); return; }
      if (movies.length === 0) { if (k === 'ok') onManagePlaylists(); return; }
      if (k === 'left') setIndex(i => Math.max(0, i - 1));
      else if (k === 'right') setIndex(i => Math.min(movies.length - 1, i + 1));
      else if (k === 'up') setIndex(i => (i - COLS >= 0 ? i - COLS : i));
      else if (k === 'down') setIndex(i => (i + COLS < movies.length ? i + COLS : i));
      else if (k === 'ok') onSelect(movies[index]);
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  });

  useEffect(() => { refs.current[index]?.scrollIntoView({ block: 'center', behavior: 'smooth' }); }, [index]);

  return (
    <div className="fixed inset-0 z-[200] flex flex-col bg-[#07090E]/97 backdrop-blur-md">
      <div className="flex items-center justify-between px-16 py-8">
        <div className="flex items-center gap-6">
          <img src={logoBeep} alt="Beep TV" className="h-14 object-contain" />
          <h1 className="text-4xl font-black text-white flex items-center gap-3"><Film className="text-purple-400" size={36} /> Filmes & VOD</h1>
          <span className="text-white/40 text-xl">{movies.length} títulos</span>
        </div>
        <button onClick={onClose} className="text-white/50 hover:text-white"><X size={36} /></button>
      </div>
      {movies.length === 0 ? (
        <div className="flex-1 flex flex-col items-center justify-center text-center px-20">
          <Film size={72} className="text-white/20 mb-6" />
          <p className="text-3xl font-bold text-white mb-3">Nenhum filme na sua lista</p>
          <p className="text-xl text-white/50 mb-8 max-w-2xl">Adicione uma lista M3U ou Xtream que tenha filmes/VOD em Gerenciar Listas.</p>
          <button onClick={onManagePlaylists} className="bg-amber-400 text-black text-2xl font-bold px-10 py-4 rounded-2xl">Gerenciar listas</button>
        </div>
      ) : (
        <div className="flex-1 overflow-y-auto px-16 pb-16 grid gap-6" style={{ gridTemplateColumns: `repeat(${COLS}, minmax(0, 1fr))`, alignContent: 'start' }}>
          {movies.map((m, i) => (
            <button
              key={m.id}
              ref={el => { refs.current[i] = el; }}
              onClick={() => onSelect(m)}
              onMouseEnter={() => setIndex(i)}
              className={`rounded-2xl overflow-hidden text-left bg-white/5 outline-none transition-transform duration-150 ${i === index ? 'ring-4 ring-amber-400 scale-105 z-10' : ''}`}
            >
              <div className="aspect-[2/3] bg-black/40 flex items-center justify-center overflow-hidden">
                <img src={m.logo || fallbackLogo} alt={m.name} loading="lazy" className="w-full h-full object-cover"
                  onError={e => { if (e.currentTarget.src !== fallbackLogo) e.currentTarget.src = fallbackLogo; }} />
              </div>
              <div className="p-3">
                <div className="text-white font-bold text-lg truncate">{m.name}</div>
                <div className="text-white/40 text-sm truncate flex items-center gap-1"><Play size={12} /> {m.group}</div>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
