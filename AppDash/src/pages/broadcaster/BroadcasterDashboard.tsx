import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { 
  Calendar, 
  Settings, 
  Tv, 
  Radio, 
  Plus, 
  Clock, 
  Users, 
  TrendingUp, 
  LogOut,
  Edit,
  Trash2,
  DollarSign
} from "lucide-react";

interface ScheduleBlock {
  id: string;
  title: string;
  startTime: string;
  endTime: string;
  audience: string;
  category: string;
  availableSlots: number;
  pricePerSlot: number;
}

const initialSchedule: ScheduleBlock[] = [
  {
    id: "b1",
    title: "Jornal da Manhã",
    startTime: "06:00",
    endTime: "08:30",
    audience: "Notícias / Adulto",
    category: "news",
    availableSlots: 4,
    pricePerSlot: 1500,
  },
  {
    id: "b2",
    title: "Esporte Interativo",
    startTime: "11:30",
    endTime: "13:00",
    audience: "Esportes / Jovem-Adulto",
    category: "sports",
    availableSlots: 6,
    pricePerSlot: 2200,
  },
  {
    id: "b3",
    title: "Sessão Família",
    startTime: "14:00",
    endTime: "17:00",
    audience: "Entretenimento / Livre",
    category: "kids",
    availableSlots: 2,
    pricePerSlot: 1200,
  },
  {
    id: "b4",
    title: "Debate Político",
    startTime: "21:00",
    endTime: "22:30",
    audience: "Notícias / Adulto",
    category: "news",
    availableSlots: 5,
    pricePerSlot: 3500,
  }
];

type Tab = "schedule" | "metrics" | "settings";

const tabs = [
  { id: "schedule" as Tab, label: "Grade de Programação", icon: Calendar },
  { id: "metrics" as Tab, label: "Métricas & Receita", icon: TrendingUp },
  { id: "settings" as Tab, label: "Configurações da Emissora", icon: Settings },
];

export default function BroadcasterDashboard({ onBack }: { onBack: () => void }) {
  const [activeTab, setActiveTab] = useState<Tab>("schedule");
  const [schedule, setSchedule] = useState<ScheduleBlock[]>(initialSchedule);

  return (
    <div className="flex h-[100dvh] bg-[#07070c] overflow-hidden text-foreground font-sans selection:bg-indigo-500 selection:text-white">
      {/* Sidebar Desktop */}
      <aside className="w-64 border-r border-white/5 bg-[#0a0a0f] flex flex-col hidden md:flex shrink-0">
        <div className="p-6 border-b border-white/5 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-indigo-500/20 flex items-center justify-center text-indigo-400 font-black">
            <Tv size={20} />
          </div>
          <div className="min-w-0">
            <p className="text-[10px] text-white/40 uppercase tracking-widest font-bold">Painel da Emissora</p>
            <p className="font-bold text-white truncate text-sm">Rede Nacional</p>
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
                    ? "bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 shadow-sm"
                    : "text-white/60 hover:text-white hover:bg-white/5 border border-transparent"
                }`}
              >
                <Icon size={18} className={isActive ? "text-indigo-400" : "opacity-70"} />
                {tab.label}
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
        <div className="absolute top-[-200px] left-1/2 -translate-x-1/2 w-[800px] h-[400px] bg-indigo-500/5 rounded-full blur-[120px] pointer-events-none" />

        {/* Header */}
        <header className="h-20 border-b border-white/5 bg-[#0a0a0f]/80 backdrop-blur-xl flex items-center justify-between px-8 shrink-0 z-10">
          <div>
            <h1 className="text-2xl font-black text-white">{tabs.find(t => t.id === activeTab)?.label}</h1>
            <p className="text-xs text-white/40">Gerencie sua programação e inventário.</p>
          </div>
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-indigo-500/10 border border-indigo-500/20">
              <Radio size={16} className="text-indigo-400 animate-pulse" />
              <span className="text-xs font-bold text-indigo-400">Transmissão Ativa</span>
            </div>
          </div>
        </header>

        {/* Scrollable Area */}
        <div className="flex-1 overflow-y-auto p-8 relative z-0">
          <AnimatePresence mode="wait">
            {activeTab === "schedule" && (
              <motion.div key="schedule" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}>
                <div className="flex items-center justify-between mb-6">
                  <div>
                    <h2 className="text-lg font-black text-foreground">Grade de Hoje</h2>
                    <p className="text-xs text-muted-foreground mt-1">Disponibilize slots de anúncios e pesquisas interativas em seus programas.</p>
                  </div>
                  <button className="h-10 px-4 rounded-xl bg-indigo-500 hover:bg-indigo-600 text-white text-sm font-bold flex items-center gap-2 transition-all shadow-md">
                    <Plus size={16} />
                    Adicionar Programa
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
                  {schedule.map((block) => (
                    <div key={block.id} className="bg-card rounded-2xl border border-border p-5 hover:border-indigo-500/30 transition-all group">
                      <div className="flex items-start justify-between mb-4">
                        <div>
                          <h3 className="font-black text-base text-foreground">{block.title}</h3>
                          <div className="flex items-center gap-1.5 text-xs text-muted-foreground mt-1.5 font-semibold">
                            <Clock size={13} className="text-indigo-400" />
                            {block.startTime} — {block.endTime}
                          </div>
                        </div>
                        <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                          <button className="w-8 h-8 rounded-lg bg-white/5 hover:bg-white/10 flex items-center justify-center text-muted-foreground hover:text-white transition-colors">
                            <Edit size={14} />
                          </button>
                          <button className="w-8 h-8 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 flex items-center justify-center text-rose-500 transition-colors">
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </div>

                      <div className="space-y-3 mt-5">
                        <div className="flex items-center justify-between text-xs">
                          <span className="flex items-center gap-1.5 text-muted-foreground font-medium">
                            <Users size={14} /> Perfil Público
                          </span>
                          <span className="font-semibold">{block.audience}</span>
                        </div>
                        
                        <div className="pt-3 border-t border-white/5 grid grid-cols-2 gap-3">
                          <div className="bg-indigo-950/20 rounded-xl p-3 border border-indigo-500/10 text-center">
                            <p className="text-[10px] uppercase font-bold text-indigo-400/70 tracking-wider">Slots Disp.</p>
                            <p className="text-xl font-black text-indigo-400 mt-0.5">{block.availableSlots}</p>
                          </div>
                          <div className="bg-muted/30 rounded-xl p-3 border border-white/5 text-center">
                            <p className="text-[10px] uppercase font-bold text-muted-foreground tracking-wider">Valor Base (CPM)</p>
                            <div className="flex items-center justify-center gap-0.5 text-foreground mt-0.5">
                              <DollarSign size={14} className="text-emerald-400" />
                              <span className="text-xl font-black">{block.pricePerSlot}</span>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </motion.div>
            )}

            {activeTab === "metrics" && (
              <motion.div key="metrics" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}>
                <div className="flex flex-col items-center justify-center py-20 px-6 text-center border border-dashed border-white/10 rounded-3xl bg-muted/20">
                  <div className="w-16 h-16 rounded-2xl bg-indigo-500/10 flex items-center justify-center mb-4 text-indigo-400">
                    <TrendingUp size={28} />
                  </div>
                  <h3 className="font-bold text-foreground text-lg mb-1">Métricas & Receita em Breve</h3>
                  <p className="text-sm text-muted-foreground max-w-sm">Acompanhe o faturamento com anúncios, taxa de ocupação da grade e retenção de audiência ao vivo.</p>
                </div>
              </motion.div>
            )}
            
            {activeTab === "settings" && (
              <motion.div key="settings" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}>
                <div className="flex flex-col items-center justify-center py-20 px-6 text-center border border-dashed border-white/10 rounded-3xl bg-muted/20">
                  <div className="w-16 h-16 rounded-2xl bg-muted flex items-center justify-center mb-4 text-muted-foreground">
                    <Settings size={28} />
                  </div>
                  <h3 className="font-bold text-foreground text-lg mb-1">Configurações</h3>
                  <p className="text-sm text-muted-foreground max-w-sm">Configure taxas padrões, integrações técnicas de playout e dados da empresa matriz.</p>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </main>
    </div>
  );
}
