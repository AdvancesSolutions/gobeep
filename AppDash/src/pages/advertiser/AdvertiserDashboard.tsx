import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  CartesianGrid,
  Line,
  LineChart,
  XAxis,
  YAxis,
} from "recharts";
import {
  ArrowLeft,
  BarChart3,
  Building2,
  Check,
  Megaphone,
  Pause,
  PencilLine,
  Play,
  Plus,
  Users,
  UserCheck,
  Mail,
  Phone,
  MessageCircle,
  LogOut,
} from "lucide-react";
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import { initialLeads, Lead, LeadStatus, Campaign } from "@/data/advertisers";
import { io } from "socket.io-client";
import { useEffect } from "react";

const getSocketUrl = () => {
  if (typeof window !== "undefined") {
    if (window.location.hostname.includes("gobeep.com.br") || window.location.protocol === "https:") {
      return "https://api.gobeep.com.br";
    }
    return `http://${window.location.hostname || "localhost"}:3002`;
  }
  return "https://api.gobeep.com.br";
};

const socket = io(getSocketUrl(), {
  transports: ["websocket", "polling"],
  autoConnect: true,
});

type Tab = "metrics" | "ads" | "audience" | "leads" | "company";

// initialLeads and Lead types are now imported from data/advertisers.ts

const tabs = [
  { id: "metrics" as Tab, label: "Métricas", icon: BarChart3 },
  { id: "ads" as Tab, label: "Anúncios", icon: Megaphone },
  { id: "leads" as Tab, label: "Leads", icon: UserCheck },
  { id: "audience" as Tab, label: "Audiência", icon: Users },
  { id: "company" as Tab, label: "Empresa", icon: Building2 },
];

const initialCampaigns: Campaign[] = [
  {
    id: "c1",
    advertiserId: "adv1",
    programIds: ["g1"],
    startDate: "2026-03-10",
    endDate: "2026-04-05",
    ctr: 2.6,
    name: "Festival de Inverno",
    status: "paused",
    impressions: 182400,
    clicks: 6120,
    reach: 87400,
    budget: 24000,
    spent: 16800,
  },
  {
    id: "c2",
    advertiserId: "adv1",
    programIds: ["g1"],
    startDate: "2026-03-15",
    endDate: "2026-04-12",
    ctr: 3.1,
    name: "Semana do Esporte",
    status: "paused",
    impressions: 128900,
    clicks: 3840,
    reach: 65200,
    budget: 18000,
    spent: 11250,
  },
  {
    id: "c3",
    advertiserId: "adv1",
    programIds: ["g1"],
    startDate: "2026-03-01",
    endDate: "2026-03-28",
    ctr: 1.9,
    name: "Lançamento Linha Premium",
    status: "paused",
    impressions: 98600,
    clicks: 2750,
    reach: 43800,
    budget: 20000,
    spent: 14600,
  },
];

// Canais de anúncio com preço base por 1000 impressões (CPM)
const AD_CHANNELS = [
  { id: 'all',      name: '📺 Todos os Canais',         cpm: 2800 },
  { id: 'news',     name: '🗞️ Jornalismo',               cpm: 3200 },
  { id: 'sports',   name: '⚽ Esportes',                 cpm: 4500 },
  { id: 'kids',     name: '🧸 Infantil',                 cpm: 2100 },
  { id: 'music',    name: '🎵 Entretenimento',           cpm: 2600 },
  { id: 'regional', name: '🏙️ Regional',                 cpm: 1800 },
];

// Multiplicador de preço por formato
const FORMAT_MULTIPLIERS: Record<string, number> = {
  'L_BAR':      1.2,
  'L_BAR_FULL': 1.5,
  'OVERLAY':    1.8,
};

interface CampaignAdConfig {
  layoutId: string;
  channelId: string;
  adImageUrl: string;
  targetUrl: string;
}

const DEFAULT_CONFIG: CampaignAdConfig = {
  layoutId: 'OVERLAY',
  channelId: 'all',
  adImageUrl: 'https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&q=80&w=1200',
  targetUrl: 'https://example.com',
};

function calcEstimatedCost(layoutId: string, channelId: string, impressions: number): number {
  const channel = AD_CHANNELS.find(c => c.id === channelId) || AD_CHANNELS[0];
  const multiplier = FORMAT_MULTIPLIERS[layoutId] ?? 1.0;
  return Math.round((impressions / 1000) * channel.cpm * multiplier);
}

const audiencePrograms = [
  { id: "p1", name: "Manhã em Movimento", reach: 48200, affinity: 78, share: 32 },
  { id: "p2", name: "Jornal da Cidade", reach: 55600, affinity: 71, share: 28 },
  { id: "p3", name: "Top Hits Night", reach: 41800, affinity: 83, share: 24 },
  { id: "p4", name: "Esporte Total", reach: 39200, affinity: 69, share: 19 },
];

const performanceTimeline = [
  { day: "10/03", impressions: 12400, clicks: 320 },
  { day: "12/03", impressions: 16800, clicks: 390 },
  { day: "14/03", impressions: 15200, clicks: 360 },
  { day: "16/03", impressions: 19800, clicks: 450 },
  { day: "18/03", impressions: 21400, clicks: 520 },
  { day: "20/03", impressions: 18600, clicks: 430 },
  { day: "22/03", impressions: 23200, clicks: 610 },
  { day: "24/03", impressions: 20600, clicks: 540 },
];

const heatmapDays = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sab"];
const heatmapHours = ["06h", "09h", "12h", "15h", "18h", "21h"];
const heatmapMatrix = [
  [42, 55, 63, 58, 70, 48],
  [50, 64, 75, 69, 82, 56],
  [46, 60, 68, 61, 77, 52],
  [40, 58, 72, 66, 84, 60],
  [44, 62, 74, 70, 88, 64],
  [38, 54, 66, 59, 80, 58],
];

const performanceChartConfig = {
  impressions: {
    label: "Impressões",
    color: "hsl(var(--primary))",
  },
  clicks: {
    label: "Cliques",
    color: "hsl(var(--accent))",
  },
} satisfies ChartConfig;

const formatNumber = (value: number) => value.toLocaleString("pt-BR");
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

const AdvertiserDashboard = ({ onBack }: { onBack: () => void }) => {
  const [activeTab, setActiveTab] = useState<Tab>("metrics");
  const [campaigns, setCampaigns] = useState<Campaign[]>(initialCampaigns);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [leads, setLeads] = useState<Lead[]>(initialLeads);
  const [editingName, setEditingName] = useState("");
  const [editingBudget, setEditingBudget] = useState("0");
  const [newCampaignName, setNewCampaignName] = useState("");
  const [newCampaignBudget, setNewCampaignBudget] = useState("");
  const [newCampaignPeriod, setNewCampaignPeriod] = useState("");
  const [simBudget, setSimBudget] = useState("25000");
  const [simDays, setSimDays] = useState("30");
  const [simShare, setSimShare] = useState("28");
  const [liveInteractions, setLiveInteractions] = useState(0);
  const [adLayouts, setAdLayouts] = useState<{ id: string; name: string }[]>([]);
  const [campaignConfigs, setCampaignConfigs] = useState<Record<string, CampaignAdConfig>>(() => {
    try {
      const saved = sessionStorage.getItem('campaignConfigs');
      return saved ? JSON.parse(saved) : {};
    } catch { return {}; }
  });
  const [toast, setToast] = useState<{ msg: string; type: 'error' | 'success' } | null>(null);

  const showToast = (msg: string, type: 'error' | 'success' = 'success') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3500);
  };

  const getCampaignConfig = (campaignId: string): CampaignAdConfig => ({
    ...DEFAULT_CONFIG,
    ...campaignConfigs[campaignId],
  });

  const updateCampaignConfig = (campaignId: string, patch: Partial<CampaignAdConfig>) => {
    setCampaignConfigs(prev => {
      const next = { ...prev, [campaignId]: { ...DEFAULT_CONFIG, ...prev[campaignId], ...patch } };
      try { sessionStorage.setItem('campaignConfigs', JSON.stringify(next)); } catch {}
      return next;
    });
  };

  useEffect(() => {
    socket.on('new_lead', (leadData: Lead) => {
      setLeads((prev) => [leadData, ...prev]);
      setLiveInteractions((prev) => prev + 1);
    });

    socket.on('new_recognition', () => {
      setLiveInteractions((prev) => prev + 1);
    });

    socket.on('poll_vote', () => {
      setLiveInteractions((prev) => prev + 1);
    });

    return () => {
      socket.off('new_lead');
      socket.off('new_recognition');
      socket.off('poll_vote');
    };
  }, []);

  useEffect(() => {
    // Restaurar estados da sessão
    try {
      const savedStatuses = sessionStorage.getItem('campaignStatuses');
      if (savedStatuses) {
        const statuses: Record<string, 'active' | 'paused'> = JSON.parse(savedStatuses);
        setCampaigns(prev => prev.map(c => statuses[c.id] ? { ...c, status: statuses[c.id] } : c));
      }
    } catch {}

    fetch(`${getSocketUrl()}/admin/layouts`)
      .then(r => r.ok ? r.json() : [])
      .then((data: { id: string; name: string }[]) => setAdLayouts(data))
      .catch(() => {});

    socket.on('layouts_updated', (data: { id: string; name: string }[]) => setAdLayouts(data));

    socket.on('campaign_status_sync', (data: { campaignId: string; status: 'active' | 'paused' }) => {
      if (data?.campaignId) {
        setCampaigns((prev) => {
          const next = prev.map((c) => (c.id === data.campaignId ? { ...c, status: data.status } : c));
          try {
            const statuses: Record<string, string> = {};
            next.forEach(c => { statuses[c.id] = c.status; });
            sessionStorage.setItem('campaignStatuses', JSON.stringify(statuses));
          } catch {}
          return next;
        });
      }
    });

    socket.on('active_ads_update', (activeAds: { campaignId: string }[]) => {
      if (Array.isArray(activeAds)) {
        const activeIds = new Set(activeAds.map(a => a.campaignId));
        setCampaigns((prev) => prev.map((c) => activeIds.has(c.id) ? { ...c, status: 'active' } : c));
      }
    });

    socket.emit('get_active_ads');

    return () => { 
      socket.off('layouts_updated');
      socket.off('campaign_status_sync');
      socket.off('active_ads_update');
    };
  }, []);

  const companyProfile = {
    name: "Coca-Cola Brasil",
    contact: "midia@cocacola.com.br",
    phone: "+55 11 99999-0000",
    website: "www.cocacola.com.br",
    city: "São Paulo, SP",
  };

  const activeCampaigns = campaigns.filter((c) => c.status === "active");
  const totals = useMemo(() => {
    const impressions = activeCampaigns.reduce((sum, c) => sum + c.impressions, 0);
    const clicks = activeCampaigns.reduce((sum, c) => sum + c.clicks, 0);
    const reach = activeCampaigns.reduce((sum, c) => sum + c.reach, 0);
    const roi = activeCampaigns.length
      ? +(activeCampaigns.reduce((sum, c) => sum + c.ctr, 0) / activeCampaigns.length).toFixed(2)
      : 0;
    return { impressions, clicks, reach, roi };
  }, [activeCampaigns]);

  const qualityInsights = useMemo(
    () =>
      activeCampaigns.map((campaign) => {
        const scoreBase = 58 + campaign.ctr * 12 + campaign.clicks / 700;
        const score = clamp(Math.round(scoreBase), 60, 98);
        const risk = score < 72 ? "alto" : score < 86 ? "médio" : "baixo";
        const message =
          score < 72
            ? "CTR abaixo do esperado, ajuste criativos"
            : score < 86
              ? "Performance estável, há espaço para otimizar"
              : "Acima da média, mantenha o investimento";
        return { ...campaign, score, risk, message };
      }),
    [activeCampaigns]
  );

  const simulatorResult = useMemo(() => {
    const budget = Number(simBudget) || 0;
    const days = Number(simDays) || 1;
    const share = Number(simShare) || 0;
    const cpm = 28;
    const impressions = Math.round((budget / cpm) * 1000 * (0.6 + share / 100));
    const clicks = Math.round(impressions * 0.032);
    const reach = Math.round(impressions * 0.38);
    const roi = +(1.4 + Math.min(2.4, budget / 15000) + share / 60).toFixed(2);
    const dailyBudget = Math.round(budget / Math.max(days, 1));
    return { impressions, clicks, reach, roi, dailyBudget };
  }, [simBudget, simDays, simShare]);

  const handleCreateCampaign = (payload?: { name?: string; budget?: string; period?: string }) => {
    const id = `c${Date.now()}`;
    const budget = Number(payload?.budget) || 12000;
    const name = payload?.name?.trim() || "Nova Campanha";
    const newCampaign: Campaign = {
      id,
      advertiserId: "adv1",
      programIds: ["g1"],
      startDate: new Date().toLocaleDateString('pt-BR'),
      endDate: new Date(Date.now() + 30 * 86400000).toLocaleDateString('pt-BR'),
      name,
      status: "paused",
      impressions: 0,
      clicks: 0,
      reach: 0,
      ctr: 0,
      budget,
      spent: 0,
    };
    setCampaigns((prev) => [newCampaign, ...prev]);
    setActiveTab("ads");
    setEditingId(id);
    setEditingName(newCampaign.name);
    setEditingBudget(String(newCampaign.budget));
    setNewCampaignName("");
    setNewCampaignBudget("");
    setNewCampaignPeriod("");
    showToast('Campanha criada! Configure o formato e o canal antes de transmitir.', 'success');
  };

  const handleToggleStatus = (id: string) => {
    const campaign = campaigns.find(c => c.id === id);
    if (!campaign) return;
    const config = getCampaignConfig(id);
    const isActivating = campaign.status !== 'active';

    if (isActivating) {
      // Verificar conflito de slot (mesmo formato já está ativo em outra campanha)
      const conflict = campaigns.find(c =>
        c.id !== id &&
        c.status === 'active' &&
        getCampaignConfig(c.id).layoutId === config.layoutId
      );
      if (conflict) {
        showToast(`⚠️ O formato "${adLayouts.find(l => l.id === config.layoutId)?.name || config.layoutId}" já está em uso pela campanha "${conflict.name}". Pause ela primeiro ou escolha outro formato.`, 'error');
        return;
      }
      socket.emit('tv_ad_start', {
        campaignId: id,
        id,
        layout: config.layoutId,
        adUrl: config.adImageUrl,
        advertiserId: campaign.advertiserId,
        targetUrl: config.targetUrl,
        channelId: config.channelId,
      });
      showToast('🚀 Transmitindo na TV ao vivo!', 'success');
    } else {
      socket.emit('tv_ad_end', { campaignId: id, advertiserId: campaign.advertiserId });
      showToast('⏸️ Campanha pausada.', 'success');
    }

    setCampaigns(prev => {
      const next = prev.map(c => c.id === id ? { ...c, status: isActivating ? 'active' as const : 'paused' as const } : c);
      try {
        const statuses: Record<string, string> = {};
        next.forEach(c => { statuses[c.id] = c.status; });
        sessionStorage.setItem('campaignStatuses', JSON.stringify(statuses));
      } catch {}
      return next;
    });
  };

  const handleEdit = (campaign: Campaign) => {
    setEditingId(campaign.id);
    setEditingName(campaign.name);
    setEditingBudget(String(campaign.budget));
  };

  const handleSave = () => {
    if (!editingId) return;
    setCampaigns((prev) =>
      prev.map((c) =>
        c.id === editingId
          ? { ...c, name: editingName.trim() || c.name, budget: Number(editingBudget) || c.budget }
          : c
      )
    );
    setEditingId(null);
  };

  const handleUpdateLeadStatus = (leadId: string, newStatus: LeadStatus) => {
    setLeads((prev) => prev.map((l) => (l.id === leadId ? { ...l, status: newStatus } : l)));
  };

  const getStatusLabel = (status: LeadStatus) => {
    const configs = {
      new: { label: "Novo", color: "text-blue-500", bg: "bg-blue-500/15" },
      contacted: { label: "Em contato", color: "text-amber-500", bg: "bg-amber-500/15" },
      converted: { label: "Convertido", color: "text-emerald-500", bg: "bg-emerald-500/15" },
      lost: { label: "Perdido", color: "text-rose-500", bg: "bg-rose-500/15" },
    };
    return configs[status];
  };

  return (
    <div className="flex h-[100dvh] bg-[#07070c] overflow-hidden text-foreground font-sans selection:bg-primary selection:text-primary-foreground">
      {/* Sidebar Desktop */}
      <aside className="w-64 border-r border-white/5 bg-[#0a0a0f] flex flex-col hidden md:flex shrink-0">
        <div className="p-6 border-b border-white/5 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-primary/20 flex items-center justify-center text-primary font-black">AM</div>
          <div className="min-w-0">
            <p className="text-[10px] text-white/40 uppercase tracking-widest font-bold">Painel Anunciante</p>
            <p className="font-bold text-white truncate text-sm">{companyProfile.name}</p>
          </div>
        </div>
        
        <nav className="flex-1 px-4 py-6 space-y-2 overflow-y-auto">
          <p className="text-[10px] font-bold text-white/40 mb-4 px-2 uppercase tracking-wider">Menu Principal</p>
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`w-full flex items-center gap-3 px-3 py-3 rounded-xl transition-all duration-300 text-sm font-medium ${
                  isActive
                    ? "bg-primary/10 text-primary border border-primary/20 shadow-sm"
                    : "text-white/60 hover:text-white hover:bg-white/5 border border-transparent"
                }`}
              >
                <Icon size={18} className={isActive ? "text-primary" : "opacity-70"} />
                {tab.label}
                {tab.id === "leads" && leads.some(l => l.status === "new") && (
                  <span className="ml-auto w-2 h-2 rounded-full bg-rose-500 shadow-[0_0_8px_rgba(244,63,94,0.5)]" />
                )}
              </button>
            );
          })}
        </nav>
        
        <div className="p-4 border-t border-white/5">
          <button 
            onClick={onBack} 
            className="flex items-center gap-2 w-full px-3 py-2.5 text-sm font-medium text-rose-500/80 hover:text-rose-500 hover:bg-rose-500/10 rounded-xl transition-colors"
          >
            <LogOut size={16} />
            Sair do Painel
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col min-w-0 overflow-hidden relative">
        {/* Glow Effects */}
        <div className="absolute top-[-200px] left-1/2 -translate-x-1/2 w-[800px] h-[400px] bg-primary/5 rounded-full blur-[120px] pointer-events-none" />

        {/* Header */}
        <header className="h-20 border-b border-white/5 bg-[#0a0a0f]/80 backdrop-blur-xl flex items-center justify-between px-8 shrink-0 z-10">
          <div>
            <h1 className="text-2xl font-black text-white">{tabs.find(t => t.id === activeTab)?.label}</h1>
            <p className="text-xs text-white/40">Painel de controle e performance.</p>
          </div>
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-primary/10 border border-primary/20">
              <Megaphone size={16} className="text-primary" />
              <span className="text-xs font-bold text-primary">{activeCampaigns.length} Ativas</span>
            </div>
            <button className="w-10 h-10 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center text-white hover:bg-white/10 transition-colors">
              <MessageCircle size={18} />
            </button>
          </div>
        </header>

        {/* Scrollable Content Area */}
        <div className="flex-1 overflow-y-auto p-8 relative z-0">
        <AnimatePresence mode="wait">
          {activeTab === "metrics" && (
            <motion.div key="metrics" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}>
              <div className="p-4 space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <div className="bg-card rounded-2xl border border-border p-4">
                    <p className="text-xs text-muted-foreground">Impressões</p>
                    <p className="text-xl font-black text-foreground mt-2">{formatNumber(totals.impressions)}</p>
                    <p className="text-[10px] text-muted-foreground">Campanhas ativas</p>
                  </div>
                  <div className="bg-card rounded-2xl border border-border p-4">
                    <p className="text-xs text-muted-foreground">Cliques</p>
                    <p className="text-xl font-black text-foreground mt-2">{formatNumber(totals.clicks)}</p>
                    <p className="text-[10px] text-muted-foreground">Taxa média 3,4%</p>
                  </div>
                  <div className="bg-card rounded-2xl border border-border p-4">
                    <p className="text-xs text-muted-foreground">Alcance</p>
                    <p className="text-xl font-black text-foreground mt-2">{formatNumber(totals.reach)}</p>
                    <p className="text-[10px] text-muted-foreground">Público único</p>
                  </div>
                  <div className="bg-card rounded-2xl border border-border p-4 relative overflow-hidden">
                    {liveInteractions > 0 && (
                      <div className="absolute inset-0 bg-green-500/10 animate-pulse pointer-events-none" />
                    )}
                    <div className="flex items-center gap-2 mb-2">
                      <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
                      <p className="text-[10px] font-bold text-green-500 uppercase tracking-widest">Segunda Tela</p>
                    </div>
                    <p className="text-xl font-black text-foreground mt-2">{formatNumber(liveInteractions)}</p>
                    <p className="text-[10px] text-muted-foreground">Engajamentos ao Vivo</p>
                  </div>
                </div>

                <div className="bg-card rounded-2xl border border-border p-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-semibold text-foreground">Leads Recentes</p>
                      <p className="text-xs text-muted-foreground">Últimos contatos interessados</p>
                    </div>
                    <button onClick={() => setActiveTab("leads")} className="text-[10px] font-bold text-primary">VER TODOS</button>
                  </div>
                  <div className="mt-4 space-y-3">
                    {leads.slice(0, 2).map((lead) => (
                      <div key={lead.id} className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-full bg-primary/10 flex items-center justify-center text-primary font-bold text-xs">
                            {lead.name.split(" ").map(n => n[0]).join("")}
                          </div>
                          <div>
                            <p className="text-xs font-bold text-foreground">{lead.name}</p>
                            <p className="text-[10px] text-muted-foreground">{lead.campaignName}</p>
                          </div>
                        </div>
                        <div className={`px-2 py-0.5 rounded-full text-[9px] font-bold ${getStatusLabel(lead.status).bg} ${getStatusLabel(lead.status).color}`}>
                          {getStatusLabel(lead.status).label}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="bg-card rounded-2xl border border-border p-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-semibold text-foreground">Evolução de performance</p>
                      <p className="text-xs text-muted-foreground">Impressões e cliques das campanhas ativas</p>
                    </div>
                    <span className="text-[10px] text-muted-foreground">Últimas 2 semanas</span>
                  </div>
                  <div className="mt-4">
                    <ChartContainer config={performanceChartConfig} className="h-56 w-full">
                      <LineChart data={performanceTimeline} margin={{ left: 0, right: 12, top: 10, bottom: 0 }}>
                        <CartesianGrid vertical={false} strokeDasharray="4 4" />
                        <XAxis dataKey="day" tickLine={false} axisLine={false} />
                        <YAxis
                          tickLine={false}
                          axisLine={false}
                          width={36}
                          tickFormatter={(value) => `${Math.round(value / 1000)}k`}
                        />
                        <ChartTooltip content={<ChartTooltipContent indicator="line" />} />
                        <ChartLegend content={<ChartLegendContent />} />
                        <Line
                          type="monotone"
                          dataKey="impressions"
                          stroke="var(--color-impressions)"
                          strokeWidth={2.5}
                          dot={false}
                        />
                        <Line
                          type="monotone"
                          dataKey="clicks"
                          stroke="var(--color-clicks)"
                          strokeWidth={2.5}
                          dot={false}
                        />
                      </LineChart>
                    </ChartContainer>
                  </div>
                  <div className="mt-4 grid grid-cols-2 gap-3 text-[10px] text-muted-foreground">
                    <div className="bg-muted/40 rounded-xl p-3">
                      <p className="text-[10px]">Pico de impressões</p>
                      <p className="text-sm font-semibold text-foreground">{formatNumber(23200)}</p>
                    </div>
                    <div className="bg-muted/40 rounded-xl p-3">
                      <p className="text-[10px]">Pico de cliques</p>
                      <p className="text-sm font-semibold text-foreground">{formatNumber(610)}</p>
                    </div>
                  </div>
                </div>

                <div className="bg-card rounded-2xl border border-border p-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-semibold text-foreground">Score de qualidade</p>
                      <p className="text-xs text-muted-foreground">Risco e oportunidades por campanha</p>
                    </div>
                    <span className="text-[10px] text-muted-foreground">Atualizado hoje</span>
                  </div>
                  <div className="mt-4 space-y-3">
                    {qualityInsights.map((campaign) => (
                      <div key={campaign.id} className="bg-muted/40 rounded-xl p-3">
                        <div className="flex items-center justify-between">
                          <div>
                            <p className="text-sm font-semibold text-foreground">{campaign.name}</p>
                            <p className="text-[10px] text-muted-foreground">{campaign.message}</p>
                          </div>
                          <div className="text-right">
                            <p className="text-sm font-black text-foreground">{campaign.score}</p>
                            <span
                              className={`text-[10px] font-semibold px-2 py-1 rounded-full ${
                                campaign.risk === "alto"
                                  ? "bg-rose-500/15 text-rose-500"
                                  : campaign.risk === "médio"
                                    ? "bg-amber-500/15 text-amber-500"
                                    : "bg-emerald-500/15 text-emerald-500"
                              }`}
                            >
                              risco {campaign.risk}
                            </span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="bg-card rounded-2xl border border-border p-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-semibold text-foreground">Mapa de calor por horario</p>
                      <p className="text-xs text-muted-foreground">Oportunidades de insercao por dia</p>
                    </div>
                    <span className="text-[10px] text-muted-foreground">Ultimos 7 dias</span>
                  </div>
                  <div className="mt-4 grid grid-cols-[auto_repeat(6,minmax(0,1fr))] gap-2 text-[10px]">
                    <div />
                    {heatmapHours.map((hour) => (
                      <div key={hour} className="text-center text-muted-foreground">
                        {hour}
                      </div>
                    ))}
                    {heatmapDays.map((day, rowIndex) => (
                      <div key={day} className="contents">
                        <div className="flex items-center text-muted-foreground">{day}</div>
                        {heatmapMatrix[rowIndex].map((value, colIndex) => (
                          <div
                            key={`${day}-${colIndex}`}
                            className="h-8 rounded-lg border border-border/60"
                            style={{ backgroundColor: `hsl(var(--primary) / ${0.08 + value / 140})` }}
                            title={`Indice ${value}`}
                          />
                        ))}
                      </div>
                    ))}
                  </div>
                  <div className="mt-4 flex items-center justify-between text-[10px] text-muted-foreground">
                    <span>Baixo potencial</span>
                    <div className="flex items-center gap-1">
                      {[0.12, 0.2, 0.28, 0.36].map((opacity) => (
                        <span key={opacity} className="w-6 h-2 rounded-full" style={{ backgroundColor: `hsl(var(--primary) / ${opacity})` }} />
                      ))}
                    </div>
                    <span>Alto potencial</span>
                  </div>
                </div>

                <div className="bg-card rounded-2xl border border-border p-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-semibold text-foreground">Campanhas em destaque</p>
                      <p className="text-xs text-muted-foreground">Desempenho das campanhas ativas</p>
                    </div>
                    <BarChart3 size={18} className="text-primary" />
                  </div>
                  <div className="mt-4 space-y-3">
                    {activeCampaigns.map((campaign) => (
                      <div key={campaign.id} className="flex items-center justify-between">
                        <div>
                          <p className="text-sm font-semibold text-foreground">{campaign.name}</p>
                          <p className="text-[10px] text-muted-foreground">{campaign.period}</p>
                        </div>
                        <div className="text-right">
                          <p className="text-sm font-bold text-foreground">{campaign.ctr}x</p>
                          <p className="text-[10px] text-muted-foreground">ROI</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </motion.div>
          )}

          {activeTab === "ads" && (
            <motion.div key="ads" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}>
              <div className="p-4 space-y-6">

                {/* Toast de Feedback */}
                {toast && (
                  <motion.div
                    initial={{ opacity: 0, y: -10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    className={`fixed top-6 left-1/2 -translate-x-1/2 z-[100] px-5 py-3 rounded-2xl text-sm font-bold shadow-2xl border backdrop-blur-md ${
                      toast.type === 'error'
                        ? 'bg-rose-950/90 text-rose-300 border-rose-500/40'
                        : 'bg-emerald-950/90 text-emerald-300 border-emerald-500/40'
                    }`}
                  >
                    {toast.msg}
                  </motion.div>
                )}

                {/* Top: Nova Campanha + Simulador lado a lado */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">

                  {/* Nova Campanha */}
                  <div className="bg-card rounded-2xl border border-border p-5 shadow-sm">
                    <div className="flex items-start justify-between mb-4">
                      <div>
                        <h4 className="text-sm font-black text-foreground">Nova Campanha</h4>
                        <p className="text-xs text-muted-foreground mt-0.5">Começa pausada — configure e ative quando quiser</p>
                      </div>
                      <button
                        onClick={() => handleCreateCampaign({ name: newCampaignName, budget: newCampaignBudget, period: newCampaignPeriod })}
                        className="h-8 px-3.5 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-bold flex items-center gap-1.5 shrink-0 transition-all cursor-pointer"
                      >
                        <Plus size={14} /> Criar
                      </button>
                    </div>
                    <div className="space-y-3">
                      <div>
                        <label className="text-[10px] font-bold uppercase text-muted-foreground tracking-wider">Nome</label>
                        <input
                          className="mt-1 w-full bg-background border border-border rounded-xl px-3 py-2 text-xs text-foreground focus:outline-none focus:border-primary transition-colors"
                          placeholder="Ex: Oferta Especial 2026"
                          value={newCampaignName}
                          onChange={e => setNewCampaignName(e.target.value)}
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="text-[10px] font-bold uppercase text-muted-foreground tracking-wider">Anunciante</label>
                          <input className="mt-1 w-full bg-background/40 border border-border/50 rounded-xl px-3 py-2 text-xs text-foreground/60" value={companyProfile.name} disabled />
                        </div>
                        <div>
                          <label className="text-[10px] font-bold uppercase text-muted-foreground tracking-wider">Verba (R$)</label>
                          <input
                            className="mt-1 w-full bg-background border border-border rounded-xl px-3 py-2 text-xs text-foreground focus:outline-none focus:border-primary transition-colors"
                            placeholder="15000"
                            value={newCampaignBudget}
                            onChange={e => setNewCampaignBudget(e.target.value)}
                            inputMode="numeric"
                          />
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Simulador de Mídia */}
                  <div className="bg-card rounded-2xl border border-border p-5 shadow-sm">
                    <div className="flex items-start justify-between mb-4">
                      <div>
                        <h4 className="text-sm font-black text-foreground">Simulador de Mídia</h4>
                        <p className="text-xs text-muted-foreground mt-0.5">Projeção estimada de resultados</p>
                      </div>
                      <span className="text-[10px] font-bold px-2.5 py-1 rounded-full bg-white/5 border border-white/10 text-muted-foreground shrink-0">CPM médio R$ 28</span>
                    </div>
                    <div className="grid grid-cols-3 gap-2.5">
                      <div>
                        <label className="text-[10px] font-bold uppercase text-muted-foreground tracking-wider">Verba (R$)</label>
                        <input className="mt-1 w-full bg-background border border-border rounded-xl px-3 py-2 text-xs text-foreground" value={simBudget} onChange={e => setSimBudget(e.target.value)} inputMode="numeric" />
                      </div>
                      <div>
                        <label className="text-[10px] font-bold uppercase text-muted-foreground tracking-wider">Dias</label>
                        <input className="mt-1 w-full bg-background border border-border rounded-xl px-3 py-2 text-xs text-foreground" value={simDays} onChange={e => setSimDays(e.target.value)} inputMode="numeric" />
                      </div>
                      <div>
                        <label className="text-[10px] font-bold uppercase text-muted-foreground tracking-wider">Share (%)</label>
                        <input className="mt-1 w-full bg-background border border-border rounded-xl px-3 py-2 text-xs text-foreground" value={simShare} onChange={e => setSimShare(e.target.value)} inputMode="numeric" />
                      </div>
                    </div>
                    <div className="mt-3 grid grid-cols-4 gap-2 text-center">
                      {[
                        { label: 'Impressões', value: formatNumber(simulatorResult.impressions) },
                        { label: 'Cliques', value: formatNumber(simulatorResult.clicks) },
                        { label: 'Alcance', value: formatNumber(simulatorResult.reach) },
                        { label: 'ROI', value: `${simulatorResult.roi}x`, primary: true },
                      ].map(item => (
                        <div key={item.label} className="bg-muted/40 rounded-xl p-2 border border-white/5">
                          <p className="text-[9px] text-muted-foreground uppercase font-bold">{item.label}</p>
                          <p className={`text-xs font-black mt-0.5 ${item.primary ? 'text-primary' : 'text-foreground'}`}>{item.value}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Header da lista de campanhas */}
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <h3 className="text-sm font-black text-foreground">Campanhas</h3>
                    <span className="text-xs font-bold text-muted-foreground bg-card px-2.5 py-0.5 rounded-full border border-border">{campaigns.length} total</span>
                    <span className="text-xs font-bold text-emerald-400 bg-emerald-950/40 px-2.5 py-0.5 rounded-full border border-emerald-500/30">{campaigns.filter(c => c.status === 'active').length} ao vivo</span>
                  </div>
                  <p className="text-[11px] text-muted-foreground hidden md:block">💡 Cada campanha tem seu próprio formato e canal</p>
                </div>

                {/* Grid de campanhas 2 colunas */}
                <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
                  {campaigns.map((campaign) => {
                    const isActive = campaign.status === 'active';
                    const cfg = getCampaignConfig(campaign.id);
                    const estimatedCost = calcEstimatedCost(cfg.layoutId, cfg.channelId, campaign.impressions || 50000);
                    const currentChannel = AD_CHANNELS.find(c => c.id === cfg.channelId) || AD_CHANNELS[0];

                    return (
                      <div
                        key={campaign.id}
                        className={`rounded-2xl border transition-all duration-300 overflow-hidden ${
                          isActive
                            ? 'border-emerald-500/40 shadow-[0_0_30px_rgba(16,185,129,0.12)] bg-gradient-to-b from-[#0e1a13] to-card'
                            : 'border-border bg-card hover:border-white/15'
                        }`}
                      >
                        {/* Card Header */}
                        <div className="p-5 pb-3">
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex-1 min-w-0">
                              {editingId === campaign.id ? (
                                <input
                                  className="bg-background border border-border rounded-xl px-3 py-2 text-sm text-foreground w-full font-bold"
                                  value={editingName}
                                  onChange={e => setEditingName(e.target.value)}
                                  onKeyDown={e => e.key === 'Enter' && handleSave()}
                                />
                              ) : (
                                <div className="flex items-center gap-2 flex-wrap">
                                  <h3 className="text-sm font-black text-foreground">{campaign.name}</h3>
                                  {isActive ? (
                                    <span className="flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                                      AO VIVO
                                    </span>
                                  ) : (
                                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-white/5 text-muted-foreground border border-white/8">
                                      Pausada
                                    </span>
                                  )}
                                </div>
                              )}
                              <p className="text-[10px] text-muted-foreground mt-1">{campaign.startDate} → {campaign.endDate}</p>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              {editingId === campaign.id ? (
                                <button onClick={handleSave} className="h-8 px-3 rounded-xl bg-primary text-primary-foreground text-xs font-bold flex items-center gap-1.5">
                                  <Check size={13} /> Salvar
                                </button>
                              ) : (
                                <button onClick={() => handleEdit(campaign)} className="w-8 h-8 rounded-xl bg-white/5 hover:bg-white/10 text-white/50 hover:text-white flex items-center justify-center transition-colors">
                                  <PencilLine size={13} />
                                </button>
                              )}
                            </div>
                          </div>

                          {/* Métricas */}
                          <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                            <div className="bg-muted/25 rounded-xl py-2 px-1 border border-white/4">
                              <p className="text-[9px] text-muted-foreground uppercase font-bold">Impressões</p>
                              <p className="text-sm font-black text-foreground mt-0.5">{formatNumber(campaign.impressions)}</p>
                            </div>
                            <div className="bg-muted/25 rounded-xl py-2 px-1 border border-white/4">
                              <p className="text-[9px] text-muted-foreground uppercase font-bold">Cliques</p>
                              <p className="text-sm font-black text-foreground mt-0.5">{formatNumber(campaign.clicks)}</p>
                            </div>
                            <div className="bg-muted/25 rounded-xl py-2 px-1 border border-white/4">
                              <p className="text-[9px] text-muted-foreground uppercase font-bold">ROI</p>
                              <p className="text-sm font-black text-primary mt-0.5">{campaign.ctr}x</p>
                            </div>
                          </div>
                        </div>

                        {/* Configuração de Transmissão */}
                        <div className={`mx-4 mb-4 rounded-xl border p-3.5 space-y-2.5 ${
                          isActive ? 'bg-emerald-950/30 border-emerald-500/20' : 'bg-muted/20 border-white/6'
                        }`}>
                          <p className="text-[10px] font-black uppercase text-muted-foreground tracking-wider mb-1">Configuração de Transmissão</p>

                          {/* Formato */}
                          <div className="flex items-center gap-2">
                            <span className="text-[11px] font-bold text-white/50 whitespace-nowrap w-14">📺 Formato</span>
                            <select
                              value={cfg.layoutId}
                              onChange={e => updateCampaignConfig(campaign.id, { layoutId: e.target.value })}
                              disabled={isActive}
                              className={`flex-1 text-xs border rounded-lg px-2.5 py-1.5 font-medium focus:outline-none transition-colors ${
                                isActive
                                  ? 'bg-white/5 border-white/10 text-white/50 cursor-not-allowed'
                                  : 'bg-background border-border text-white hover:border-primary/50 cursor-pointer'
                              }`}
                            >
                              {adLayouts.map(l => <option key={l.id} value={l.id}>{l.name}</option>)}
                            </select>
                          </div>

                          {/* Canal */}
                          <div className="flex items-center gap-2">
                            <span className="text-[11px] font-bold text-white/50 whitespace-nowrap w-14">📡 Canal</span>
                            <select
                              value={cfg.channelId}
                              onChange={e => updateCampaignConfig(campaign.id, { channelId: e.target.value })}
                              disabled={isActive}
                              className={`flex-1 text-xs border rounded-lg px-2.5 py-1.5 font-medium focus:outline-none transition-colors ${
                                isActive
                                  ? 'bg-white/5 border-white/10 text-white/50 cursor-not-allowed'
                                  : 'bg-background border-border text-white hover:border-primary/50 cursor-pointer'
                              }`}
                            >
                              {AD_CHANNELS.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                            </select>
                          </div>

                          {/* Custo estimado */}
                          <div className="flex items-center justify-between pt-1">
                            <span className="text-[10px] text-muted-foreground">
                              Canal: <span className="text-white/70 font-semibold">{currentChannel.name.replace(/^\S+\s/, '')}</span>
                            </span>
                            <span className="text-[11px] font-black text-amber-400">
                              💰 ~R$ {formatNumber(estimatedCost)} estimado
                            </span>
                          </div>
                        </div>

                        {/* Botão de Transmissão */}
                        <div className="px-4 pb-4">
                          <button
                            onClick={() => handleToggleStatus(campaign.id)}
                            className={`w-full py-3 rounded-xl font-black text-sm flex items-center justify-center gap-2.5 transition-all duration-200 cursor-pointer ${
                              isActive
                                ? 'bg-rose-500/15 hover:bg-rose-500/25 text-rose-400 border border-rose-500/30'
                                : 'bg-gradient-to-r from-yellow-400 to-amber-500 hover:from-yellow-300 hover:to-amber-400 text-black shadow-[0_0_20px_rgba(250,204,21,0.35)] hover:scale-[1.01] active:scale-[0.99]'
                            }`}
                          >
                            {isActive ? (
                              <><Pause size={16} strokeWidth={3} /><span>PAUSAR TRANSMISSÃO</span></>
                            ) : (
                              <><Play size={16} strokeWidth={3} fill="currentColor" /><span>TRANSMITIR NA TV AO VIVO</span></>
                            )}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </motion.div>
          )}

          {activeTab === "audience" && (
            <motion.div key="audience" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}>
              <div className="p-4 space-y-3">
                {audiencePrograms.map((program) => (
                  <div key={program.id} className="bg-card rounded-2xl border border-border p-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm font-semibold text-foreground">{program.name}</p>
                        <p className="text-[10px] text-muted-foreground">Alcance {formatNumber(program.reach)}</p>
                      </div>
                      <div className="text-right">
                        <p className="text-sm font-bold text-foreground">{program.affinity}%</p>
                        <p className="text-[10px] text-muted-foreground">Afinidade</p>
                      </div>
                    </div>
                    <div className="mt-3">
                      <div className="flex items-center justify-between text-[10px] text-muted-foreground">
                        <span>Share</span>
                        <span>{program.share}%</span>
                      </div>
                      <div className="h-2 rounded-full bg-muted mt-2 overflow-hidden">
                        <div className="h-full bg-primary" style={{ width: `${program.share}%` }} />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </motion.div>
          )}
          {activeTab === "leads" && (
            <motion.div key="leads" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}>
              <div className="p-4 space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <div className="bg-card rounded-2xl border border-border p-4">
                    <p className="text-xs text-muted-foreground">Total Leads</p>
                    <p className="text-xl font-black text-foreground mt-2">{leads.length}</p>
                  </div>
                  <div className="bg-card rounded-2xl border border-border p-4">
                    <p className="text-xs text-muted-foreground">Conversão</p>
                    <p className="text-xl font-black text-foreground mt-2">
                      {Math.round((leads.filter(l => l.status === "converted").length / leads.length) * 100)}%
                    </p>
                  </div>
                </div>

                <div className="space-y-3">
                  {leads.map((lead) => {
                    const status = getStatusLabel(lead.status);
                    return (
                      <div key={lead.id} className="bg-card rounded-2xl border border-border p-4">
                        <div className="flex items-start justify-between mb-3">
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-bold text-foreground truncate">{lead.name}</p>
                            <p className="text-[10px] text-muted-foreground mt-0.5">{lead.campaignName}</p>
                          </div>
                          <div className={`px-2 py-1 rounded-lg ${status.bg}`}>
                            <span className={`text-[10px] font-bold ${status.color}`}>{status.label}</span>
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-4 mb-4">
                          <div className="flex items-center gap-2">
                            <div className="w-7 h-7 rounded-lg bg-muted flex items-center justify-center shrink-0">
                              <Mail size={12} className="text-muted-foreground" />
                            </div>
                            <div className="min-w-0">
                              <p className="text-[9px] text-muted-foreground uppercase">E-mail</p>
                              <p className="text-[11px] font-medium truncate">{lead.email}</p>
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            <div className="w-7 h-7 rounded-lg bg-muted flex items-center justify-center shrink-0">
                              <Phone size={12} className="text-muted-foreground" />
                            </div>
                            <div className="min-w-0">
                              <p className="text-[9px] text-muted-foreground uppercase">Telefone</p>
                              <p className="text-[11px] font-medium truncate">{lead.phone}</p>
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center justify-between pt-3 border-t border-border/50">
                          <span className="text-[10px] text-muted-foreground">{lead.date}</span>
                          <div className="flex gap-1.5">
                            <button 
                              onClick={() => handleUpdateLeadStatus(lead.id, "contacted")}
                              className={`h-8 px-2.5 rounded-lg border text-[10px] font-bold transition-all ${
                                lead.status === "contacted" 
                                  ? "bg-amber-500 border-amber-500 text-white" 
                                  : "border-border text-muted-foreground hover:border-amber-500/50"
                              }`}
                            >
                              Contato
                            </button>
                            <button 
                              onClick={() => handleUpdateLeadStatus(lead.id, "converted")}
                              className={`h-8 px-2.5 rounded-lg border text-[10px] font-bold transition-all ${
                                lead.status === "converted" 
                                  ? "bg-emerald-500 border-emerald-500 text-white" 
                                  : "border-border text-muted-foreground hover:border-emerald-500/50"
                              }`}
                            >
                              Converter
                            </button>
                            {lead.status === "new" && (
                              <button 
                                onClick={() => handleUpdateLeadStatus(lead.id, "lost")}
                                className="h-8 px-2.5 rounded-lg border border-border text-[10px] font-bold text-muted-foreground hover:border-rose-500/50"
                              >
                                Perder
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </motion.div>
          )}

          {activeTab === "company" && (
            <motion.div key="company" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}>
              <div className="p-4 space-y-4">
                <div className="bg-card rounded-2xl border border-border p-4 space-y-3">
                  <div>
                    <label className="text-[10px] text-muted-foreground">Empresa</label>
                    <input
                      className="mt-1 w-full bg-background border border-border rounded-xl px-3 py-2 text-sm text-foreground"
                      value={companyProfile.name}
                      onChange={(event) => setCompanyProfile((prev) => ({ ...prev, name: event.target.value }))}
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-muted-foreground">Contato</label>
                    <input
                      className="mt-1 w-full bg-background border border-border rounded-xl px-3 py-2 text-sm text-foreground"
                      value={companyProfile.contact}
                      onChange={(event) => setCompanyProfile((prev) => ({ ...prev, contact: event.target.value }))}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-[10px] text-muted-foreground">Telefone</label>
                      <input
                        className="mt-1 w-full bg-background border border-border rounded-xl px-3 py-2 text-sm text-foreground"
                        value={companyProfile.phone}
                        onChange={(event) => setCompanyProfile((prev) => ({ ...prev, phone: event.target.value }))}
                      />
                    </div>
                    <div>
                      <label className="text-[10px] text-muted-foreground">Cidade</label>
                      <input
                        className="mt-1 w-full bg-background border border-border rounded-xl px-3 py-2 text-sm text-foreground"
                        value={companyProfile.city}
                        onChange={(event) => setCompanyProfile((prev) => ({ ...prev, city: event.target.value }))}
                      />
                    </div>
                  </div>
                  <div>
                    <label className="text-[10px] text-muted-foreground">Site</label>
                    <input
                      className="mt-1 w-full bg-background border border-border rounded-xl px-3 py-2 text-sm text-foreground"
                      value={companyProfile.website}
                      onChange={(event) => setCompanyProfile((prev) => ({ ...prev, website: event.target.value }))}
                    />
                  </div>
                </div>
                <div className="bg-card rounded-2xl border border-border p-4 flex items-center justify-between">
                  <div>
                    <p className="text-sm font-semibold text-foreground">Identidade visual</p>
                    <p className="text-[10px] text-muted-foreground">Logo e cor principal</p>
                  </div>
                  <div className="w-12 h-12 rounded-2xl bg-primary/20 flex items-center justify-center text-primary font-black">AM</div>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <button
        onClick={() => handleCreateCampaign()}
        className="fixed bottom-8 right-8 z-50 w-14 h-14 rounded-full bg-primary text-primary-foreground shadow-[0_8px_24px_hsl(var(--primary)/0.4)] flex items-center justify-center hover:scale-105 transition-transform"
        title="Criar campanha"
      >
        <Plus size={22} />
      </button>
      </main>
    </div>
  );
};

export default AdvertiserDashboard;
