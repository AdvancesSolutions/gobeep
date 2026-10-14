import { useState, useEffect } from 'react';
import {
  TrendingUp, Users, Tv, Radio, Zap, DollarSign,
  ArrowUpRight, ArrowDownRight, Activity, Eye, MessageSquare
} from 'lucide-react';
import {
  AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer,
  BarChart, Bar, Cell
} from 'recharts';

/* ──── Mock Data ──── */
const KPI_CARDS = [
  { title: 'TVs Ativas', value: '1.247', change: '+12%', up: true, icon: Tv, color: '#3b82f6', bg: 'rgba(59,130,246,0.1)' },
  { title: 'Usuários Conectados', value: '34.821', change: '+8.3%', up: true, icon: Users, color: '#10b981', bg: 'rgba(16,185,129,0.1)' },
  { title: 'Beepix em Circulação', value: '2.4M', change: '+23%', up: true, icon: Zap, color: '#ffcc00', bg: 'rgba(255,204,0,0.1)' },
  { title: 'Receita Mensal', value: 'R$ 89.2K', change: '-2.1%', up: false, icon: DollarSign, color: '#f59e0b', bg: 'rgba(245,158,11,0.1)' },
  { title: 'Emissoras Parceiras', value: '48', change: '+4', up: true, icon: Radio, color: '#8b5cf6', bg: 'rgba(139,92,246,0.1)' },
  { title: 'Engajamento / Hora', value: '12.4K', change: '+15%', up: true, icon: Activity, color: '#ec4899', bg: 'rgba(236,72,153,0.1)' },
];

const generateAudienceData = () =>
  Array.from({ length: 24 }, (_, i) => ({
    hour: `${i.toString().padStart(2, '0')}h`,
    tvAberta: Math.floor(800 + Math.random() * 1200 + (i > 18 || i < 2 ? 2000 : 0)),
    radio: Math.floor(400 + Math.random() * 800 + (i > 6 && i < 10 ? 1500 : 0)),
    streaming: Math.floor(200 + Math.random() * 600),
  }));

const TOP_CHANNELS = [
  { name: 'TV Globo', viewers: 12480, color: '#3b82f6' },
  { name: 'SBT', viewers: 8930, color: '#10b981' },
  { name: 'Record TV', viewers: 7210, color: '#f59e0b' },
  { name: 'Band', viewers: 5640, color: '#8b5cf6' },
  { name: 'RedeTV!', viewers: 3120, color: '#ec4899' },
  { name: 'TV Cultura', viewers: 2890, color: '#06b6d4' },
];

const RECENT_ACTIVITIES = [
  { type: 'pair', text: 'Nova TV pareada em São Paulo', time: 'há 2 min', icon: Tv, color: '#3b82f6' },
  { type: 'campaign', text: 'Campanha "Verão 2027" ativada', time: 'há 15 min', icon: Zap, color: '#ffcc00' },
  { type: 'poll', text: 'Enquete encerrada: 4.231 votos', time: 'há 32 min', icon: MessageSquare, color: '#8b5cf6' },
  { type: 'views', text: 'Pico de audiência: 15.2K viewers', time: 'há 1h', icon: Eye, color: '#10b981' },
  { type: 'revenue', text: 'Receita de vouchers: R$ 2.340', time: 'há 2h', icon: DollarSign, color: '#f59e0b' },
  { type: 'pair', text: 'Nova emissora cadastrada: Rádio Mix FM', time: 'há 3h', icon: Radio, color: '#ec4899' },
];

/* ──── Custom Tooltip ──── */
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
          {p.name}: <strong>{p.value.toLocaleString()}</strong>
        </p>
      ))}
    </div>
  );
};

/* ──── Component ──── */
export default function Overview() {
  const [audienceData, setAudienceData] = useState(generateAudienceData);
  const [liveViewers, setLiveViewers] = useState(34821);

  // Simulação ao vivo
  useEffect(() => {
    const interval = setInterval(() => {
      setLiveViewers((prev) => prev + Math.floor(Math.random() * 40 - 15));
      setAudienceData(generateAudienceData());
    }, 5000);
    return () => clearInterval(interval);
  }, []);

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
            Visão geral do ecossistema em tempo real
          </p>
        </div>
        <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg" style={{ background: 'rgba(16,185,129,0.12)', border: '1px solid rgba(16,185,129,0.2)' }}>
          <div className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
          <span className="text-xs font-semibold text-emerald-400">{liveViewers.toLocaleString()} ao vivo</span>
        </div>
      </div>

      {/* ──── KPI Cards ──── */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4">
        {KPI_CARDS.map((kpi) => (
          <div
            key={kpi.title}
            className="rounded-xl p-4 transition-all duration-300 hover:scale-[1.02] cursor-default"
            style={{
              background: 'rgba(255,255,255,0.03)',
              border: '1px solid rgba(255,255,255,0.06)',
            }}
          >
            <div className="flex items-center justify-between mb-3">
              <div className="w-9 h-9 rounded-lg flex items-center justify-center" style={{ background: kpi.bg }}>
                <kpi.icon size={17} style={{ color: kpi.color }} />
              </div>
              <div className={`flex items-center gap-0.5 text-xs font-semibold ${kpi.up ? 'text-emerald-400' : 'text-red-400'}`}>
                {kpi.up ? <ArrowUpRight size={13} /> : <ArrowDownRight size={13} />}
                {kpi.change}
              </div>
            </div>
            <p className="text-2xl font-bold text-white tracking-tight">{kpi.value}</p>
            <p className="text-[11px] mt-0.5" style={{ color: 'rgba(255,255,255,0.35)' }}>{kpi.title}</p>
          </div>
        ))}
      </div>

      {/* ──── Charts Row ──── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Audiência 24h */}
        <div
          className="lg:col-span-2 rounded-xl p-5"
          style={{
            background: 'rgba(255,255,255,0.025)',
            border: '1px solid rgba(255,255,255,0.06)',
          }}
        >
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-bold text-white/90">Audiência nas Últimas 24h</h3>
              <p className="text-[11px] text-white/35 mt-0.5">TV Aberta · Rádio · Streaming</p>
            </div>
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-1.5"><div className="w-2.5 h-2.5 rounded-full" style={{ background: '#3b82f6' }} /><span className="text-[10px] text-white/40">TV Aberta</span></div>
              <div className="flex items-center gap-1.5"><div className="w-2.5 h-2.5 rounded-full" style={{ background: '#10b981' }} /><span className="text-[10px] text-white/40">Rádio</span></div>
              <div className="flex items-center gap-1.5"><div className="w-2.5 h-2.5 rounded-full" style={{ background: '#8b5cf6' }} /><span className="text-[10px] text-white/40">Streaming</span></div>
            </div>
          </div>
          <ResponsiveContainer width="100%" height={240}>
            <AreaChart data={audienceData}>
              <defs>
                <linearGradient id="gTv" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#3b82f6" stopOpacity={0.3} />
                  <stop offset="100%" stopColor="#3b82f6" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="gRadio" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#10b981" stopOpacity={0.3} />
                  <stop offset="100%" stopColor="#10b981" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="gStream" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#8b5cf6" stopOpacity={0.3} />
                  <stop offset="100%" stopColor="#8b5cf6" stopOpacity={0} />
                </linearGradient>
              </defs>
              <XAxis dataKey="hour" tick={{ fill: 'rgba(255,255,255,0.25)', fontSize: 10 }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fill: 'rgba(255,255,255,0.25)', fontSize: 10 }} axisLine={false} tickLine={false} width={40} />
              <Tooltip content={<ChartTooltip />} />
              <Area type="monotone" dataKey="tvAberta" name="TV Aberta" stroke="#3b82f6" fill="url(#gTv)" strokeWidth={2} />
              <Area type="monotone" dataKey="radio" name="Rádio" stroke="#10b981" fill="url(#gRadio)" strokeWidth={2} />
              <Area type="monotone" dataKey="streaming" name="Streaming" stroke="#8b5cf6" fill="url(#gStream)" strokeWidth={2} />
            </AreaChart>
          </ResponsiveContainer>
        </div>

        {/* Top Canais */}
        <div
          className="rounded-xl p-5"
          style={{
            background: 'rgba(255,255,255,0.025)',
            border: '1px solid rgba(255,255,255,0.06)',
          }}
        >
          <h3 className="text-sm font-bold text-white/90 mb-4">Top Canais Agora</h3>
          <ResponsiveContainer width="100%" height={240}>
            <BarChart data={TOP_CHANNELS} layout="vertical" barCategoryGap="20%">
              <XAxis type="number" tick={{ fill: 'rgba(255,255,255,0.25)', fontSize: 10 }} axisLine={false} tickLine={false} />
              <YAxis type="category" dataKey="name" tick={{ fill: 'rgba(255,255,255,0.6)', fontSize: 11 }} axisLine={false} tickLine={false} width={80} />
              <Tooltip content={<ChartTooltip />} />
              <Bar dataKey="viewers" name="Viewers" radius={[0, 6, 6, 0]} barSize={18}>
                {TOP_CHANNELS.map((ch, i) => (
                  <Cell key={i} fill={ch.color} fillOpacity={0.7} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* ──── Activity Feed ──── */}
      <div
        className="rounded-xl p-5"
        style={{
          background: 'rgba(255,255,255,0.025)',
          border: '1px solid rgba(255,255,255,0.06)',
        }}
      >
        <h3 className="text-sm font-bold text-white/90 mb-4">Atividade Recente</h3>
        <div className="space-y-3">
          {RECENT_ACTIVITIES.map((act, i) => (
            <div key={i} className="flex items-center gap-3 py-2 px-3 rounded-lg transition-colors" style={{ background: 'rgba(255,255,255,0.02)' }}>
              <div className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0" style={{ background: `${act.color}15` }}>
                <act.icon size={15} style={{ color: act.color }} />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs text-white/80 truncate">{act.text}</p>
              </div>
              <span className="text-[10px] text-white/30 shrink-0">{act.time}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
