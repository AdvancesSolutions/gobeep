import { useState } from 'react';
import { Calendar, Clock, Edit3, Trash2, Plus, Tv, Radio as RadioIcon, Save } from 'lucide-react';

/* ──── Mock Data ──── */
const DAYS = ['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado', 'Domingo'];
const HOURS = Array.from({ length: 18 }, (_, i) => `${(i + 6).toString().padStart(2, '0')}:00`);

interface Program {
  id: string;
  name: string;
  start: string;
  end: string;
  days: string[];
  type: 'news' | 'entertainment' | 'sports' | 'music' | 'talk';
  host: string;
}

const TYPE_COLORS: Record<string, { bg: string; border: string; text: string }> = {
  news: { bg: 'rgba(59,130,246,0.12)', border: 'rgba(59,130,246,0.25)', text: '#60a5fa' },
  entertainment: { bg: 'rgba(236,72,153,0.12)', border: 'rgba(236,72,153,0.25)', text: '#f472b6' },
  sports: { bg: 'rgba(16,185,129,0.12)', border: 'rgba(16,185,129,0.25)', text: '#34d399' },
  music: { bg: 'rgba(139,92,246,0.12)', border: 'rgba(139,92,246,0.25)', text: '#a78bfa' },
  talk: { bg: 'rgba(245,158,11,0.12)', border: 'rgba(245,158,11,0.25)', text: '#fbbf24' },
};

const TYPE_LABELS: Record<string, string> = {
  news: 'Jornalismo', entertainment: 'Entretenimento', sports: 'Esportes', music: 'Musical', talk: 'Talk Show',
};

const INITIAL_PROGRAMS: Program[] = [
  { id: '1', name: 'Bom Dia Brasil', start: '06:00', end: '09:00', days: ['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta'], type: 'news', host: 'Ana Souza' },
  { id: '2', name: 'Show da Manhã', start: '09:00', end: '12:00', days: ['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta'], type: 'entertainment', host: 'Carlos Lima' },
  { id: '3', name: 'Esporte Total', start: '12:00', end: '13:00', days: ['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta'], type: 'sports', host: 'Rafael Costa' },
  { id: '4', name: 'Tarde Musical', start: '14:00', end: '17:00', days: ['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'], type: 'music', host: 'DJ Marcos' },
  { id: '5', name: 'Jornal da Noite', start: '19:00', end: '20:00', days: ['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado', 'Domingo'], type: 'news', host: 'Fernanda Dias' },
  { id: '6', name: 'Talk Noturno', start: '22:00', end: '23:30', days: ['Segunda', 'Quarta', 'Sexta'], type: 'talk', host: 'Bruno Alves' },
  { id: '7', name: 'Especial Sertanejo', start: '10:00', end: '14:00', days: ['Sábado', 'Domingo'], type: 'music', host: 'Patrícia Santos' },
  { id: '8', name: 'Futebol ao Vivo', start: '16:00', end: '18:00', days: ['Sábado', 'Domingo'], type: 'sports', host: 'Equipe Esportes' },
];

export default function ProgramSchedule() {
  const [programs] = useState<Program[]>(INITIAL_PROGRAMS);
  const [selectedDay, setSelectedDay] = useState('Segunda');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');

  const dayPrograms = programs
    .filter((p) => p.days.includes(selectedDay))
    .sort((a, b) => a.start.localeCompare(b.start));

  const getSpan = (start: string, end: string) => {
    const s = parseInt(start.split(':')[0]) - 6;
    const e = parseInt(end.split(':')[0]) - 6;
    return { gridColumnStart: s + 1, gridColumnEnd: e + 1 };
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-end justify-between">
        <div>
          <h1 className="text-2xl font-extrabold text-white tracking-tight flex items-center gap-3">
            <Calendar size={24} style={{ color: '#f59e0b' }} />
            Grade de Programação
          </h1>
          <p className="text-xs mt-1" style={{ color: 'rgba(255,255,255,0.35)' }}>Gerencie a programação semanal da sua emissora</p>
        </div>
        <button
          className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-all duration-200"
          style={{ background: 'linear-gradient(135deg, #ffcc00, #ff9d00)', color: '#000' }}
        >
          <Plus size={16} /> Novo Programa
        </button>
      </div>

      {/* Day Tabs */}
      <div className="flex gap-1 overflow-x-auto pb-1">
        {DAYS.map((day) => (
          <button
            key={day}
            onClick={() => setSelectedDay(day)}
            className="px-4 py-2 rounded-lg text-xs font-semibold transition-all duration-200 shrink-0"
            style={{
              background: selectedDay === day ? 'linear-gradient(135deg, rgba(255,204,0,0.15), rgba(255,157,0,0.08))' : 'rgba(255,255,255,0.03)',
              border: selectedDay === day ? '1px solid rgba(255,204,0,0.3)' : '1px solid rgba(255,255,255,0.06)',
              color: selectedDay === day ? '#ffcc00' : 'rgba(255,255,255,0.5)',
            }}
          >
            {day}
          </button>
        ))}
      </div>

      {/* Type Legend */}
      <div className="flex flex-wrap gap-3">
        {Object.entries(TYPE_LABELS).map(([key, label]) => (
          <div key={key} className="flex items-center gap-1.5">
            <div className="w-2.5 h-2.5 rounded" style={{ background: TYPE_COLORS[key].text }} />
            <span className="text-[10px] text-white/40">{label}</span>
          </div>
        ))}
      </div>

      {/* Timeline Grid */}
      <div className="rounded-xl p-5 overflow-x-auto" style={{ background: 'rgba(255,255,255,0.025)', border: '1px solid rgba(255,255,255,0.06)' }}>
        {/* Hours header */}
        <div className="grid gap-0 mb-3" style={{ gridTemplateColumns: `repeat(${HOURS.length}, minmax(60px, 1fr))` }}>
          {HOURS.map((h) => (
            <div key={h} className="text-center text-[10px] text-white/30 font-mono">{h}</div>
          ))}
        </div>

        {/* Programs row */}
        <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${HOURS.length}, minmax(60px, 1fr))` }}>
          {dayPrograms.map((p) => {
            const span = getSpan(p.start, p.end);
            const tc = TYPE_COLORS[p.type];
            return (
              <div
                key={p.id}
                className="rounded-lg p-3 cursor-pointer transition-all duration-200 hover:scale-[1.02] group"
                style={{
                  gridColumnStart: span.gridColumnStart,
                  gridColumnEnd: span.gridColumnEnd,
                  background: tc.bg,
                  border: `1px solid ${tc.border}`,
                }}
              >
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-xs font-bold" style={{ color: tc.text }}>{p.name}</p>
                    <p className="text-[10px] text-white/40 mt-0.5">{p.start} - {p.end}</p>
                    <p className="text-[10px] text-white/30 mt-0.5">🎙️ {p.host}</p>
                  </div>
                  <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                    <button className="p-1 rounded" style={{ background: 'rgba(255,255,255,0.1)' }}><Edit3 size={10} className="text-white/60" /></button>
                    <button className="p-1 rounded" style={{ background: 'rgba(239,68,68,0.15)' }}><Trash2 size={10} className="text-red-400" /></button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Programs List */}
      <div className="rounded-xl p-5" style={{ background: 'rgba(255,255,255,0.025)', border: '1px solid rgba(255,255,255,0.06)' }}>
        <h3 className="text-sm font-bold text-white/90 mb-4">Todos os Programas ({programs.length})</h3>
        <div className="space-y-2">
          {programs.map((p) => {
            const tc = TYPE_COLORS[p.type];
            return (
              <div key={p.id} className="flex items-center gap-4 p-3 rounded-lg" style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.04)' }}>
                <div className="w-10 h-10 rounded-lg flex items-center justify-center shrink-0" style={{ background: tc.bg }}>
                  {p.type === 'news' ? <Tv size={16} style={{ color: tc.text }} /> : <RadioIcon size={16} style={{ color: tc.text }} />}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-semibold text-white/90">{p.name}</p>
                  <p className="text-[10px] text-white/35">🎙️ {p.host} · {p.start} - {p.end}</p>
                </div>
                <div className="flex flex-wrap gap-1">
                  {p.days.map((d) => (
                    <span key={d} className="text-[9px] px-1.5 py-0.5 rounded" style={{ background: 'rgba(255,255,255,0.06)', color: 'rgba(255,255,255,0.4)' }}>
                      {d.slice(0, 3)}
                    </span>
                  ))}
                </div>
                <span className="text-[10px] px-2 py-1 rounded-lg font-semibold" style={{ background: tc.bg, color: tc.text }}>
                  {TYPE_LABELS[p.type]}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
