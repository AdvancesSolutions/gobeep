import { Outlet, Link, useLocation } from "react-router-dom";
import {
  LayoutDashboard, Radio, Map, Megaphone, CheckSquare, Bell, User,
  ChevronDown, TrendingUp, Store, Calendar, BarChart3, ShieldCheck,
  FileText, Package, Heart, Tv, Settings, LogOut, Zap, Users,
  Star, Music, GraduationCap, Mic2, CalendarDays
} from "lucide-react";
import { useState } from "react";

/* ───── Perfis do sistema ───── */
const PROFILES = [
  { id: 'broadcaster', label: 'Emissora de Rádio/TV', icon: Radio, color: '#3b82f6' },
  { id: 'advertiser',  label: 'Anunciante',           icon: Megaphone, color: '#f59e0b' },
  { id: 'politician',  label: 'Gabinete Político',    icon: ShieldCheck, color: '#8b5cf6' },
  { id: 'influencer',  label: 'Influenciador Digital', icon: Mic2, color: '#ec4899' },
  { id: 'events',      label: 'Produtor de Eventos',  icon: CalendarDays, color: '#14b8a6' },
  { id: 'merchant',    label: 'Lojista / Comerciante', icon: Store, color: '#f97316' },
  { id: 'nonprofit',   label: 'ONG / Associação',     icon: Heart, color: '#ef4444' },
  { id: 'label',       label: 'Gravadora Musical',    icon: Music, color: '#06b6d4' },
  { id: 'education',   label: 'Gestor Educacional',   icon: GraduationCap, color: '#84cc16' },
  { id: 'admin',       label: 'Administrador Beep',   icon: Settings, color: '#ffcc00' },
];

/* ───── Navegação agrupada por seção ───── */
interface NavSection {
  title: string;
  items: { name: string; path: string; icon: any; badge?: number }[];
}

const NAV_SECTIONS: NavSection[] = [
  {
    title: "Principal",
    items: [
      { name: "Overview", path: "/", icon: LayoutDashboard },
    ],
  },
  {
    title: "Emissoras",
    items: [
      { name: "Dashboard ao Vivo", path: "/broadcaster", icon: Radio },
      { name: "Mapa de Audiência", path: "/map", icon: Map },
      { name: "Grade de Programação", path: "/broadcaster/schedule", icon: Calendar },
      { name: "Receita & Patrocínios", path: "/broadcaster/revenue", icon: TrendingUp },
    ],
  },
  {
    title: "Anunciantes",
    items: [
      { name: "Planejador de Campanhas", path: "/advertiser", icon: Megaphone },
      { name: "Marketplace Beep", path: "/advertiser/rewards", icon: Package },
      { name: "Relatórios", path: "/advertiser/reports", icon: BarChart3 },
      { name: "Inventário de Mídia", path: "/advertiser/inventory", icon: Tv },
    ],
  },
  {
    title: "Gabinete Político",
    items: [
      { name: "Enquetes ao Vivo", path: "/politician/polls", icon: CheckSquare },
      { name: "Agenda Pública", path: "/politician/agenda", icon: Calendar },
      { name: "Sentimento Popular", path: "/politician/sentiment", icon: Users },
      { name: "Prestação de Contas", path: "/politician/transparency", icon: FileText },
    ],
  },
];

export default function DashboardLayout() {
  const location = useLocation();
  const [collapsed, setCollapsed] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [activeProfile] = useState(PROFILES[0]);

  const sidebarW = collapsed ? "w-[72px]" : "w-[280px]";

  return (
    <div className="flex h-screen overflow-hidden" style={{ background: '#06060a' }}>
      {/* ───── Sidebar ───── */}
      <aside
        className={`${sidebarW} flex flex-col transition-all duration-300 ease-in-out relative z-20 shrink-0`}
        style={{
          background: 'linear-gradient(180deg, #0c0c14 0%, #08080e 100%)',
          borderRight: '1px solid rgba(255,255,255,0.06)',
        }}
      >
        {/* Logo */}
        <div className="h-16 flex items-center px-5 shrink-0" style={{ borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
          <div className="flex items-center gap-3 overflow-hidden">
            <div
              className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
              style={{ background: 'linear-gradient(135deg, #ffcc00, #ff9d00)' }}
            >
              <Zap size={18} color="#000" strokeWidth={2.5} />
            </div>
            {!collapsed && (
              <span
                className="text-lg font-extrabold tracking-tight whitespace-nowrap"
                style={{
                  background: 'linear-gradient(135deg, #fff 0%, #ffe27a 50%, #ffcc00 100%)',
                  WebkitBackgroundClip: 'text',
                  WebkitTextFillColor: 'transparent',
                }}
              >
                BeepApp SaaS
              </span>
            )}
          </div>
        </div>

        {/* Profile Switcher */}
        {!collapsed && (
          <div className="px-4 pt-4 pb-2">
            <button
              onClick={() => setProfileOpen(!profileOpen)}
              className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all duration-200"
              style={{
                background: 'rgba(255,255,255,0.04)',
                border: '1px solid rgba(255,255,255,0.06)',
              }}
              onMouseEnter={(e) => { e.currentTarget.style.background = 'rgba(255,255,255,0.08)'; }}
              onMouseLeave={(e) => { e.currentTarget.style.background = 'rgba(255,255,255,0.04)'; }}
            >
              <div
                className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
                style={{ background: `${activeProfile.color}22`, color: activeProfile.color }}
              >
                <activeProfile.icon size={16} />
              </div>
              <div className="flex-1 text-left overflow-hidden">
                <p className="text-xs font-semibold text-white/90 truncate">{activeProfile.label}</p>
                <p className="text-[10px] text-white/40 truncate">Perfil ativo</p>
              </div>
              <ChevronDown
                size={14}
                className="text-white/30 transition-transform duration-200"
                style={{ transform: profileOpen ? 'rotate(180deg)' : 'rotate(0)' }}
              />
            </button>

            {/* Profile Dropdown */}
            {profileOpen && (
              <div
                className="mt-2 rounded-xl overflow-hidden"
                style={{
                  background: 'rgba(14,14,20,0.98)',
                  border: '1px solid rgba(255,255,255,0.08)',
                  boxShadow: '0 16px 48px rgba(0,0,0,0.6)',
                }}
              >
                {PROFILES.map((p) => (
                  <button
                    key={p.id}
                    className="w-full flex items-center gap-3 px-3 py-2.5 transition-all duration-150 text-left"
                    style={{ background: p.id === activeProfile.id ? 'rgba(255,204,0,0.08)' : 'transparent' }}
                    onMouseEnter={(e) => { e.currentTarget.style.background = 'rgba(255,255,255,0.06)'; }}
                    onMouseLeave={(e) => { e.currentTarget.style.background = p.id === activeProfile.id ? 'rgba(255,204,0,0.08)' : 'transparent'; }}
                    onClick={() => setProfileOpen(false)}
                  >
                    <div
                      className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0"
                      style={{ background: `${p.color}18`, color: p.color }}
                    >
                      <p.icon size={14} />
                    </div>
                    <span className="text-xs text-white/80 truncate">{p.label}</span>
                    {p.id === activeProfile.id && (
                      <div className="ml-auto w-1.5 h-1.5 rounded-full" style={{ background: '#ffcc00' }} />
                    )}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Navigation */}
        <nav className="flex-1 overflow-y-auto py-2 px-3 space-y-4" style={{ scrollbarWidth: 'thin' }}>
          {NAV_SECTIONS.map((section) => (
            <div key={section.title}>
              {!collapsed && (
                <p className="px-3 mb-1.5 text-[10px] font-bold uppercase tracking-widest text-white/25">
                  {section.title}
                </p>
              )}
              <ul className="space-y-0.5">
                {section.items.map((item) => {
                  const isActive =
                    item.path === '/'
                      ? location.pathname === '/'
                      : location.pathname === item.path || location.pathname.startsWith(item.path + '/');
                  return (
                    <li key={item.path}>
                      <Link
                        to={item.path}
                        className={`group flex items-center gap-3 px-3 py-2 rounded-lg transition-all duration-200 ${
                          isActive ? 'text-white' : 'text-white/45 hover:text-white/80'
                        }`}
                        style={{
                          background: isActive
                            ? 'linear-gradient(135deg, rgba(255,204,0,0.12) 0%, rgba(255,157,0,0.06) 100%)'
                            : 'transparent',
                          borderLeft: isActive ? '2px solid #ffcc00' : '2px solid transparent',
                        }}
                        title={collapsed ? item.name : undefined}
                      >
                        <item.icon
                          size={collapsed ? 20 : 17}
                          className="shrink-0 transition-colors"
                          style={{ color: isActive ? '#ffcc00' : undefined }}
                        />
                        {!collapsed && (
                          <span className="text-[13px] font-medium truncate">{item.name}</span>
                        )}
                        {!collapsed && item.badge && (
                          <span className="ml-auto text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-red-500/20 text-red-400">
                            {item.badge}
                          </span>
                        )}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>

        {/* Bottom Actions */}
        <div className="shrink-0 p-3" style={{ borderTop: '1px solid rgba(255,255,255,0.06)' }}>
          <button
            onClick={() => setCollapsed(!collapsed)}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-white/40 hover:text-white/70 transition-colors text-xs"
            style={{ background: 'rgba(255,255,255,0.03)' }}
          >
            {collapsed ? '→' : '← Recolher'}
          </button>
        </div>
      </aside>

      {/* ───── Main Content ───── */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Top Header */}
        <header
          className="h-14 flex items-center justify-between px-6 shrink-0"
          style={{
            background: 'rgba(10,10,14,0.85)',
            borderBottom: '1px solid rgba(255,255,255,0.06)',
          }}
        >
          <div className="flex items-center gap-3">
            <h2 className="text-sm font-semibold text-white/80">
              {NAV_SECTIONS.flatMap((s) => s.items).find(
                (i) =>
                  i.path === '/'
                    ? location.pathname === '/'
                    : location.pathname === i.path || location.pathname.startsWith(i.path + '/')
              )?.name || 'Dashboard'}
            </h2>
          </div>

          <div className="flex items-center gap-3">
            {/* Notifications */}
            <button
              className="relative p-2 rounded-lg transition-colors"
              style={{ background: 'rgba(255,255,255,0.04)' }}
              onMouseEnter={(e) => { e.currentTarget.style.background = 'rgba(255,255,255,0.08)'; }}
              onMouseLeave={(e) => { e.currentTarget.style.background = 'rgba(255,255,255,0.04)'; }}
            >
              <Bell size={17} className="text-white/50" />
              <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-red-500" />
            </button>

            {/* User */}
            <div
              className="flex items-center gap-2.5 pl-3 ml-1"
              style={{ borderLeft: '1px solid rgba(255,255,255,0.08)' }}
            >
              <div
                className="w-8 h-8 rounded-lg flex items-center justify-center"
                style={{ background: 'linear-gradient(135deg, #ffcc00, #ff9d00)' }}
              >
                <User size={15} color="#000" strokeWidth={2.5} />
              </div>
              <div className="text-right">
                <p className="text-xs font-semibold text-white/90 leading-none">Admin</p>
                <p className="text-[10px] text-white/35 leading-none mt-0.5">Beep Corp</p>
              </div>
            </div>
          </div>
        </header>

        {/* Page Content */}
        <main className="flex-1 overflow-y-auto" style={{ background: '#06060a' }}>
          <div className="max-w-[1440px] mx-auto p-6">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
