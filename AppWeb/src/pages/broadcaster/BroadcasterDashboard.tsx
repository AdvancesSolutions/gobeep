import { useState, useEffect } from 'react';
import {
  Radio, TrendingUp, Eye, Activity, Signal, Play
} from 'lucide-react';
import {
  AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell
} from 'recharts';
import { getBackendUrl } from '../../services/backendUrl';
import { getToken } from '../../lib/auth';

const authHeaders = (): HeadersInit => ({ Authorization: `Bearer ${getToken() || ''}` });

/* Dados reais: medição de audiência do servidor (/api/audience/*). Sem dado = zero, nunca número inventado. */

const PLAT_LABEL: Record<string, string> = {
  lgtv: 'Smart TV LG', androidtv: 'Android TV', web: 'Web Browser', outro: 'Outros',
};
const PLAT_COLOR = ['#3b82f6', '#10b981', '#f59e0b', '#8b5cf6', '#ec4899', '#14b8a6', '#6b7280'];

type Live = {
  sample: { active: number; watching: number; menu: number; tvOnPct: number };
  channels: { name: string; logo?: string; viewers: number; rating: number; share: number }[];
  cities: { city: string; region: string; devices: number; watching: number; topChannel: string | null }[];
  platforms: Record<string, number>;
};
type Hist = { rows: { t: number; active: number; watching: number }[] };

const fmt = (n: number) => (Number.isFinite(n) ? Math.round(n).toLocaleString('pt-BR') : '0');

const ChartTooltip = ({ active, payload, label }: any) => {
  if (!active || !payload?.length) return null;
  return (
    <div style={{ background: 'rgba(14,14,20,0.95)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 10, padding: '10px 14px', boxShadow: '0 8px 32px rgba(0,0,0,0.5)' }}>
      <p style={{ color: '#fff', fontSize: 12, fontWeight: 600, marginBottom: 6 }}>{label}</p>
      {payload.map((p: any, i: number) => (
        <p key={i} style={{ color: p.color, fontSize: 11 }}>{p.name}: <strong>{fmt(p.value)}</strong></p>
      ))}
    </div>
  );
};

export default function BroadcasterDashboard() {
  const [live, setLive] = useState<Live | null>(null);
  const [serie, setSerie] = useState<{ time: string; viewers: number }[]>([]);
  const [pico, setPico] = useState<{ value: number; at: number } | null>(null);
  const [erro, setErro] = useState(false);

  // Ao vivo: a cada 5 s
  useEffect(() => {
    let cancelado = false;
    const base = getBackendUrl();
    const pega = () =>
      fetch(`${base}/api/emissora/audience/live`, { headers: authHeaders() })
        .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
        .then((d: Live) => {
          if (cancelado) return;
          setLive(d);
          setErro(false);
          const agora = new Date();
          const hora = agora.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
          setSerie((prev) => [...prev.slice(-29), { time: hora, viewers: d.sample.watching }]);
        })
        .catch(() => { if (!cancelado) setErro(true); });
    pega();
    const id = setInterval(pega, 5000);
    return () => { cancelado = true; clearInterval(id); };
  }, []);

  // Pico do dia (24 h): a cada 60 s
  useEffect(() => {
    let cancelado = false;
    const pega = () =>
      fetch(`${getBackendUrl()}/api/emissora/audience/history?min=1440`, { headers: authHeaders() })
        .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
        .then((d: Hist) => {
          if (cancelado) return;
          let melhor = { value: 0, at: 0 };
          for (const r of d.rows) if (r.watching > melhor.value) melhor = { value: r.watching, at: r.t };
          setPico(melhor.value > 0 ? melhor : null);
        })
        .catch(() => {});
    pega();
    const id = setInterval(pega, 60000);
    return () => { cancelado = true; clearInterval(id); };
  }, []);

  const amostra = live?.sample ?? { active: 0, watching: 0, menu: 0, tvOnPct: 0 };
  const plataformas = Object.entries(live?.platforms ?? {}).sort((a, b) => b[1] - a[1]);
  const totalPlat = plataformas.reduce((s, [, v]) => s + v, 0);
  const pizza = plataformas.map(([k, v], i) => ({ name: PLAT_LABEL[k] || k, value: v, color: PLAT_COLOR[i % PLAT_COLOR.length] }));
  const cidades = (live?.cities ?? []).filter((c) => c.devices > 0).slice(0, 8);
  const totalCid = cidades.reduce((s, c) => s + c.devices, 0);
  const canais = (live?.channels ?? []).slice(0, 8);

  const kpis = [
    { title: 'Viewers ao Vivo', value: fmt(amostra.watching), icon: Eye, color: '#3b82f6' },
    { title: 'Pico nas últimas 24 h', value: pico ? fmt(pico.value) : '0', icon: TrendingUp, color: '#10b981' },
    { title: 'TVs assistindo (%)', value: `${(amostra.tvOnPct || 0).toLocaleString('pt-BR')}%`, icon: Activity, color: '#ffcc00' },
    { title: 'Aparelhos conectados', value: fmt(amostra.active), icon: Signal, color: '#8b5cf6' },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-end justify-between">
        <div>
          <h1 className="text-2xl font-extrabold text-white tracking-tight flex items-center gap-3">
            <Radio size={24} style={{ color: '#3b82f6' }} />
            Dashboard ao Vivo — Emissora
          </h1>
          <p className="text-xs mt-1" style={{ color: 'rgba(255,255,255,0.35)' }}>Métricas em tempo real da sua programação</p>
        </div>
        <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg" style={{ background: 'rgba(239,68,68,0.12)', border: '1px solid rgba(239,68,68,0.25)' }}>
          <div className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
          <span className="text-xs font-bold text-red-400">AO VIVO</span>
        </div>
      </div>

      {erro && (
        <p className="text-xs text-amber-300">Não foi possível atualizar os dados agora. Tentando de novo em 5 segundos.</p>
      )}

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {kpis.map((k) => (
          <div key={k.title} className="rounded-xl p-4" style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)' }}>
            <div className="flex items-center justify-between mb-3">
              <div className="w-9 h-9 rounded-lg flex items-center justify-center" style={{ background: `${k.color}15` }}>
                <k.icon size={17} style={{ color: k.color }} />
              </div>
            </div>
            <p className="text-2xl font-bold text-white">{k.value}</p>
            <p className="text-[11px] mt-0.5" style={{ color: 'rgba(255,255,255,0.35)' }}>{k.title}</p>
          </div>
        ))}
      </div>

      {/* Live Chart + Devices */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 rounded-xl p-5" style={{ background: 'rgba(255,255,255,0.025)', border: '1px solid rgba(255,255,255,0.06)' }}>
          <h3 className="text-sm font-bold text-white/90 mb-4">Audiência em Tempo Real</h3>
          {serie.length < 2 ? (
            <p className="text-xs text-white/40 h-[260px] flex items-center justify-center">Coletando dados ao vivo...</p>
          ) : (
            <ResponsiveContainer width="100%" height={260}>
              <AreaChart data={serie}>
                <defs>
                  <linearGradient id="gLive" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#3b82f6" stopOpacity={0.4} />
                    <stop offset="100%" stopColor="#3b82f6" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <XAxis dataKey="time" tick={{ fill: 'rgba(255,255,255,0.2)', fontSize: 10 }} axisLine={false} tickLine={false} minTickGap={30} />
                <YAxis tick={{ fill: 'rgba(255,255,255,0.2)', fontSize: 10 }} axisLine={false} tickLine={false} width={40} allowDecimals={false} />
                <Tooltip content={<ChartTooltip />} />
                <Area type="monotone" dataKey="viewers" name="Viewers" stroke="#3b82f6" fill="url(#gLive)" strokeWidth={2.5} dot={false} isAnimationActive={false} />
              </AreaChart>
            </ResponsiveContainer>
          )}
        </div>

        <div className="rounded-xl p-5" style={{ background: 'rgba(255,255,255,0.025)', border: '1px solid rgba(255,255,255,0.06)' }}>
          <h3 className="text-sm font-bold text-white/90 mb-4">Dispositivos</h3>
          {pizza.length === 0 ? (
            <p className="text-xs text-white/40 h-[160px] flex items-center justify-center">Nenhum aparelho conectado agora.</p>
          ) : (
            <>
              <ResponsiveContainer width="100%" height={160}>
                <PieChart>
                  <Pie data={pizza} dataKey="value" cx="50%" cy="50%" innerRadius={45} outerRadius={65} paddingAngle={3} strokeWidth={0}>
                    {pizza.map((d, i) => <Cell key={i} fill={d.color} />)}
                  </Pie>
                  <Tooltip content={<ChartTooltip />} />
                </PieChart>
              </ResponsiveContainer>
              <div className="space-y-1.5 mt-2">
                {pizza.map((d) => (
                  <div key={d.name} className="flex items-center gap-2 text-xs">
                    <div className="w-2 h-2 rounded-full" style={{ background: d.color }} />
                    <span className="text-white/60 flex-1">{d.name}</span>
                    <span className="text-white/80 font-semibold">{totalPlat ? Math.round((100 * d.value) / totalPlat) : 0}%</span>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Canais agora + Cidades */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-xl p-5" style={{ background: 'rgba(255,255,255,0.025)', border: '1px solid rgba(255,255,255,0.06)' }}>
          <h3 className="text-sm font-bold text-white/90 mb-4">Canais Assistidos Agora</h3>
          {canais.length === 0 ? (
            <p className="text-xs text-white/40">Nenhum canal sendo assistido agora.</p>
          ) : (
            <div className="space-y-2">
              {canais.map((c) => (
                <div key={c.name} className="flex items-center gap-3 p-3 rounded-lg" style={{ background: 'rgba(59,130,246,0.08)', border: '1px solid rgba(59,130,246,0.2)' }}>
                  <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ background: 'rgba(239,68,68,0.15)' }}>
                    <Play size={14} className="text-red-400" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-semibold text-white/90 truncate">{c.name}</p>
                    <p className="text-[10px] text-white/35">{fmt(c.share)}% dos que assistem</p>
                  </div>
                  <span className="text-xs font-bold text-blue-400">{fmt(c.viewers)} aparelhos</span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-xl p-5" style={{ background: 'rgba(255,255,255,0.025)', border: '1px solid rgba(255,255,255,0.06)' }}>
          <h3 className="text-sm font-bold text-white/90 mb-4">Audiência por Cidade</h3>
          {cidades.length === 0 ? (
            <p className="text-xs text-white/40">Sem aparelhos com localização agora.</p>
          ) : (
            <div className="space-y-3">
              {cidades.map((c) => {
                const pct = totalCid ? Math.round((100 * c.devices) / totalCid) : 0;
                return (
                  <div key={`${c.city}-${c.region}`}>
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-xs text-white/70 font-medium">{c.city}{c.region ? ` - ${c.region}` : ''}</span>
                      <span className="text-xs text-white/50">{fmt(c.devices)} <span className="text-white/30">({pct}%)</span></span>
                    </div>
                    <div className="h-1.5 rounded-full overflow-hidden" style={{ background: 'rgba(255,255,255,0.06)' }}>
                      <div className="h-full rounded-full transition-all duration-500" style={{ width: `${pct}%`, background: 'linear-gradient(90deg, #3b82f6, #60a5fa)' }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
