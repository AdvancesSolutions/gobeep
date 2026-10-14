import { useState, useEffect } from 'react';
import {
  Radio, Users, TrendingUp, Eye, Activity, Signal, Zap,
  ArrowUpRight, Play, Clock, Star
} from 'lucide-react';
import {
  AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell
} from 'recharts';

/* ──── Mock Data ──── */
const generateLiveData = () =>
  Array.from({ length: 30 }, (_, i) => ({
    time: `-${30 - i}s`,
    viewers: Math.floor(2000 + Math.random() * 3000 + (i > 20 ? 1500 : 0)),
    engagement: Math.floor(40 + Math.random() * 40),
  }));

const PROGRAMS = [
  { name: 'Jornal da Manhã', time: '06:00 - 09:00', viewers: 4320, status: 'live', rating: 8.4 },
  { name: 'Show da Manhã', time: '09:00 - 12:00', viewers: 3180, status: 'live', rating: 7.2 },
  { name: 'Notícias ao Meio-Dia', time: '12:00 - 13:00', viewers: 0, status: 'upcoming', rating: 6.8 },
  { name: 'Tarde Livre', time: '13:00 - 17:00', viewers: 0, status: 'upcoming', rating: 5.9 },
  { name: 'Jornal da Noite', time: '19:00 - 20:00', viewers: 0, status: 'upcoming', rating: 9.1 },
  { name: 'Novela das 21h', time: '21:00 - 22:00', viewers: 0, status: 'upcoming', rating: 9.5 },
];

const DEVICE_DATA = [
  { name: 'Smart TV LG', value: 42, color: '#3b82f6' },
  { name: 'Smart TV Samsung', value: 28, color: '#10b981' },
  { name: 'Celular (App)', value: 18, color: '#f59e0b' },
  { name: 'Web Browser', value: 8, color: '#8b5cf6' },
  { name: 'Outros', value: 4, color: '#6b7280' },
];

const CITIES = [
  { city: 'São Paulo', viewers: 8420, pct: 28 },
  { city: 'Rio de Janeiro', viewers: 5130, pct: 17 },
  { city: 'Belo Horizonte', viewers: 3210, pct: 11 },
  { city: 'Curitiba', viewers: 2840, pct: 9 },
  { city: 'Brasília', viewers: 2560, pct: 8 },
  { city: 'Salvador', viewers: 2140, pct: 7 },
];

const ChartTooltip = ({ active, payload, label }: any) => {
  if (!active || !payload?.length) return null;
  return (
    <div style={{ background: 'rgba(14,14,20,0.95)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 10, padding: '10px 14px', boxShadow: '0 8px 32px rgba(0,0,0,0.5)' }}>
      <p style={{ color: '#fff', fontSize: 12, fontWeight: 600, marginBottom: 6 }}>{label}</p>
      {payload.map((p: any, i: number) => (
        <p key={i} style={{ color: p.color, fontSize: 11 }}>{p.name}: <strong>{p.value.toLocaleString()}</strong></p>
      ))}
    </div>
  );
};

export default function BroadcasterDashboard() {
  const [liveData, setLiveData] = useState(generateLiveData);
  const [totalViewers, setTotalViewers] = useState(14280);
  const [peakToday, setPeakToday] = useState(18420);

  useEffect(() => {
    const interval = setInterval(() => {
      setLiveData((prev) => {
        const newPoint = {
          time: 'Agora',
          viewers: Math.floor(2000 + Math.random() * 3000),
          engagement: Math.floor(40 + Math.random() * 40),
        };
        return [...prev.slice(1), newPoint].map((d, i, arr) => ({
          ...d,
          time: i === arr.length - 1 ? 'Agora' : `-${arr.length - 1 - i}s`,
        }));
      });
      setTotalViewers((prev) => prev + Math.floor(Math.random() * 60 - 25));
    }, 2000);
    return () => clearInterval(interval);
  }, []);

  const kpis = [
    { title: 'Viewers ao Vivo', value: totalViewers.toLocaleString(), icon: Eye, color: '#3b82f6', change: '+5.2%', up: true },
    { title: 'Pico Hoje', value: peakToday.toLocaleString(), icon: TrendingUp, color: '#10b981', change: '+12%', up: true },
    { title: 'Engajamento Médio', value: '67%', icon: Activity, color: '#ffcc00', change: '+3.1%', up: true },
    { title: 'TVs Conectadas', value: '1.247', icon: Signal, color: '#8b5cf6', change: '+8', up: true },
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

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {kpis.map((k) => (
          <div key={k.title} className="rounded-xl p-4" style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)' }}>
            <div className="flex items-center justify-between mb-3">
              <div className="w-9 h-9 rounded-lg flex items-center justify-center" style={{ background: `${k.color}15` }}>
                <k.icon size={17} style={{ color: k.color }} />
              </div>
              <span className="flex items-center gap-0.5 text-xs font-semibold text-emerald-400">
                <ArrowUpRight size={13} />{k.change}
              </span>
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
          <ResponsiveContainer width="100%" height={260}>
            <AreaChart data={liveData}>
              <defs>
                <linearGradient id="gLive" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#3b82f6" stopOpacity={0.4} />
                  <stop offset="100%" stopColor="#3b82f6" stopOpacity={0} />
                </linearGradient>
              </defs>
              <XAxis dataKey="time" tick={{ fill: 'rgba(255,255,255,0.2)', fontSize: 10 }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fill: 'rgba(255,255,255,0.2)', fontSize: 10 }} axisLine={false} tickLine={false} width={40} />
              <Tooltip content={<ChartTooltip />} />
              <Area type="monotone" dataKey="viewers" name="Viewers" stroke="#3b82f6" fill="url(#gLive)" strokeWidth={2.5} dot={false} />
            </AreaChart>
          </ResponsiveContainer>
        </div>

        <div className="rounded-xl p-5" style={{ background: 'rgba(255,255,255,0.025)', border: '1px solid rgba(255,255,255,0.06)' }}>
          <h3 className="text-sm font-bold text-white/90 mb-4">Dispositivos</h3>
          <ResponsiveContainer width="100%" height={160}>
            <PieChart>
              <Pie data={DEVICE_DATA} dataKey="value" cx="50%" cy="50%" innerRadius={45} outerRadius={65} paddingAngle={3} strokeWidth={0}>
                {DEVICE_DATA.map((d, i) => <Cell key={i} fill={d.color} />)}
              </Pie>
              <Tooltip content={<ChartTooltip />} />
            </PieChart>
          </ResponsiveContainer>
          <div className="space-y-1.5 mt-2">
            {DEVICE_DATA.map((d) => (
              <div key={d.name} className="flex items-center gap-2 text-xs">
                <div className="w-2 h-2 rounded-full" style={{ background: d.color }} />
                <span className="text-white/60 flex-1">{d.name}</span>
                <span className="text-white/80 font-semibold">{d.value}%</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Programs + Cities */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Program Schedule */}
        <div className="rounded-xl p-5" style={{ background: 'rgba(255,255,255,0.025)', border: '1px solid rgba(255,255,255,0.06)' }}>
          <h3 className="text-sm font-bold text-white/90 mb-4">Programação Hoje</h3>
          <div className="space-y-2">
            {PROGRAMS.map((p) => (
              <div key={p.name} className="flex items-center gap-3 p-3 rounded-lg" style={{ background: p.status === 'live' ? 'rgba(59,130,246,0.08)' : 'rgba(255,255,255,0.02)', border: p.status === 'live' ? '1px solid rgba(59,130,246,0.2)' : '1px solid transparent' }}>
                <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ background: p.status === 'live' ? 'rgba(239,68,68,0.15)' : 'rgba(255,255,255,0.05)' }}>
                  {p.status === 'live' ? <Play size={14} className="text-red-400" /> : <Clock size={14} className="text-white/30" />}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-semibold text-white/90 truncate">{p.name}</p>
                  <p className="text-[10px] text-white/35">{p.time}</p>
                </div>
                {p.status === 'live' && <span className="text-xs font-bold text-blue-400">{p.viewers.toLocaleString()} viewers</span>}
                <div className="flex items-center gap-1">
                  <Star size={11} className="text-yellow-500" />
                  <span className="text-[11px] font-semibold text-white/60">{p.rating}</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Top Cities */}
        <div className="rounded-xl p-5" style={{ background: 'rgba(255,255,255,0.025)', border: '1px solid rgba(255,255,255,0.06)' }}>
          <h3 className="text-sm font-bold text-white/90 mb-4">Audiência por Cidade</h3>
          <div className="space-y-3">
            {CITIES.map((c) => (
              <div key={c.city}>
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs text-white/70 font-medium">{c.city}</span>
                  <span className="text-xs text-white/50">{c.viewers.toLocaleString()} <span className="text-white/30">({c.pct}%)</span></span>
                </div>
                <div className="h-1.5 rounded-full overflow-hidden" style={{ background: 'rgba(255,255,255,0.06)' }}>
                  <div className="h-full rounded-full transition-all duration-500" style={{ width: `${c.pct * 3}%`, background: 'linear-gradient(90deg, #3b82f6, #60a5fa)' }} />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
