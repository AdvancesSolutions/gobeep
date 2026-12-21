import { useState } from 'react';
import { Calendar, MapPin, Users, Clock, Plus, Edit3, Trash2, ExternalLink, Video, Mic2 } from 'lucide-react';

/* ──── Mock Data ──── */
interface AgendaEvent {
  id: string;
  title: string;
  date: string;
  time: string;
  location: string;
  type: 'session' | 'audience' | 'visit' | 'live' | 'meeting';
  attendees: number;
  description: string;
  status: 'upcoming' | 'today' | 'past';
}

const TYPE_CONFIG: Record<string, { bg: string; border: string; text: string; label: string; icon: any }> = {
  session: { bg: 'rgba(59,130,246,0.12)', border: 'rgba(59,130,246,0.25)', text: '#60a5fa', label: 'Sessão', icon: Users },
  audience: { bg: 'rgba(139,92,246,0.12)', border: 'rgba(139,92,246,0.25)', text: '#a78bfa', label: 'Audiência Pública', icon: Mic2 },
  visit: { bg: 'rgba(16,185,129,0.12)', border: 'rgba(16,185,129,0.25)', text: '#34d399', label: 'Visita', icon: MapPin },
  live: { bg: 'rgba(239,68,68,0.12)', border: 'rgba(239,68,68,0.25)', text: '#f87171', label: 'Live / TV', icon: Video },
  meeting: { bg: 'rgba(245,158,11,0.12)', border: 'rgba(245,158,11,0.25)', text: '#fbbf24', label: 'Reunião', icon: Users },
};

const EVENTS: AgendaEvent[] = [
  { id: '1', title: 'Sessão Ordinária — Câmara Municipal', date: '19/08/2026', time: '09:00 - 12:00', location: 'Câmara Municipal, Plenário', type: 'session', attendees: 42, description: 'Votação do PL 2847/2026 — Transporte público', status: 'today' },
  { id: '2', title: 'Audiência Pública — Segurança no Bairro', date: '19/08/2026', time: '14:00 - 16:00', location: 'Centro Comunitário Vila Nova', type: 'audience', attendees: 120, description: 'Debate sobre segurança pública com moradores', status: 'today' },
  { id: '3', title: 'Live — Prestação de Contas Mensal', date: '19/08/2026', time: '20:00 - 21:00', location: 'BeepApp TV + Instagram', type: 'live', attendees: 0, description: 'Transmissão ao vivo dos resultados do mandato', status: 'today' },
  { id: '4', title: 'Visita à Escola Municipal Jardim', date: '20/08/2026', time: '08:00 - 10:00', location: 'Escola Municipal Jardim das Flores', type: 'visit', attendees: 15, description: 'Inspeção de reformas e entrega de materiais', status: 'upcoming' },
  { id: '5', title: 'Reunião com Secretaria de Obras', date: '20/08/2026', time: '14:00 - 15:30', location: 'Gabinete do Vereador', type: 'meeting', attendees: 8, description: 'Acompanhamento de obras em andamento', status: 'upcoming' },
  { id: '6', title: 'Sessão Extraordinária — Orçamento 2027', date: '21/08/2026', time: '09:00 - 17:00', location: 'Câmara Municipal, Plenário', type: 'session', attendees: 42, description: 'Discussão da LOA 2027', status: 'upcoming' },
  { id: '7', title: 'Audiência — Saúde Pública Regional', date: '22/08/2026', time: '10:00 - 12:00', location: 'UBS Central', type: 'audience', attendees: 85, description: 'Demandas de saúde com a comunidade', status: 'upcoming' },
];

export default function PublicAgenda() {
  const [filter, setFilter] = useState<'all' | 'today' | 'upcoming'>('all');

  const filtered = EVENTS.filter((e) => filter === 'all' || e.status === filter);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-end justify-between">
        <div>
          <h1 className="text-2xl font-extrabold text-white tracking-tight flex items-center gap-3">
            <Calendar size={24} style={{ color: '#8b5cf6' }} />
            Agenda Pública
          </h1>
          <p className="text-xs mt-1" style={{ color: 'rgba(255,255,255,0.35)' }}>Compromissos, sessões e eventos do mandato</p>
        </div>
        <button className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold" style={{ background: 'linear-gradient(135deg, #ffcc00, #ff9d00)', color: '#000' }}>
          <Plus size={16} /> Novo Evento
        </button>
      </div>

      {/* Filters */}
      <div className="flex gap-1">
        {([['all', 'Todos'], ['today', 'Hoje'], ['upcoming', 'Próximos']] as const).map(([key, label]) => (
          <button key={key} onClick={() => setFilter(key)} className="px-4 py-2 rounded-lg text-xs font-semibold transition-all" style={{ background: filter === key ? 'rgba(255,204,0,0.12)' : 'rgba(255,255,255,0.03)', border: filter === key ? '1px solid rgba(255,204,0,0.3)' : '1px solid rgba(255,255,255,0.06)', color: filter === key ? '#ffcc00' : 'rgba(255,255,255,0.4)' }}>
            {label}
          </button>
        ))}
      </div>

      {/* Events */}
      <div className="space-y-3">
        {filtered.map((ev) => {
          const tc = TYPE_CONFIG[ev.type];
          const Icon = tc.icon;
          return (
            <div
              key={ev.id}
              className="rounded-xl p-5 transition-all duration-200 hover:scale-[1.005] group"
              style={{
                background: ev.status === 'today' ? 'rgba(139,92,246,0.04)' : 'rgba(255,255,255,0.025)',
                border: ev.status === 'today' ? '1px solid rgba(139,92,246,0.15)' : '1px solid rgba(255,255,255,0.06)',
              }}
            >
              <div className="flex items-start gap-4">
                <div className="w-12 h-12 rounded-xl flex items-center justify-center shrink-0" style={{ background: tc.bg, border: `1px solid ${tc.border}` }}>
                  <Icon size={20} style={{ color: tc.text }} />
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <h3 className="text-sm font-bold text-white/90">{ev.title}</h3>
                    {ev.status === 'today' && (
                      <span className="text-[9px] px-1.5 py-0.5 rounded font-bold bg-purple-500/20 text-purple-400 animate-pulse">HOJE</span>
                    )}
                  </div>

                  <p className="text-xs text-white/40 mb-2">{ev.description}</p>

                  <div className="flex items-center gap-4 text-[10px] text-white/35">
                    <span className="flex items-center gap-1"><Calendar size={10} />{ev.date}</span>
                    <span className="flex items-center gap-1"><Clock size={10} />{ev.time}</span>
                    <span className="flex items-center gap-1"><MapPin size={10} />{ev.location}</span>
                    {ev.attendees > 0 && <span className="flex items-center gap-1"><Users size={10} />{ev.attendees} participantes</span>}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-[10px] px-2 py-1 rounded-lg font-semibold" style={{ background: tc.bg, color: tc.text }}>{tc.label}</span>
                  <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                    <button className="p-1.5 rounded-lg" style={{ background: 'rgba(255,255,255,0.06)' }}><Edit3 size={12} className="text-white/50" /></button>
                    <button className="p-1.5 rounded-lg" style={{ background: 'rgba(239,68,68,0.1)' }}><Trash2 size={12} className="text-red-400" /></button>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
