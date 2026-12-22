import type { ComponentType, CSSProperties } from 'react';

/* Tela de página sem fonte de dados real ainda. Mostra o que falta, sem número inventado. */
export default function SemDados({
  titulo,
  subtitulo,
  icone: Icone,
  cor,
  falta,
}: {
  titulo: string;
  subtitulo: string;
  icone: ComponentType<{ size?: number; style?: CSSProperties }>;
  cor: string;
  falta: string;
}) {
  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-white tracking-tight flex items-center gap-3">
          <Icone size={24} style={{ color: cor }} />
          {titulo}
        </h1>
        <p className="text-xs mt-1" style={{ color: 'rgba(255,255,255,0.35)' }}>{subtitulo}</p>
      </div>
      <div
        className="rounded-xl p-6"
        style={{ background: 'rgba(255,255,255,0.025)', border: '1px solid rgba(255,255,255,0.06)' }}
      >
        <p className="text-lg font-bold text-white/90">Sem dados ainda</p>
        <p className="text-sm mt-2 text-white/50">{falta}</p>
      </div>
    </div>
  );
}
