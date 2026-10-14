import { useState } from 'react';
import {
  DollarSign, TrendingUp, ArrowUpRight, ArrowDownRight, PieChart as PieIcon,
  BarChart3, Clock, Percent, Target, Users
} from 'lucide-react';
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell,
  PieChart, Pie, AreaChart, Area
} from 'recharts';

/* ──── Mock Data ──── */
const MONTHLY_REVENUE = [
  { month: 'Jan', receita: 42000, meta: 45000 },
  { month: 'Fev', receita: 48000, meta: 45000 },
  { month: 'Mar', receita: 51000, meta: 50000 },
  { month: 'Abr', receita: 47000, meta: 50000 },
  { month: 'Mai', receita: 56000, meta: 55000 },
  { month: 'Jun', receita: 62000, meta: 55000 },
  { month: 'Jul', receita: 58000, meta: 60000 },
  { month: 'Ago', receita: 71000, meta: 65000 },
];

const REVENUE_BY_SOURCE = [
  { name: 'Anúncios TV', value: 45, color: '#3b82f6' },
  { name: 'Patrocínios', value: 25, color: '#ffcc00' },
  { name: 'Beepix / Vouchers', value: 15, color: '#10b981' },
  { name: 'Programático', value: 10, color: '#8b5cf6' },
  { name: 'Outros', value: 5, color: '#6b7280' },
];

const SPONSORS = [
  { name: 'Coca-Cola Brasil', contract: 'R$ 28.000/mês', status: 'active', programs: ['Jornal da Noite', 'Show da Manhã'], months: 6 },
  { name: 'Itaú Unibanco', contract: 'R$ 22.000/mês', status: 'active', programs: ['Esporte Total'], months: 12 },
  { name: 'Ambev', contract: 'R$ 18.500/mês', status: 'active', programs: ['Futebol ao Vivo'], months: 3 },
  { name: 'Magazine Luiza', contract: 'R$ 15.000/mês', status: 'pending', programs: ['Tarde Musical'], months: 0 },
  { name: 'Natura', contract: 'R$ 12.000/mês', status: 'ended', programs: ['Talk Noturno'], months: 0 },
];

const STATUS_STYLE: Record<string, { bg: string; text: string; label: string }> = {
  active: { bg: 'rgba(16,185,129,0.12)', text: '#34d399', label: 'Ativo' },
  pending: { bg: 'rgba(245,158,11,0.12)', text: '#fbbf24', label: 'Pendente' },
  ended: { bg: 'rgba(107,114,128,0.12)', text: '#9ca3af', label: 'Encerrado' },
};

const ChartTooltip = ({ active, payload, label }: any) => {
  if (!active || !payload?.length) return null;
  return (
    <div style={{ background: 'rgba(14,14,20,0.95)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 10, padding: '10px 14px', boxShadow: '0 8px 32px rgba(0,0,0,0.5)' }}>
      <p style={{ color: '#fff', fontSize: 12, fontWeight: 600, marginBottom: 6 }}>{label}</p>
      {payload.map((p: any, i: number) => (
        <p key={i} style={{ color: p.color || '#fff', fontSize: 11 }}>{p.name}: <strong>R$ {p.value.toLocaleString()}</strong></p>
      ))}
    </div>
  );
};

export default function Revenue() {
  const totalRevenue = MONTHLY_REVENUE.reduce((sum, m) => sum + m.receita, 0);
  const totalMeta = MONTHLY_REVENUE.reduce((sum, m) => sum + m.meta, 0);
  const pctMeta = Math.round((totalRevenue / totalMeta) * 100);

  const kpis = [
    { title: 'Receita Acumulada', value: `R$ ${(totalRevenue / 1000).toFixed(0)}K`, icon: DollarSign, color: '#10b981', change: '+18%', up: true },
    { title: 'Meta Anual', value: `${pctMeta}%`, icon: Target, color: '#ffcc00', change: `${pctMeta > 100 ? '+' : ''}${pctMeta - 100}%`, up: pctMeta >= 100 },
    { title: 'Patrocinadores Ativos', value: '3', icon: Users, color: '#3b82f6', change: '+1', up: true },
    { title: 'Ticket Médio Mensal', value: `R$ ${Math.round(totalRevenue / 8 / 1000)}K`, icon: BarChart3, color: '#8b5cf6', change: '+5%', up: true },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-extrabold text-white tracking-tight flex items-center gap-3">
          <DollarSign size={24} style={{ color: '#10b981' }} />
          Receita & Patrocínios
        </h1>
        <p className="text-xs mt-1" style={{ color: 'rgba(255,255,255,0.35)' }}>Faturamento, metas e contratos de patrocínio</p>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {kpis.map((k) => (
          <div key={k.title} className="rounded-xl p-4" style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)' }}>
            <div className="flex items-center justify-between mb-3">
              <div className="w-9 h-9 rounded-lg flex items-center justify-center" style={{ background: `${k.color}15` }}>
                <k.icon size={17} style={{ color: k.color }} />
              </div>
              <span className={`flex items-center gap-0.5 text-xs font-semibold ${k.up ? 'text-emerald-400' : 'text-red-400'}`}>
                {k.up ? <ArrowUpRight size={13} /> : <ArrowDownRight size={13} />}{k.change}
              </span>
            </div>
            <p className="text-2xl font-bold text-white">{k.value}</p>
            <p className="text-[11px] mt-0.5" style={{ color: 'rgba(255,255,255,0.35)' }}>{k.title}</p>
          </div>
        ))}
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Monthly Revenue */}
        <div className="lg:col-span-2 rounded-xl p-5" style={{ background: 'rgba(255,255,255,0.025)', border: '1px solid rgba(255,255,255,0.06)' }}>
          <h3 className="text-sm font-bold text-white/90 mb-4">Receita Mensal vs Meta</h3>
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={MONTHLY_REVENUE} barCategoryGap="20%">
              <XAxis dataKey="month" tick={{ fill: 'rgba(255,255,255,0.3)', fontSize: 11 }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fill: 'rgba(255,255,255,0.3)', fontSize: 10 }} axisLine={false} tickLine={false} width={50} tickFormatter={(v) => `${v / 1000}K`} />
              <Tooltip content={<ChartTooltip />} />
              <Bar dataKey="meta" name="Meta" fill="rgba(255,255,255,0.08)" radius={[4, 4, 0, 0]} barSize={22} />
              <Bar dataKey="receita" name="Receita" radius={[4, 4, 0, 0]} barSize={22}>
                {MONTHLY_REVENUE.map((m, i) => (
                  <Cell key={i} fill={m.receita >= m.meta ? '#10b981' : '#f59e0b'} fillOpacity={0.8} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Revenue by Source */}
        <div className="rounded-xl p-5" style={{ background: 'rgba(255,255,255,0.025)', border: '1px solid rgba(255,255,255,0.06)' }}>
          <h3 className="text-sm font-bold text-white/90 mb-4">Receita por Fonte</h3>
          <ResponsiveContainer width="100%" height={160}>
            <PieChart>
              <Pie data={REVENUE_BY_SOURCE} dataKey="value" cx="50%" cy="50%" innerRadius={45} outerRadius={65} paddingAngle={3} strokeWidth={0}>
                {REVENUE_BY_SOURCE.map((d, i) => <Cell key={i} fill={d.color} />)}
              </Pie>
              <Tooltip content={<ChartTooltip />} />
            </PieChart>
          </ResponsiveContainer>
          <div className="space-y-1.5 mt-2">
            {REVENUE_BY_SOURCE.map((d) => (
              <div key={d.name} className="flex items-center gap-2 text-xs">
                <div className="w-2 h-2 rounded-full" style={{ background: d.color }} />
                <span className="text-white/60 flex-1">{d.name}</span>
                <span className="text-white/80 font-semibold">{d.value}%</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Sponsors Table */}
      <div className="rounded-xl p-5" style={{ background: 'rgba(255,255,255,0.025)', border: '1px solid rgba(255,255,255,0.06)' }}>
        <h3 className="text-sm font-bold text-white/90 mb-4">Patrocinadores</h3>
        <div className="space-y-2">
          {SPONSORS.map((s) => {
            const st = STATUS_STYLE[s.status];
            return (
              <div key={s.name} className="flex items-center gap-4 p-3 rounded-lg" style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.04)' }}>
                <div className="w-10 h-10 rounded-lg flex items-center justify-center shrink-0" style={{ background: 'rgba(255,255,255,0.06)' }}>
                  <span className="text-lg font-bold text-white/40">{s.name[0]}</span>
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-semibold text-white/90">{s.name}</p>
                  <p className="text-[10px] text-white/35">{s.programs.join(' · ')}</p>
                </div>
                <span className="text-xs font-bold text-white/70">{s.contract}</span>
                {s.months > 0 && <span className="text-[10px] text-white/30">{s.months} meses</span>}
                <span className="text-[10px] px-2 py-1 rounded-lg font-semibold" style={{ background: st.bg, color: st.text }}>{st.label}</span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
