import { useState } from 'react';
import {
  FileText, DollarSign, TrendingUp, CheckCircle, Clock,
  ArrowUpRight, Building, Briefcase, Heart
} from 'lucide-react';
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell,
  PieChart, Pie
} from 'recharts';

/* ──── Mock Data ──── */
const BUDGET_ALLOCATION = [
  { area: 'Saúde', allocated: 280000, spent: 215000, color: '#10b981' },
  { area: 'Educação', allocated: 220000, spent: 198000, color: '#3b82f6' },
  { area: 'Infraestrutura', allocated: 180000, spent: 142000, color: '#f59e0b' },
  { area: 'Segurança', allocated: 150000, spent: 128000, color: '#ef4444' },
  { area: 'Social', allocated: 120000, spent: 95000, color: '#8b5cf6' },
  { area: 'Cultura/Esporte', allocated: 50000, spent: 38000, color: '#ec4899' },
];

const PROJECTS = [
  { name: 'Reforma da UBS Vila Nova', area: 'Saúde', budget: 'R$ 85.000', status: 'done', progress: 100, date: '15/07/2026' },
  { name: 'Construção de Creche Jardim', area: 'Educação', budget: 'R$ 120.000', status: 'progress', progress: 68, date: '30/09/2026' },
  { name: 'Pavimentação Rua das Flores', area: 'Infraestrutura', budget: 'R$ 45.000', status: 'progress', progress: 42, date: '15/10/2026' },
  { name: 'Programa Bolsa Esporte', area: 'Cultura/Esporte', budget: 'R$ 25.000', status: 'done', progress: 100, date: '01/06/2026' },
  { name: 'Câmeras de Segurança — Centro', area: 'Segurança', budget: 'R$ 68.000', status: 'progress', progress: 85, date: '20/08/2026' },
  { name: 'Cesta Básica Solidária', area: 'Social', budget: 'R$ 35.000', status: 'done', progress: 100, date: '01/08/2026' },
  { name: 'Reforma Praça Central', area: 'Infraestrutura', budget: 'R$ 92.000', status: 'planned', progress: 0, date: '01/11/2026' },
  { name: 'Compra de Ambulância', area: 'Saúde', budget: 'R$ 180.000', status: 'planned', progress: 0, date: '01/12/2026' },
];

const STATUS_STYLE: Record<string, { bg: string; text: string; label: string; icon: any }> = {
  done: { bg: 'rgba(16,185,129,0.12)', text: '#34d399', label: 'Concluído', icon: CheckCircle },
  progress: { bg: 'rgba(59,130,246,0.12)', text: '#60a5fa', label: 'Em Andamento', icon: TrendingUp },
  planned: { bg: 'rgba(107,114,128,0.12)', text: '#9ca3af', label: 'Planejado', icon: Clock },
};

const ChartTooltip = ({ active, payload, label }: any) => {
  if (!active || !payload?.length) return null;
  return (
    <div style={{ background: 'rgba(14,14,20,0.95)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 10, padding: '10px 14px', boxShadow: '0 8px 32px rgba(0,0,0,0.5)' }}>
      <p style={{ color: '#fff', fontSize: 12, fontWeight: 600, marginBottom: 6 }}>{label}</p>
      {payload.map((p: any, i: number) => (
        <p key={i} style={{ color: p.color || '#fff', fontSize: 11 }}>{p.name}: <strong>R$ {(p.value / 1000).toFixed(0)}K</strong></p>
      ))}
    </div>
  );
};

export default function Transparency() {
  const [filter, setFilter] = useState<'all' | 'done' | 'progress' | 'planned'>('all');

  const totalAllocated = BUDGET_ALLOCATION.reduce((s, b) => s + b.allocated, 0);
  const totalSpent = BUDGET_ALLOCATION.reduce((s, b) => s + b.spent, 0);
  const filteredProjects = PROJECTS.filter((p) => filter === 'all' || p.status === filter);

  const kpis = [
    { title: 'Orçamento Total', value: `R$ ${(totalAllocated / 1000).toFixed(0)}K`, icon: DollarSign, color: '#ffcc00' },
    { title: 'Executado', value: `R$ ${(totalSpent / 1000).toFixed(0)}K`, icon: TrendingUp, color: '#10b981' },
    { title: 'Projetos Concluídos', value: PROJECTS.filter(p => p.status === 'done').length.toString(), icon: CheckCircle, color: '#3b82f6' },
    { title: 'Em Andamento', value: PROJECTS.filter(p => p.status === 'progress').length.toString(), icon: Clock, color: '#f59e0b' },
  ];

  const pieData = BUDGET_ALLOCATION.map((b) => ({ name: b.area, value: b.allocated, color: b.color }));

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-extrabold text-white tracking-tight flex items-center gap-3">
          <FileText size={24} style={{ color: '#ffcc00' }} />
          Prestação de Contas
        </h1>
        <p className="text-xs mt-1" style={{ color: 'rgba(255,255,255,0.35)' }}>Transparência total: orçamento, projetos e investimentos do mandato</p>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {kpis.map((k) => (
          <div key={k.title} className="rounded-xl p-4" style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)' }}>
            <div className="w-9 h-9 rounded-lg flex items-center justify-center mb-3" style={{ background: `${k.color}15` }}>
              <k.icon size={17} style={{ color: k.color }} />
            </div>
            <p className="text-2xl font-bold text-white">{k.value}</p>
            <p className="text-[11px] mt-0.5" style={{ color: 'rgba(255,255,255,0.35)' }}>{k.title}</p>
          </div>
        ))}
      </div>

      {/* Budget Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 rounded-xl p-5" style={{ background: 'rgba(255,255,255,0.025)', border: '1px solid rgba(255,255,255,0.06)' }}>
          <h3 className="text-sm font-bold text-white/90 mb-4">Orçamento vs Executado por Área</h3>
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={BUDGET_ALLOCATION} barCategoryGap="25%">
              <XAxis dataKey="area" tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 11 }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fill: 'rgba(255,255,255,0.25)', fontSize: 10 }} axisLine={false} tickLine={false} width={50} tickFormatter={(v) => `${v / 1000}K`} />
              <Tooltip content={<ChartTooltip />} />
              <Bar dataKey="allocated" name="Orçado" fill="rgba(255,255,255,0.08)" radius={[4, 4, 0, 0]} barSize={20} />
              <Bar dataKey="spent" name="Executado" radius={[4, 4, 0, 0]} barSize={20}>
                {BUDGET_ALLOCATION.map((b, i) => <Cell key={i} fill={b.color} fillOpacity={0.8} />)}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="rounded-xl p-5" style={{ background: 'rgba(255,255,255,0.025)', border: '1px solid rgba(255,255,255,0.06)' }}>
          <h3 className="text-sm font-bold text-white/90 mb-4">Distribuição Orçamentária</h3>
          <ResponsiveContainer width="100%" height={160}>
            <PieChart>
              <Pie data={pieData} dataKey="value" cx="50%" cy="50%" innerRadius={45} outerRadius={65} paddingAngle={3} strokeWidth={0}>
                {pieData.map((d, i) => <Cell key={i} fill={d.color} />)}
              </Pie>
              <Tooltip content={<ChartTooltip />} />
            </PieChart>
          </ResponsiveContainer>
          <div className="space-y-1.5 mt-3">
            {pieData.map((d) => (
              <div key={d.name} className="flex items-center gap-2 text-xs">
                <div className="w-2 h-2 rounded-full" style={{ background: d.color }} />
                <span className="text-white/60 flex-1">{d.name}</span>
                <span className="text-white/80 font-semibold">R$ {(d.value / 1000).toFixed(0)}K</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Projects */}
      <div className="rounded-xl p-5" style={{ background: 'rgba(255,255,255,0.025)', border: '1px solid rgba(255,255,255,0.06)' }}>
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-bold text-white/90">Projetos e Investimentos ({filteredProjects.length})</h3>
          <div className="flex gap-1">
            {([['all', 'Todos'], ['done', 'Concluídos'], ['progress', 'Em Andamento'], ['planned', 'Planejados']] as const).map(([key, label]) => (
              <button key={key} onClick={() => setFilter(key)} className="px-3 py-1 rounded-lg text-[10px] font-semibold transition-all" style={{ background: filter === key ? 'rgba(255,204,0,0.12)' : 'rgba(255,255,255,0.03)', border: filter === key ? '1px solid rgba(255,204,0,0.3)' : '1px solid rgba(255,255,255,0.06)', color: filter === key ? '#ffcc00' : 'rgba(255,255,255,0.4)' }}>
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          {filteredProjects.map((p) => {
            const st = STATUS_STYLE[p.status];
            const Icon = st.icon;
            return (
              <div key={p.name} className="flex items-center gap-4 p-3 rounded-lg" style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.04)' }}>
                <div className="w-10 h-10 rounded-lg flex items-center justify-center shrink-0" style={{ background: st.bg }}>
                  <Icon size={16} style={{ color: st.text }} />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-semibold text-white/90">{p.name}</p>
                  <p className="text-[10px] text-white/35">{p.area} · Prazo: {p.date}</p>
                </div>
                <span className="text-xs font-bold text-white/70">{p.budget}</span>
                {p.progress > 0 && (
                  <div className="w-20 flex items-center gap-2">
                    <div className="flex-1 h-1.5 rounded-full" style={{ background: 'rgba(255,255,255,0.06)' }}>
                      <div className="h-full rounded-full transition-all" style={{ width: `${p.progress}%`, background: st.text }} />
                    </div>
                    <span className="text-[10px] text-white/40">{p.progress}%</span>
                  </div>
                )}
                <span className="text-[10px] px-2 py-1 rounded-lg font-semibold" style={{ background: st.bg, color: st.text }}>{st.label}</span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
