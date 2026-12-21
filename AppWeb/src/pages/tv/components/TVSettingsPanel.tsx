import React, { useEffect, useRef, useState } from 'react';
import { Wifi, Network, Volume2, MonitorPlay, Settings, ListVideo, Smartphone, RotateCw, X, Info } from 'lucide-react';
import { normalizeKey } from '../../../lib/tvRemote';
import { canOpenSystemSettings, openSystemSetting, type SystemSettingKey } from '../../../lib/webosSettings';
import logoBeep from '../../../../public/Logo Beep TV.png';

interface Props {
  onClose: () => void;
  onManagePlaylists: () => void;
  onPair: () => void;
  onReload: () => void;
}

type Item = { id: string; label: string; hint: string; icon: React.ReactNode; run: () => void };

export default function TVSettingsPanel({ onClose, onManagePlaylists, onPair, onReload }: Props) {
  const [index, setIndex] = useState(0);
  const [notice, setNotice] = useState<string | null>(null);
  const noticeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const say = (m: string) => {
    setNotice(m);
    if (noticeTimer.current) clearTimeout(noticeTimer.current);
    noticeTimer.current = setTimeout(() => setNotice(null), 3500);
  };

  const system = (key: SystemSettingKey) => async () => {
    if (!canOpenSystemSettings()) { say('Disponível somente na TV LG (webOS).'); return; }
    const ok = await openSystemSetting(key);
    if (!ok) say('Não foi possível abrir as configurações da TV.');
  };

  const items: Item[] = [
    { id: 'wifi', label: 'Wi-Fi', hint: 'Conectar a uma rede sem fio', icon: <Wifi size={32} />, run: system('wifi') },
    { id: 'network', label: 'Rede / Internet', hint: 'Cabo, IP e status da conexão', icon: <Network size={32} />, run: system('network') },
    { id: 'sound', label: 'Som', hint: 'Saída de áudio e volume', icon: <Volume2 size={32} />, run: system('sound') },
    { id: 'picture', label: 'Imagem', hint: 'Modo de imagem e brilho', icon: <MonitorPlay size={32} />, run: system('picture') },
    { id: 'all', label: 'Todas as configurações da TV', hint: 'Idioma, data e hora, atualização', icon: <Settings size={32} />, run: system('all') },
    { id: 'lists', label: 'Gerenciar listas', hint: 'Listas M3U / Xtream (canais e filmes)', icon: <ListVideo size={32} />, run: onManagePlaylists },
    { id: 'pair', label: 'Vincular celular', hint: 'PIN / QR Code do app Beep', icon: <Smartphone size={32} />, run: onPair },
    { id: 'reload', label: 'Atualizar Beep TV', hint: 'Recarregar o aplicativo', icon: <RotateCw size={32} />, run: onReload },
  ];

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const k = normalizeKey(e);
      if (!k) return;
      e.preventDefault();
      e.stopPropagation();
      if (k === 'back' || k === 'exit' || k === 'menu') onClose();
      else if (k === 'up') setIndex(i => Math.max(0, i - 1));
      else if (k === 'down') setIndex(i => Math.min(items.length - 1, i + 1));
      else if (k === 'ok') items[index]?.run();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  });

  return (
    <div className="fixed inset-0 z-[200] flex bg-[#07090E]/95 backdrop-blur-md">
      <div className="w-[520px] shrink-0 flex flex-col items-center justify-center border-r border-white/10 p-12">
        <img src={logoBeep} alt="Beep TV" className="w-72 object-contain mb-10" />
        <h1 className="text-4xl font-black text-white mb-3">Configurações</h1>
        <p className="text-white/50 text-lg text-center">Ajustes da TV e do Beep. Voltar fecha este menu.</p>
        <div className="mt-10 flex items-center gap-2 text-white/30 text-sm"><Info size={16} /> Beep TV</div>
      </div>
      <div className="flex-1 overflow-y-auto p-12 space-y-3">
        <button onClick={onClose} className="absolute top-8 right-10 text-white/50 hover:text-white"><X size={36} /></button>
        {items.map((it, i) => (
          <button
            key={it.id}
            onClick={() => { setIndex(i); it.run(); }}
            onMouseEnter={() => setIndex(i)}
            className={`w-full flex items-center gap-6 rounded-2xl px-8 py-5 text-left transition-all outline-none ${
              i === index ? 'bg-amber-400 text-black scale-[1.02] shadow-xl' : 'bg-white/5 text-white'
            }`}
          >
            <span className={i === index ? 'text-black' : 'text-amber-400'}>{it.icon}</span>
            <span>
              <span className="block text-2xl font-bold">{it.label}</span>
              <span className={`block text-base ${i === index ? 'text-black/70' : 'text-white/50'}`}>{it.hint}</span>
            </span>
          </button>
        ))}
      </div>
      {notice && (
        <div className="absolute bottom-10 left-1/2 -translate-x-1/2 bg-black/80 border border-white/20 text-white text-lg font-semibold px-8 py-4 rounded-full">
          {notice}
        </div>
      )}
    </div>
  );
}
