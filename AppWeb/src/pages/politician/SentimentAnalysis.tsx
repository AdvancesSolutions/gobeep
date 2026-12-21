import { useState, useEffect } from 'react';
import {
  Activity, TrendingUp, TrendingDown, ThumbsUp, ThumbsDown,
  Minus, MessageSquare, Users, ArrowUpRight
} from 'lucide-react';
import {
  AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell
} from 'recharts';

/* ──── Mock Data ──── */
const generateSentimentData = () =>
  Array.from({ length: 20 }, (_, i) => ({
    time: `-${20 - i}m`,
    positivo: Math.floor(40 + Math.random() * 25),
    neutro: Math.floor(15 + Math.random() * 15),
    negativo: Math.floor(10 + Math.random() * 20),
  }));

const TOPICS = [
  { topic: 'Saúde Pública', positive: 72, neutral: 18, negative: 10, mentions: 1240 },
  { topic: 'Educação', positive: 68, neutral: 22, negative: 10, mentions: 980 },
  { topic: 'Segurança', positive: 35, neutral: 20, negative: 45, mentions: 1560 },
  { topic: 'Transporte', positive: 28, neutral: 30, negative: 42, mentions: 870 },
  { topic: 'Economia Local', positive: 55, neutral: 25, negative: 20, mentions: 640 },
  { topic: 'Meio Ambiente', positive: 61, neutral: 24, negative: 15, mentions: 420 },
];

const RECENT_REACTIONS = [
  { text: '"Ótima iniciativa na saúde!"', sentiment: 'positive', time: 'há 2 min', source: 'BeepApp TV' },
  { text: '"Falta muito investimento em segurança"', sentiment: 'negative', time: 'há 5 min', source: 'BeepApp TV' },
  { text: '"O transporte melhorou um pouco"', sentiment: 'neutral', time: 'há 8 min', source: 'Chat TV' },
  { text: '"Parabéns pela escola nova!"', sentiment: 'positive', time: 'há 12 min', source: 'BeepApp TV' },
  { text: '"Precisamos de mais praças"', sentiment: 'neutral', time: 'há 18 min', source: 'Chat TV' },
  { text: '"As ruas estão cheias de buracos!"', sentiment: 'negative', time: 'há 25 min', source: 'BeepApp TV' },
];

const SENTIMENT_COLORS = { positive: '#10b981', neutral: '#f59e0b', negative: '#ef4444' };
const SENTIMENT_ICONS = { positive: ThumbsUp, neutral: Minus, negative: ThumbsDown };
const SENTIMENT_LABELS = { positive: 'Positivo', neutral: 'Neutro', negative: 'Negativo' };

const ChartTooltip = ({ active, payload, label }: any) => {
  if (!active || !payload?.length) return null;
  return (
    <div style={{ background: 'rgba(14,14,20,0.95)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 10, padding: '10px 14px', boxShadow: '0 8px 32px rgba(0,0,0,0.5)' }}>
      <p style={{ color: '#fff', fontSize: 12, fontWeight: 600, marginBottom: 6 }}>{label}</p>
      {payload.map((p: any, i: number) => (
        <p key={i} style={{ color: p.color, fontSize: 11 }}>{p.name}: <strong>{p.value}%</strong></p>
      ))}
    </div>
  );
};

export default function SentimentAnalysis() {
  const [sentimentData, setSentimentData] = useState(generateSentimentData);
  const [overallSentiment, setOverallSentiment] = useState({ positive: 52, neutral: 28, negative: 20 });

  useEffect(() => {
    const interval = setInterval(() => {
      setSentimentData(generateSentimentData());
      setOverallSentiment({
        positive: 45 + Math.floor(Math.random() * 15),
        neutral: 20 + Math.floor(Math.random() * 15),
        negative: 15 + Math.floor(Math.random() * 15),
      });
    }, 4000);
    return () => clearInterval(interval);
  }, []);

  const pieData = [
    { name: 'Positivo', value: overallSentiment.positive, color: '#10b981' },
    { name: 'Neutro', value: overallSentiment.neutral, color: '#f59e0b' },
    { name: 'Negativo', value: overallSentiment.negative, color: '#ef4444' },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-end justify-between">
        <div>
          <h1 className="text-2xl font-extrabold text-white tracking-tight flex items-center gap-3">
            <Activity size={24} style={{ color: '#10b981' }} />
            Sentimento Popular
          </h1>
          <p className="text-xs mt-1" style={{ color: 'rgba(255,255,255,0.35)' }}>Análise em tempo real das reações do público durante pronunciamentos e ações do mandato</p>
        </div>
        <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg" style={{ background: 'rgba(16,185,129,0.12)', border: '1px solid rgba(16,185,129,0.2)' }}>
          <div className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
          <span className="text-xs font-semibold text-emerald-400">Monitorando ao vivo</span>
        </div>
      </div>

      {/* Overall KPIs */}
      <div className="grid grid-cols-3 gap-4">
        {(['positive', 'neutral', 'negative'] as const).map((key) => {
          const Icon = SENTIMENT_ICONS[key];
          const color = SENTIMENT_COLORS[key];
          const value = overallSentiment[key];
          return (
            <div key={key} className="rounded-xl p-5 text-center" style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)' }}>
              <div className="w-12 h-12 rounded-xl flex items-center justify-center mx-auto mb-3" style={{ background: `${color}15` }}>
                <Icon size={22} style={{ color }} />
              </div>
              <p className="text-3xl font-bold text-white">{value}%</p>
              <p className="text-xs mt-1" style={{ color: 'rgba(255,255,255,0.4)' }}>{SENTIMENT_LABELS[key]}</p>
            </div>
          );
        })}
      </div>

      {/* Chart + Pie */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 rounded-xl p-5" style={{ background: 'rgba(255,255,255,0.025)', border: '1px solid rgba(255,255,255,0.06)' }}>
          <h3 className="text-sm font-bold text-white/90 mb-4">Evolução do Sentimento (Últimos 20 min)</h3>
          <ResponsiveContainer width="100%" height={260}>
            <AreaChart data={sentimentData}>
              <defs>
                <linearGradient id="gPos" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#10b981" stopOpacity={0.3} /><stop offset="100%" stopColor="#10b981" stopOpacity={0} /></linearGradient>
                <linearGradient id="gNeu" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#f59e0b" stopOpacity={0.2} /><stop offset="100%" stopColor="#f59e0b" stopOpacity={0} /></linearGradient>
                <linearGradient id="gNeg" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#ef4444" stopOpacity={0.3} /><stop offset="100%" stopColor="#ef4444" stopOpacity={0} /></linearGradient>
              </defs>
              <XAxis dataKey="time" tick={{ fill: 'rgba(255,255,255,0.2)', fontSize: 10 }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fill: 'rgba(255,255,255,0.2)', fontSize: 10 }} axisLine={false} tickLine={false} width={30} />
              <Tooltip content={<ChartTooltip />} />
              <Area type="monotone" dataKey="positivo" name="Positivo" stroke="#10b981" fill="url(#gPos)" strokeWidth={2} />
              <Area type="monotone" dataKey="neutro" name="Neutro" stroke="#f59e0b" fill="url(#gNeu)" strokeWidth={1.5} />
              <Area type="monotone" dataKey="negativo" name="Negativo" stroke="#ef4444" fill="url(#gNeg)" strokeWidth={2} />
            </AreaChart>
          </ResponsiveContainer>
        </div>

        <div className="rounded-xl p-5" style={{ background: 'rgba(255,255,255,0.025)', border: '1px solid rgba(255,255,255,0.06)' }}>
          <h3 className="text-sm font-bold text-white/90 mb-4">Distribuição Geral</h3>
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
                <span className="text-white/80 font-semibold">{d.value}%</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Topics + Reactions */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Topics */}
        <div className="rounded-xl p-5" style={{ background: 'rgba(255,255,255,0.025)', border: '1px solid rgba(255,255,255,0.06)' }}>
          <h3 className="text-sm font-bold text-white/90 mb-4">Sentimento por Tema</h3>
          <div className="space-y-3">
            {TOPICS.map((t) => (
              <div key={t.topic}>
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-xs font-medium text-white/80">{t.topic}</span>
                  <span className="text-[10px] text-white/30">{t.mentions} menções</span>
                </div>
                <div className="flex h-2 rounded-full overflow-hidden" style={{ background: 'rgba(255,255,255,0.06)' }}>
                  <div className="h-full" style={{ width: `${t.positive}%`, background: '#10b981' }} />
                  <div className="h-full" style={{ width: `${t.neutral}%`, background: '#f59e0b' }} />
                  <div className="h-full" style={{ width: `${t.negative}%`, background: '#ef4444' }} />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Recent reactions */}
        <div className="rounded-xl p-5" style={{ background: 'rgba(255,255,255,0.025)', border: '1px solid rgba(255,255,255,0.06)' }}>
          <h3 className="text-sm font-bold text-white/90 mb-4">Reações Recentes</h3>
          <div className="space-y-2">
            {RECENT_REACTIONS.map((r, i) => {
              const color = SENTIMENT_COLORS[r.sentiment as keyof typeof SENTIMENT_COLORS];
              const Icon = SENTIMENT_ICONS[r.sentiment as keyof typeof SENTIMENT_ICONS];
              return (
                <div key={i} className="flex items-center gap-3 p-3 rounded-lg" style={{ background: 'rgba(255,255,255,0.02)' }}>
                  <div className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0" style={{ background: `${color}15` }}>
                    <Icon size={14} style={{ color }} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs text-white/70 truncate">{r.text}</p>
                    <p className="text-[10px] text-white/30">{r.source}</p>
                  </div>
                  <span className="text-[10px] text-white/25 shrink-0">{r.time}</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
