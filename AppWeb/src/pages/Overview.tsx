import { useState, useEffect } from 'react';
import { Users, Tv, Radio, Activity, Eye } from 'lucide-react';
import {
  AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer,
  BarChart, Bar, Cell
} from 'recharts';
import { getBackendUrl } from '../services/backendUrl';
import { getToken } from '../lib/auth';

/* Dados reais: audiência ao vivo das TVs e rádios (conta de empresa de emissora).
   Sem fonte real para o resto (receita, vouchers, enquetes), o painel mostra "Sem dados ainda". */

interface Live {
  at: number;
  sample: { active: number; watching: number; menu: number; tvOnPct: number };
  channels: { name: string; viewers: number; logo?: string; cat?: string }[];
}
interface HistRow { t: number; active: number; watching: number }

const SEM = 'Sem dados ainda';

const ChartTooltip = ({ active, payload, label }: any) => {
  if (!active || !payload?.length) return null;
  return (
    <div
      style={{
        background: 'rgba(14,14,20,0.95)',
        border: '1px solid rgba(255,255,255,0.1)',
        borderRadius: 10,
        padding: '10px 14px',
        boxShadow: '0 8px 32px rgba(0,0,0,0.5)',
      }}
    >
      <p style={{ color: '#fff', fontSize: 12, fontWeight: 600, marginBottom: 6 }}>{label}</p>
      {payload.map((p: any, i: number) => (
        <p key={i} style={{ color: p.color, fontSize: 11, lineHeight: '18px' }}>
          {p.name}: <strong>{Number(p.value).toLocaleString('pt-BR')}</strong>
        </p>
      ))}
    </div>
  );
};

const authHeaders = (): HeadersInit => ({ Authorization: `Bearer ${getToken() || ''}` });

/* ──── Component ──── */
export default function Overview() {
  const [live, setLive] = useState<Live | null>(null);
  const [hist, setHist] = useState<HistRow[]>([]);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    let ativo = true;
    const carregar = async () => {
      try {
        const [rl, rh] = await Promise.all([
          fetch(`${getBackendUrl()}/api/emissora/audience/live`, { headers: authHeaders() }),
          fetch(`${getBackendUrl()}/api/emissora/audience/history?min=1440`, { headers: authHeaders() }),
        ]);
        if (!rl.ok || !rh.ok) throw new Error('sem acesso');
        const l = (await rl.json()) as Live;
        const h = (await rh.json()) as { rows: HistRow[] };
        if (!ativo) return;
        setLive(l);
        setHist(h.rows || []);
        setErro(null);
      } catch {
        if (ativo) { setLive(null); setHist([]); setErro('Sem dados ao vivo para esta conta.'); }
      }
    };
    carregar();
    const timer = setInterval(carregar, 5000);
    return () => { ativo = false; clearInterval(timer); };
  }, []);

  const pico = hist.reduce((m, r) => Math.max(m, r.watching), 0);
  const canais = [...(live?.channels || [])].sort((a, b) => b.viewers - a.viewers).slice(0, 6);
  const serie = hist.map((r) => ({
    hour: new Date(r.t).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
    assistindo: r.watching,
  }));

  const kpis = [
    { title: 'Aparelhos conectados', value: live ? live.sample.active.toLocaleString('pt-BR') : SEM, icon: Tv, color: '#3b82f6', bg: 'rgba(59,130,246,0.1)' },
    { title: 'Assistindo agora', value: live ? live.sample.watching.toLocaleString('pt-BR') : SEM, icon: Users, color: '#10b981', bg: 'rgba(16,185,129,0.1)' },
    { title: 'Pico em 24h', value: hist.length ? pico.toLocaleString('pt-BR') : SEM, icon: Activity, color: '#ffcc00', bg: 'rgba(255,204,0,0.1)' },
    { title: 'TV ligada', value: live ? `${live.sample.tvOnPct}%` : SEM, icon: Eye, color: '#8b5cf6', bg: 'rgba(139,92,246,0.1)' },
    { title: 'Menu aberto', value: live ? live.sample.menu.toLocaleString('pt-BR') : SEM, icon: Radio, color: '#ec4899', bg: 'rgba(236,72,153,0.1)' },
  ];

  return (
    <div className="space-y-6">
      {/* ──── Header ──── */}
      <div className="flex items-end justify-between">
        <div>
          <h1
            className="text-3xl font-extrabold tracking-tight"
            style={{
              background: 'linear-gradient(135deg, #fff 0%, #ffe27a 60%, #ffcc00 100%)',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
            }}
          >
            Dashboard BeepApp
          </h1>
          <p className="text-sm mt-1" style={{ color: 'rgba(255,255,255,0.4)' }}>
            Visão geral da audiência em tempo real
          </p>
        </div>
        <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg" style={{ background: 'rgba(16,185,129,0.12)', border: '1px solid rgba(16,185,129,0.2)' }}>
          <div className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
          <span className="text-xs font-semibold text-emerald-400">
            {live ? `${live.sample.watching.toLocaleString('pt-BR')} ao vivo` : 'Sem dados ao vivo'}
          </span>
        </div>
      </div>

      {erro && <div className="rounded-lg border border-red-500/40 bg-red-500/10 px-4 py-2 text-sm text-red-400">{erro}</div>}

      {/* ──── KPI Cards ──── */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-4">
        {kpis.map((kpi) => (
          <div
            key={kpi.title}
            className="rounded-xl p-4"
            style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)' }}
          >
            <div className="flex items-center justify-between mb-3">
              <div className="w-9 h-9 rounded-lg flex items-center justify-center" style={{ background: kpi.bg }}>
                <kpi.icon size={17} style={{ color: kpi.color }} />
              </div>
            </div>
            <p className="text-2xl font-bold text-white tracking-tight">{kpi.value}</p>
            <p className="text-[11px] mt-0.5" style={{ color: 'rgba(255,255,255,0.35)' }}>{kpi.title}</p>
          </div>
        ))}
      </div>

      {/* ──── Charts Row ──── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 rounded-xl p-5" style={{ background: 'rgba(255,255,255,0.025)', border: '1px solid rgba(255,255,255,0.06)' }}>
          <div className="mb-4">
            <h3 className="text-sm font-bold text-white/90">Audiência nas últimas 24h</h3>
            <p className="text-[11px] text-white/35 mt-0.5">Aparelhos assistindo, por minuto</p>
          </div>
          {serie.length === 0 ? (
            <p className="text-sm text-white/40 py-16 text-center">{SEM}</p>
          ) : (
            <ResponsiveContainer width="100%" height={240}>
              <AreaChart data={serie}>
                <defs>
                  <linearGradient id="gAssist" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#3b82f6" stopOpacity={0.3} />
                    <stop offset="100%" stopColor="#3b82f6" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <XAxis dataKey="hour" tick={{ fill: 'rgba(255,255,255,0.25)', fontSize: 10 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: 'rgba(255,255,255,0.25)', fontSize: 10 }} axisLine={false} tickLine={false} width={40} />
                <Tooltip content={<ChartTooltip />} />
                <Area type="monotone" dataKey="assistindo" name="Assistindo" stroke="#3b82f6" fill="url(#gAssist)" strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          )}
        </div>

        <div className="rounded-xl p-5" style={{ background: 'rgba(255,255,255,0.025)', border: '1px solid rgba(255,255,255,0.06)' }}>
          <h3 className="text-sm font-bold text-white/90 mb-4">Canais assistidos agora</h3>
          {canais.length === 0 ? (
            <p className="text-sm text-white/40 py-16 text-center">{SEM}</p>
          ) : (
            <ResponsiveContainer width="100%" height={240}>
              <BarChart data={canais} layout="vertical" barCategoryGap="20%">
                <XAxis type="number" tick={{ fill: 'rgba(255,255,255,0.25)', fontSize: 10 }} axisLine={false} tickLine={false} />
                <YAxis type="category" dataKey="name" tick={{ fill: 'rgba(255,255,255,0.6)', fontSize: 11 }} axisLine={false} tickLine={false} width={80} />
                <Tooltip content={<ChartTooltip />} />
                <Bar dataKey="viewers" name="Aparelhos" radius={[0, 6, 6, 0]} barSize={18}>
                  {canais.map((_ch, i) => (
                    <Cell key={i} fill="#3b82f6" fillOpacity={0.7} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>
    </div>
  );
}
