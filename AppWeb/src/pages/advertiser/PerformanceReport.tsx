import { useState } from 'react';
import {
  BarChart3, TrendingUp, DollarSign, Eye, MousePointerClick,
  ArrowUpRight, ArrowDownRight, Calendar, Filter
} from 'lucide-react';
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell,
  LineChart, Line, CartesianGrid, AreaChart, Area
} from 'recharts';

/* ──── Mock Data ──── */
const CAMPAIGNS = [
  { id: '1', name: 'Verão 2027', status: 'active', budget: 15000, spent: 11200, impressions: 284000, clicks: 4120, conversions: 312, ctr: 1.45, cpa: 35.90, roi: 187 },
  { id: '2', name: 'Black Friday', status: 'active', budget: 25000, spent: 18400, impressions: 521000, clicks: 8920, conversions: 645, ctr: 1.71, cpa: 28.53, roi: 234 },
  { id: '3', name: 'Natal Solidário', status: 'paused', budget: 8000, spent: 4200, impressions: 142000, clicks: 1830, conversions: 98, ctr: 1.29, cpa: 42.86, roi: 142 },
  { id: '4', name: 'Volta às Aulas', status: 'ended', budget: 12000, spent: 12000, impressions: 398000, clicks: 6210, conversions: 480, ctr: 1.56, cpa: 25.00, roi: 210 },
];

const DAILY_PERFORMANCE = Array.from({ length: 14 }, (_, i) => ({
  day: `${(i + 5).toString().padStart(2, '0')}/08`,
  impressions: Math.floor(15000 + Math.random() * 25000),
  clicks: Math.floor(200 + Math.random() * 400),
  conversions: Math.floor(15 + Math.random() * 40),
}));

const CHANNEL_PERFORMANCE = [
  { channel: 'TV Globo', impressions: 142000, color: '#3b82f6' },
  { channel: 'SBT', impressions: 98000, color: '#10b981' },
  { channel: 'Record TV', impressions: 87000, color: '#f59e0b' },
  { channel: 'Band', impressions: 62000, color: '#8b5cf6' },
  { channel: 'Rádio Mix FM', impressions: 45000, color: '#ec4899' },
  { channel: 'Rádio Jovem Pan', impressions: 38000, color: '#06b6d4' },
];

const STATUS_STYLE: Record<string, { bg: string; text: string; label: string }> = {
  active: { bg: 'rgba(16,185,129,0.12)', text: '#34d399', label: 'Ativa' },
  paused: { bg: 'rgba(245,158,11,0.12)', text: '#fbbf24', label: 'Pausada' },
  ended: { bg: 'rgba(107,114,128,0.12)', text: '#9ca3af', label: 'Encerrada' },
};

const ChartTooltip = ({ active, payload, label }: any) => {
  if (!active || !payload?.length) return null;
  return (
    <div style={{ background: 'rgba(14,14,20,0.95)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 10, padding: '10px 14px', boxShadow: '0 8px 32px rgba(0,0,0,0.5)' }}>
      <p style={{ color: '#fff', fontSize: 12, fontWeight: 600, marginBottom: 6 }}>{label}</p>
      {payload.map((p: any, i: number) => (
        <p key={i} style={{ color: p.color || '#fff', fontSize: 11 }}>{p.name}: <strong>{p.value.toLocaleString()}</strong></p>
      ))}
    </div>
  );
};

export default function PerformanceReport() {
  const [period, setPeriod] = useState('14d');

  const totalImpressions = CAMPAIGNS.reduce((s, c) => s + c.impressions, 0);
  const totalClicks = CAMPAIGNS.reduce((s, c) => s + c.clicks, 0);
  const totalConversions = CAMPAIGNS.reduce((s, c) => s + c.conversions, 0);
  const avgROI = Math.round(CAMPAIGNS.reduce((s, c) => s + c.roi, 0) / CAMPAIGNS.length);

  const kpis = [
    { title: 'Impressões Totais', value: `${(totalImpressions / 1000).toFixed(0)}K`, icon: Eye, color: '#3b82f6', change: '+12%', up: true },
    { title: 'Cliques Totais', value: totalClicks.toLocaleString(), icon: MousePointerClick, color: '#10b981', change: '+8%', up: true },
    { title: 'Conversões', value: totalConversions.toLocaleString(), icon: TrendingUp, color: '#ffcc00', change: '+15%', up: true },
    { title: 'ROI Médio', value: `${avgROI}%`, icon: DollarSign, color: '#8b5cf6', change: '+23%', up: true },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-end justify-between">
        <div>
          <h1 className="text-2xl font-extrabold text-white tracking-tight flex items-center gap-3">
            <BarChart3 size={24} style={{ color: '#3b82f6' }} />
            Relatórios de Performance
          </h1>
          <p className="text-xs mt-1" style={{ color: 'rgba(255,255,255,0.35)' }}>Métricas consolidadas de todas as campanhas</p>
        </div>
        <div className="flex gap-1">
          {['7d', '14d', '30d', '90d'].map((p) => (
            <button key={p} onClick={() => setPeriod(p)} className="px-3 py-1.5 rounded-lg text-xs font-semibold transition-all" style={{ background: period === p ? 'rgba(255,204,0,0.12)' : 'rgba(255,255,255,0.03)', border: period === p ? '1px solid rgba(255,204,0,0.3)' : '1px solid rgba(255,255,255,0.06)', color: period === p ? '#ffcc00' : 'rgba(255,255,255,0.4)' }}>
              {p}
            </button>
          ))}
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {kpis.map((k) => (
          <div key={k.title} className="rounded-xl p-4" style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)' }}>
            <div className="flex items-center justify-between mb-3">
              <div className="w-9 h-9 rounded-lg flex items-center justify-center" style={{ background: `${k.color}15` }}><k.icon size={17} style={{ color: k.color }} /></div>
              <span className="flex items-center gap-0.5 text-xs font-semibold text-emerald-400"><ArrowUpRight size={13} />{k.change}</span>
            </div>
            <p className="text-2xl font-bold text-white">{k.value}</p>
            <p className="text-[11px] mt-0.5" style={{ color: 'rgba(255,255,255,0.35)' }}>{k.title}</p>
          </div>
        ))}
      </div>

      {/* Daily Chart */}
      <div className="rounded-xl p-5" style={{ background: 'rgba(255,255,255,0.025)', border: '1px solid rgba(255,255,255,0.06)' }}>
        <h3 className="text-sm font-bold text-white/90 mb-4">Performance Diária</h3>
        <ResponsiveContainer width="100%" height={280}>
          <AreaChart data={DAILY_PERFORMANCE}>
            <defs>
              <linearGradient id="gImp" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#3b82f6" stopOpacity={0.3} /><stop offset="100%" stopColor="#3b82f6" stopOpacity={0} /></linearGradient>
              <linearGradient id="gClk" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#10b981" stopOpacity={0.3} /><stop offset="100%" stopColor="#10b981" stopOpacity={0} /></linearGradient>
            </defs>
            <XAxis dataKey="day" tick={{ fill: 'rgba(255,255,255,0.25)', fontSize: 10 }} axisLine={false} tickLine={false} />
            <YAxis tick={{ fill: 'rgba(255,255,255,0.25)', fontSize: 10 }} axisLine={false} tickLine={false} width={50} />
            <Tooltip content={<ChartTooltip />} />
            <Area type="monotone" dataKey="impressions" name="Impressões" stroke="#3b82f6" fill="url(#gImp)" strokeWidth={2} />
            <Area type="monotone" dataKey="clicks" name="Cliques" stroke="#10b981" fill="url(#gClk)" strokeWidth={2} />
          </AreaChart>
        </ResponsiveContainer>
      </div>

      {/* Campaigns + Channels */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Campaigns Table */}
        <div className="rounded-xl p-5" style={{ background: 'rgba(255,255,255,0.025)', border: '1px solid rgba(255,255,255,0.06)' }}>
          <h3 className="text-sm font-bold text-white/90 mb-4">Campanhas</h3>
          <div className="space-y-2">
            {CAMPAIGNS.map((c) => {
              const st = STATUS_STYLE[c.status];
              const progress = Math.round((c.spent / c.budget) * 100);
              return (
                <div key={c.id} className="p-3 rounded-lg" style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.04)' }}>
                  <div className="flex items-center justify-between mb-2">
                    <p className="text-xs font-semibold text-white/90">{c.name}</p>
                    <span className="text-[10px] px-2 py-0.5 rounded-lg font-semibold" style={{ background: st.bg, color: st.text }}>{st.label}</span>
                  </div>
                  <div className="flex items-center gap-4 text-[10px] text-white/40 mb-2">
                    <span>CTR: <strong className="text-white/70">{c.ctr}%</strong></span>
                    <span>CPA: <strong className="text-white/70">R$ {c.cpa.toFixed(2)}</strong></span>
                    <span>ROI: <strong className="text-emerald-400">{c.roi}%</strong></span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="flex-1 h-1.5 rounded-full" style={{ background: 'rgba(255,255,255,0.06)' }}>
                      <div className="h-full rounded-full" style={{ width: `${progress}%`, background: progress >= 90 ? '#ef4444' : '#3b82f6' }} />
                    </div>
                    <span className="text-[10px] text-white/40">{progress}% do budget</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Channel Performance */}
        <div className="rounded-xl p-5" style={{ background: 'rgba(255,255,255,0.025)', border: '1px solid rgba(255,255,255,0.06)' }}>
          <h3 className="text-sm font-bold text-white/90 mb-4">Performance por Canal</h3>
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={CHANNEL_PERFORMANCE} layout="vertical" barCategoryGap="20%">
              <XAxis type="number" tick={{ fill: 'rgba(255,255,255,0.25)', fontSize: 10 }} axisLine={false} tickLine={false} tickFormatter={(v) => `${v / 1000}K`} />
              <YAxis type="category" dataKey="channel" tick={{ fill: 'rgba(255,255,255,0.5)', fontSize: 11 }} axisLine={false} tickLine={false} width={100} />
              <Tooltip content={<ChartTooltip />} />
              <Bar dataKey="impressions" name="Impressões" radius={[0, 6, 6, 0]} barSize={16}>
                {CHANNEL_PERFORMANCE.map((ch, i) => <Cell key={i} fill={ch.color} fillOpacity={0.7} />)}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
