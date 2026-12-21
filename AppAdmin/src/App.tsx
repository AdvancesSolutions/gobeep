import React, { useState, useEffect, useRef } from "react";
import { 
  Tv, Users, Trash2, 
  LogOut, Loader2, Layers, RefreshCw,
  Bug, Eye, Zap, Lock, Unlock, Radio, Send, Sparkles, ShieldCheck, Terminal,
  Image as ImageIcon, Plus, ExternalLink, Pencil, X, Globe, ArrowLeft,
  Search, CheckSquare, Square, Filter, Activity, ListPlus
} from "lucide-react";
import { motion } from "framer-motion";
import { io, Socket } from "socket.io-client";
import "./App.css";
import AudiencePanel from "./AudiencePanel";
import AdsPanel from "./AdsPanel";
import WaitlistPanel from "./WaitlistPanel";
import M3uPanel from "./M3uPanel";
import M3uChannelsBlock from "./M3uChannelsBlock";

const getBackendUrl = () => {
  if (typeof window !== "undefined") {
    if (window.location.hostname.includes("gobeep.com.br") || window.location.protocol === "https:") {
      return "https://api.gobeep.com.br";
    }
    if (window.location.hostname && window.location.hostname !== "localhost" && window.location.hostname !== "127.0.0.1") {
      return `http://${window.location.hostname}:3002`;
    }
  }
  return "http://localhost:3002";
};
const SERVER_URL = getBackendUrl();

// Login real: o servidor devolve um token que vai em toda chamada ao servidor Beep.
const TOKEN_KEY = "admin_token";
if (typeof window !== "undefined" && !(window as any).__beepFetch) {
  (window as any).__beepFetch = true;
  const orig = window.fetch.bind(window);
  window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    const tok = localStorage.getItem(TOKEN_KEY);
    if (tok && url.startsWith(SERVER_URL)) {
      const h = new Headers(init?.headers || (input instanceof Request ? input.headers : undefined));
      if (!h.has("Authorization")) h.set("Authorization", `Bearer ${tok}`);
      init = { ...init, headers: h };
    }
    const res = await orig(input, init);
    if (res.status === 401 && url.startsWith(SERVER_URL) && !url.endsWith("/admin/login")) {
      localStorage.removeItem(TOKEN_KEY);
      window.dispatchEvent(new Event("beep-logout"));
    }
    return res;
  };
}

interface Channel {
  id: string;
  name: string;
  logo: string;
  url: string;
  group: string;
  enabled: boolean;
}

interface UserStat {
  pin: string;
  beepix: number;
  paired: boolean;
  channelsWatched: string[];
}

export interface Banner {
  id: string;
  name: string;
  imageUrl: string;
  linkUrl?: string;
  slot: "hero_overlay" | "below_hero" | "between_categories" | "sidebar" | "fullscreen";
  startDate?: string;
  endDate?: string;
  active: boolean;
  createdAt?: number;
}

interface SystemConfig {
  debugLogEnabled: boolean;
  tvVisibility: {
    chat: boolean;
    qrCode: boolean;
    ads: boolean;
    polls: boolean;
    watermark: boolean;
    theme: string;
  };
  secretFeatures: {
    matrixMode: boolean;
    turboLatency: boolean;
    godMode: boolean;
  };
}

interface LogEntry {
  id: string;
  message: string;
  stack?: string;
  source: string;
  type: string;
  ts: number;
}

interface AdLayout {
  id: string;
  name: string;
  adContainerCss: Record<string, string>;
  videoCss: Record<string, string>;
}

export default function App() {
  const [isLogged, setIsLogged] = useState(() => {
    if (typeof window === "undefined") return false;
    localStorage.removeItem("admin_logged"); // acesso antigo, sem validacao
    return !!localStorage.getItem(TOKEN_KEY);
  });
  useEffect(() => {
    const out = () => setIsLogged(false);
    window.addEventListener("beep-logout", out);
    if (localStorage.getItem(TOKEN_KEY)) fetch(`${SERVER_URL}/admin/session`).then((r) => r.json()).then((d) => { if (typeof d.recoveryLeft === "number") setRcLeft(d.recoveryLeft); }).catch(() => {});
    return () => window.removeEventListener("beep-logout", out);
  }, []);
  const [pwOpen, setPwOpen] = useState(false);
  const [pwCur, setPwCur] = useState("");
  const [pwNew, setPwNew] = useState("");
  const [pwNew2, setPwNew2] = useState("");
  const [pwMsg, setPwMsg] = useState("");
  // codigos de recuperacao (sem e-mail)
  const [rcLeft, setRcLeft] = useState<number | null>(null);
  const [rcCur, setRcCur] = useState("");
  const [rcCodes, setRcCodes] = useState<string[]>([]);
  const [rcMsg, setRcMsg] = useState("");
  const handleRecoveryCodes = async () => {
    setRcMsg("");
    try {
      const r = await fetch(`${SERVER_URL}/admin/recovery-codes`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ current: rcCur }) });
      const d = await r.json();
      if (!r.ok) return setRcMsg(d.error || "Não foi possível gerar os códigos.");
      setRcCodes(d.codes); setRcLeft(d.codes.length); setRcCur("");
    } catch { setRcMsg("Sem conexão com o servidor."); }
  };
  const downloadCodes = () => {
    const txt = "Painel Gerencial Beep - códigos de recuperação\nCada código vale uma vez. Use em \"Esqueci a senha\" na tela de login.\nGerados em " + new Date().toLocaleString("pt-BR") + "\n\n" + rcCodes.join("\n") + "\n";
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([txt], { type: "text/plain" }));
    a.download = "beep-painel-codigos-recuperacao.txt";
    a.click();
  };
  // tela "Esqueci a senha"
  const [forgot, setForgot] = useState(false);
  const [fgCode, setFgCode] = useState("");
  const [fgNew, setFgNew] = useState("");
  const [fgNew2, setFgNew2] = useState("");
  const [fgMsg, setFgMsg] = useState("");
  const handleRecover = async (e: React.FormEvent) => {
    e.preventDefault();
    if (fgNew.length < 10) return setFgMsg("A nova senha precisa ter pelo menos 10 caracteres.");
    if (fgNew !== fgNew2) return setFgMsg("A confirmação não confere.");
    try {
      const r = await fetch(`${SERVER_URL}/admin/recover`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code: fgCode, next: fgNew }) });
      const d = await r.json();
      if (!r.ok) return setFgMsg(d.error || "Não foi possível recuperar.");
      localStorage.setItem(TOKEN_KEY, d.token);
      setRcLeft(d.recoveryLeft);
      setFgCode(""); setFgNew(""); setFgNew2(""); setFgMsg(""); setForgot(false);
      setIsLogged(true);
    } catch { setFgMsg("Sem conexão com o servidor Beep."); }
  };
  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pwNew.length < 10) return setPwMsg("A nova senha precisa ter pelo menos 10 caracteres.");
    if (pwNew !== pwNew2) return setPwMsg("A confirmação não confere.");
    try {
      const r = await fetch(`${SERVER_URL}/admin/password`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ current: pwCur, next: pwNew }) });
      const d = await r.json();
      if (!r.ok) return setPwMsg(d.error || "Não foi possível trocar a senha.");
      localStorage.setItem(TOKEN_KEY, d.token);
      setPwCur(""); setPwNew(""); setPwNew2(""); setPwMsg("Senha trocada.");
      setTimeout(() => { setPwOpen(false); setPwMsg(""); }, 1500);
    } catch { setPwMsg("Sem conexão com o servidor."); }
  };
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleLogout = () => {
    localStorage.removeItem(TOKEN_KEY);
    setIsLogged(false);
  };
  
  // Tabs
  type TabType = "tv_controls" | "logs" | "remote" | "god_mode" | "channels" | "m3u" | "banners" | "users" | "layouts" | "audience" | "waitlist";
  const [activeTab, setActiveTab] = useState<TabType>("tv_controls");

  // System Config State (Super Admin)
  const [systemConfig, setSystemConfig] = useState<SystemConfig>({
    debugLogEnabled: false,
    tvVisibility: { chat: true, qrCode: true, ads: true, polls: true, watermark: true, theme: 'dark' },
    secretFeatures: { matrixMode: false, turboLatency: false, godMode: false }
  });

  // Logs & Erros
  const [tvLogs, setTvLogs] = useState<LogEntry[]>([]);
  const [logFilter, setLogFilter] = useState<string>("all");
  const [selectedStack, setSelectedStack] = useState<string | null>(null);

  // Comandos Remotos
  const [toastInput, setToastInput] = useState("");
  const [toastSentSuccess, setToastSentSuccess] = useState(false);
  const [selectedChannelForForce, setSelectedChannelForForce] = useState("");

  // God Mode
  const [godModeUnlocked, setGodModeUnlocked] = useState(false);
  const [godPinInput, setGodPinInput] = useState("");
  const [godPinError, setGodPinError] = useState("");
  const [beepixTargetPin, setBeepixTargetPin] = useState("646464");
  const [beepixAmountInput, setBeepixAmountInput] = useState("5000");
  const [beepixInjectSuccess, setBeepixInjectSuccess] = useState(false);

  // Dados do Admin
  const [channels, setChannels] = useState<Channel[]>([]);
  const [channelCategory, setChannelCategory] = useState("Todos");
  const [channelSearch, setChannelSearch] = useState("");
  const [isBulkUpdating, setIsBulkUpdating] = useState(false);
  const [users, setUsers] = useState<UserStat[]>([]);

  // Banners
  const [banners, setBanners] = useState<Banner[]>([]);
  const [editingBannerId, setEditingBannerId] = useState<string | null>(null);
  const [bannerForm, setBannerForm] = useState({
    name: "",
    imageUrl: "",
    linkUrl: "",
    slot: "below_hero" as Banner["slot"],
    startDate: new Date().toISOString().split("T")[0],
    endDate: "",
    active: true
  });
  const [bannerSaving, setBannerSaving] = useState(false);
  const [bannerMsg, setBannerMsg] = useState("");

  // Ad Layouts
  const [, setLayouts] = useState<AdLayout[]>([]);

  // Socket.io connection for Super Admin live updates
  const socketRef = useRef<Socket | null>(null);

  useEffect(() => {
    const s = io(SERVER_URL, { transports: ['polling', 'websocket'], reconnection: true, reconnectionDelay: 1000 });
    socketRef.current = s;

    s.on('tv_config_update', (cfg: Partial<SystemConfig>) => {
      setSystemConfig(prev => ({
        ...prev,
        ...cfg,
        tvVisibility: { ...prev.tvVisibility, ...(cfg.tvVisibility || {}) },
        secretFeatures: { ...prev.secretFeatures, ...(cfg.secretFeatures || {}) }
      }));
    });

    s.on('tv_error_reported', (entry: LogEntry) => {
      setTvLogs(prev => [entry, ...prev.slice(0, 199)]);
    });

    s.on('logs_cleared', () => {
      setTvLogs([]);
    });

    s.on('banners_updated', (updated: Banner[]) => {
      setBanners(updated);
    });

    return () => {
      s.disconnect();
    };
  }, []);

  // API Loaders
  const loadSystemConfig = async () => {
    try {
      const res = await fetch(`${SERVER_URL}/admin/config`);
      if (res.ok) setSystemConfig(await res.json());
    } catch {}
  };

  const updateSystemConfig = async (newCfg: Partial<SystemConfig>) => {
    const updated = {
      ...systemConfig,
      ...newCfg,
      tvVisibility: { ...systemConfig.tvVisibility, ...(newCfg.tvVisibility || {}) },
      secretFeatures: { ...systemConfig.secretFeatures, ...(newCfg.secretFeatures || {}) }
    };
    setSystemConfig(updated);
    try {
      await fetch(`${SERVER_URL}/admin/config`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updated)
      });
    } catch {}
  };

  const loadLogs = async () => {
    try {
      const res = await fetch(`${SERVER_URL}/admin/logs`);
      if (res.ok) setTvLogs(await res.json());
    } catch {}
  };

  const clearLogs = async () => {
    try {
      await fetch(`${SERVER_URL}/admin/logs`, { method: 'DELETE' });
      setTvLogs([]);
    } catch {}
  };

  const sendRemoteCommand = async (action: string, payload?: any) => {
    try {
      await fetch(`${SERVER_URL}/admin/command`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, payload })
      });
    } catch {}
  };

  const loadBanners = async () => {
    try {
      const res = await fetch(`${SERVER_URL}/admin/banners`);
      if (res.ok) {
        const data = await res.json();
        setBanners(data);
      }
    } catch {}
  };

  const handleEditBanner = (b: Banner) => {
    setEditingBannerId(b.id);
    setBannerForm({
      name: b.name,
      imageUrl: b.imageUrl,
      linkUrl: b.linkUrl || "",
      slot: b.slot,
      startDate: b.startDate || new Date().toISOString().split("T")[0],
      endDate: b.endDate || "",
      active: b.active
    });
    setBannerMsg("Editando banner: " + b.name);
    window.scrollTo({ top: 100, behavior: 'smooth' });
  };

  const handleCancelEdit = () => {
    setEditingBannerId(null);
    setBannerForm({
      name: "",
      imageUrl: "",
      linkUrl: "",
      slot: "below_hero",
      startDate: new Date().toISOString().split("T")[0],
      endDate: "",
      active: true
    });
    setBannerMsg("");
  };

  const handleSaveBanner = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bannerForm.name || !bannerForm.imageUrl) return;
    setBannerSaving(true);
    setBannerMsg("");
    try {
      const payload = editingBannerId ? { ...bannerForm, id: editingBannerId } : bannerForm;
      const res = await fetch(`${SERVER_URL}/admin/banners`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      if (res.ok) {
        setBannerMsg(editingBannerId ? "Banner atualizado com sucesso na TV!" : "Banner publicado com sucesso na TV!");
        setEditingBannerId(null);
        setBannerForm({
          name: "",
          imageUrl: "",
          linkUrl: "",
          slot: "below_hero",
          startDate: new Date().toISOString().split("T")[0],
          endDate: "",
          active: true
        });
        loadBanners();
        setTimeout(() => setBannerMsg(""), 4000);
      }
    } catch {
      setBannerMsg("Erro ao salvar banner.");
    } finally {
      setBannerSaving(false);
    }
  };

  const handleToggleBanner = async (id: string) => {
    try {
      const res = await fetch(`${SERVER_URL}/admin/banners/${id}/toggle`, { method: 'PATCH' });
      if (res.ok) loadBanners();
    } catch {}
  };

  const handleDeleteBanner = async (id: string) => {
    if (!confirm("Deseja realmente excluir este banner?")) return;
    try {
      const res = await fetch(`${SERVER_URL}/admin/banners/${id}`, { method: 'DELETE' });
      if (res.ok) loadBanners();
    } catch {}
  };

  const loadChannels = async () => {
    try {
      const res = await fetch(`${SERVER_URL}/admin/channels`);
      if (res.ok) {
        const data = await res.json();
        setChannels(data);
      }
    } catch {
      setError("Erro ao conectar com o backend. Verifique se o servidor está rodando.");
    }
  };

  const loadUsers = async () => {
    try {
      const res = await fetch(`${SERVER_URL}/admin/users`);
      if (res.ok) setUsers(await res.json());
    } catch {}
  };

  const loadLayouts = async () => {
    try {
      const res = await fetch(`${SERVER_URL}/admin/layouts`);
      if (res.ok) setLayouts(await res.json());
    } catch {}
  };

  useEffect(() => {
    if (isLogged) {
      loadSystemConfig();
      loadLogs();
      loadBanners();
      loadChannels();
      loadUsers();
      loadLayouts();
    }
  }, [isLogged]);

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");

    fetch(`${SERVER_URL}/admin/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ user: username.trim(), password }),
    })
      .then(async (r) => {
        const d = await r.json().catch(() => ({}));
        if (r.ok && d.token) {
          localStorage.setItem(TOKEN_KEY, d.token);
          setPassword("");
          setIsLogged(true);
        } else {
          setError(d.error || "Usuário ou senha inválidos.");
        }
      })
      .catch(() => setError("Sem conexão com o servidor Beep."))
      .finally(() => setLoading(false));
  };

  const handleToggleChannel = async (id: string, currentStatus: boolean) => {
    setChannels(prev => prev.map(c => c.id === id ? { ...c, enabled: !currentStatus } : c));
    try {
      await fetch(`${SERVER_URL}/admin/channels/toggle`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, enabled: !currentStatus }),
      });
    } catch {}
  };

  const channelCategories = React.useMemo(() => {
    const set = new Set<string>();
    channels.forEach(c => { if (c.group) set.add(c.group); });
    return ["Todos", ...Array.from(set).sort()];
  }, [channels]);

  const filteredChannels = React.useMemo(() => {
    return channels.filter(c => {
      const matchCat = channelCategory === "Todos" || c.group === channelCategory;
      const matchSearch = !channelSearch.trim() || c.name.toLowerCase().includes(channelSearch.toLowerCase().trim());
      return matchCat && matchSearch;
    });
  }, [channels, channelCategory, channelSearch]);

  const activeChannelsCount = React.useMemo(() => channels.filter(c => c.enabled !== false).length, [channels]);
  const inactiveChannelsCount = channels.length - activeChannelsCount;

  // selecao de canais para ativar/desativar em lote
  const [pickedIds, setPickedIds] = useState<Set<string>>(new Set());
  const togglePick = (id: string) => setPickedIds(prev => {
    const next = new Set(prev);
    if (next.has(id)) next.delete(id); else next.add(id);
    return next;
  });
  const allVisiblePicked = filteredChannels.length > 0 && filteredChannels.every(c => pickedIds.has(c.id));
  const togglePickVisible = () => setPickedIds(prev => {
    const next = new Set(prev);
    filteredChannels.forEach(c => { if (allVisiblePicked) next.delete(c.id); else next.add(c.id); });
    return next;
  });

  const handleSetPicked = async (enable: boolean) => {
    const ids = channels.filter(c => pickedIds.has(c.id)).map(c => c.id);
    if (ids.length === 0) return; // lista vazia no servidor significa "todos"
    setIsBulkUpdating(true);
    try {
      const res = await fetch(`${SERVER_URL}/admin/channels/set-all`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ enabled: enable, ids }),
      });
      if (!res.ok) throw new Error(String(res.status));
      setPickedIds(new Set());
      setTestStatusMsg(`${ids.length} canais ${enable ? "ativados" : "desativados"}.`);
      await loadChannels();
    } catch {
      setTestStatusMsg("Não foi possível salvar. Entre de novo no painel e tente outra vez.");
    } finally {
      setIsBulkUpdating(false);
      setTimeout(() => setTestStatusMsg(null), 5000);
    }
  };

  const handleSelectAllFiltered = async (enable: boolean) => {
    setIsBulkUpdating(true);
    const targetIds = filteredChannels.map(c => c.id);
    setChannels(prev => prev.map(c => targetIds.includes(c.id) ? { ...c, enabled: enable } : c));
    try {
      await fetch(`${SERVER_URL}/admin/channels/set-all`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ enabled: enable, ids: targetIds }),
      });
    } catch (e) {
      console.error(e);
    } finally {
      setIsBulkUpdating(false);
    }
  };

  const [testStatusMsg, setTestStatusMsg] = useState<string | null>(null);

  const handleSelectOnlyWorking = async () => {
    setIsBulkUpdating(true);
    setTestStatusMsg("Testando streams em tempo real...");
    try {
      const res = await fetch(`${SERVER_URL}/admin/channels/test-streams`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ autoFilter: true }),
      });
      if (res.ok) {
        const data = await res.json();
        setTestStatusMsg(`Verificação concluída: ${data.onlineCount} online ativados, ${data.offlineCount} offline desativados`);
        await loadChannels();
        setTimeout(() => setTestStatusMsg(null), 7000);
      } else {
        throw new Error("Falha no teste");
      }
    } catch (e) {
      const workingIds = channels
        .filter(c => c.url && !c.url.includes("stream.test") && c.url.startsWith("http"))
        .map(c => c.id);
      const workingSet = new Set(workingIds);
      setChannels(prev => prev.map(c => ({ ...c, enabled: workingSet.has(c.id) })));
      try {
        await fetch(`${SERVER_URL}/admin/channels/set-all`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ enabled: true, ids: workingIds }),
        });
        const nonWorkingIds = channels.filter(c => !workingSet.has(c.id)).map(c => c.id);
        if (nonWorkingIds.length > 0) {
          await fetch(`${SERVER_URL}/admin/channels/set-all`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ enabled: false, ids: nonWorkingIds }),
          });
        }
      } catch {}
      setTestStatusMsg("Filtro básico de URLs ativas aplicado.");
      setTimeout(() => setTestStatusMsg(null), 4000);
    } finally {
      setIsBulkUpdating(false);
    }
  };

  // Teste de todos os canais do projeto: so mostra o resultado, nao desliga nada
  const [projectTest, setProjectTest] = useState<{ running: boolean; online: number; offline: number; results: Record<string, boolean> } | null>(null);

  const handleTestProjectAll = async () => {
    setProjectTest({ running: true, online: 0, offline: 0, results: {} });
    try {
      const res = await fetch(`${SERVER_URL}/admin/channels/test-streams`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ autoFilter: false }),
      });
      if (!res.ok) throw new Error("falha");
      const data = await res.json();
      const results: Record<string, boolean> = data.results || {};
      const online = Object.values(results).filter(Boolean).length;
      setProjectTest({ running: false, online, offline: Object.keys(results).length - online, results });
    } catch {
      setProjectTest(null);
      setTestStatusMsg("Não consegui testar os canais do projeto.");
      setTimeout(() => setTestStatusMsg(null), 5000);
    }
  };

  const handleOffProjectFailed = async () => {
    if (!projectTest) return;
    const ids = Object.entries(projectTest.results).filter(([, ok]) => !ok).map(([id]) => id);
    if (!ids.length) return;
    await fetch(`${SERVER_URL}/admin/channels/set-all`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ enabled: false, ids }),
    });
    setTestStatusMsg(`${ids.length} canais offline desligados.`);
    setTimeout(() => setTestStatusMsg(null), 5000);
    await loadChannels();
  };

  const handleSendToast = async () => {
    if (!toastInput.trim()) return;
    await sendRemoteCommand('toast_message', { text: toastInput.trim() });
    setToastSentSuccess(true);
    setTimeout(() => setToastSentSuccess(false), 3000);
    setToastInput("");
  };

  const handleForceChannel = async () => {
    if (!selectedChannelForForce) return;
    await sendRemoteCommand('force_channel', { channelId: selectedChannelForForce });
  };

  const handleInjectBeepix = async () => {
    if (!beepixTargetPin.trim()) return;
    await sendRemoteCommand('add_beepix_pin', { pin: beepixTargetPin.trim(), amount: Number(beepixAmountInput) || 5000 });
    setBeepixInjectSuccess(true);
    setTimeout(() => setBeepixInjectSuccess(false), 3000);
    loadUsers();
  };

  const handleUnlockGodMode = (e: React.FormEvent) => {
    e.preventDefault();
    if (godPinInput === "7777" || godPinInput === "admin" || godPinInput === "beep") {
      setGodModeUnlocked(true);
      setGodPinError("");
    } else {
      setGodPinError("PIN Incorreto! Tente 7777");
    }
  };

  if (!isLogged) {
    return (
      <div className="admin-login">
        <motion.div 
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="login-box"
        >
          <div className="flex justify-center mb-5">
            <div className="w-16 h-16 rounded-2xl bg-white/[0.04] border border-white/10 flex items-center justify-center shadow-2xl overflow-hidden p-2">
              <img src="/beep-logo.png" alt="GoBeep" className="w-10 h-10 object-contain" />
            </div>
          </div>
          <div className="flex items-center justify-center gap-2 mb-1">
            <h1 className="login-title">Painel Gerencial</h1>
            <span className="text-[10px] uppercase tracking-wider font-bold px-2 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-300">
              PRO
            </span>
          </div>
          <p className="login-desc">Central de Gestão, Transmissão & Smart TV GoBeep</p>

          {forgot ? (
          <form onSubmit={handleRecover} className="login-form">
            {fgMsg && <div className="login-error">{fgMsg}</div>}
            <p className="text-xs text-slate-400 -mt-1 mb-1">Digite um dos códigos de recuperação gerados no painel (em "Trocar senha") e escolha uma nova senha. Cada código vale uma vez.</p>
            <div className="form-group">
              <label>Código de recuperação</label>
              <input type="text" value={fgCode} onChange={e => setFgCode(e.target.value)} placeholder="XXXX-XXXX-XXXX" required autoComplete="off" />
            </div>
            <div className="form-group">
              <label>Nova senha</label>
              <input type="password" value={fgNew} onChange={e => setFgNew(e.target.value)} placeholder="mínimo 10 caracteres" required autoComplete="new-password" />
            </div>
            <div className="form-group">
              <label>Repita a nova senha</label>
              <input type="password" value={fgNew2} onChange={e => setFgNew2(e.target.value)} placeholder="••••••••" required autoComplete="new-password" />
            </div>
            <button type="submit" className="btn-login"><Unlock className="w-4 h-4" /><span>Redefinir senha e entrar</span></button>
            <button type="button" onClick={() => { setForgot(false); setFgMsg(""); }} className="text-xs text-slate-400 hover:text-amber-400 mt-2">Voltar ao login</button>
          </form>
          ) : (
          <form onSubmit={handleLogin} className="login-form">
            {error && <div className="login-error">{error}</div>}
            
            <div className="form-group">
              <label>Usuário Administrador</label>
              <input 
                type="text" 
                value={username} 
                onChange={e => setUsername(e.target.value)}
                placeholder="admin"
                required
              />
            </div>

            <div className="form-group">
              <label>Senha de Acesso</label>
              <input 
                type="password" 
                value={password} 
                onChange={e => setPassword(e.target.value)}
                placeholder="••••••••"
                required
              />
            </div>

            <button type="submit" disabled={loading} className="btn-login">
              {loading ? <Loader2 className="w-5 h-5 animate-spin mx-auto" /> : (
                <>
                  <Lock className="w-4 h-4" />
                  <span>Acessar Painel Gerencial</span>
                </>
              )}
            </button>
            <button type="button" onClick={() => { setForgot(true); setError(""); }} className="text-xs text-slate-400 hover:text-amber-400 mt-2">Esqueci a senha</button>
          </form>
          )}

          <div className="mt-8 pt-4 border-t border-white/[0.08] flex items-center justify-between text-xs text-slate-400">
            <a href="https://gobeep.com.br" className="hover:text-amber-400 flex items-center gap-1.5 transition-colors">
              <ArrowLeft className="w-3.5 h-3.5" /> Voltar ao Portal
            </a>
            <span className="text-[11px] text-slate-500 font-mono">v2.4 Enterprise</span>
          </div>
        </motion.div>
      </div>
    );
  }

  const filteredLogs = tvLogs.filter(l => {
    if (logFilter === "all") return true;
    return l.type.toLowerCase().includes(logFilter);
  });

  return (
    <div className="admin-app">
      {/* Top Header */}
      <header className="admin-header">
        <div className="header-left">
          <div className="w-11 h-11 bg-white/[0.04] border border-white/10 rounded-2xl flex items-center justify-center shadow-lg overflow-hidden p-1.5">
            <img src="/beep-logo.png" alt="GoBeep Logo" className="w-7 h-7 object-contain" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="header-title">PAINEL GERENCIAL</h1>
              <span className="bg-amber-500/15 text-amber-300 text-[10px] font-bold px-2 py-0.5 rounded-full border border-amber-500/30 uppercase tracking-wider">
                PRO ENTERPRISE
              </span>
            </div>
            <span className="header-subtitle">Controle Operacional em Tempo Real | Smart TV, Web & Transmissão</span>
          </div>
        </div>

        <div className="header-right flex items-center gap-3">
          <div className="flex items-center gap-2 bg-emerald-500/10 border border-emerald-500/25 px-3 py-1.5 rounded-xl text-emerald-400 text-xs font-mono font-medium">
            <span className="w-2 h-2 bg-emerald-400 rounded-full animate-ping" />
            <span>SOCKET LIVE: 3002</span>
          </div>

          <a
            href="https://gobeep.com.br"
            target="_blank"
            rel="noreferrer"
            className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] text-slate-300 hover:text-white border border-white/10 text-xs font-semibold transition-all"
            title="Ir para o Portal GoBeep"
          >
            <Globe className="w-3.5 h-3.5 text-amber-400" />
            <span>Portal Principal</span>
            <ExternalLink className="w-3 h-3 opacity-60" />
          </a>

          <button
            onClick={() => { setPwOpen(true); setPwMsg(""); }}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] text-slate-300 hover:text-white border border-white/10 text-xs font-semibold transition-all cursor-pointer"
          >
            <Lock className="w-3.5 h-3.5 text-amber-400" /> Trocar senha
            {rcLeft === 0 && <span className="ml-1 w-2 h-2 rounded-full bg-amber-400" title="Gere os códigos de recuperação" />}
          </button>

          <button onClick={handleLogout} className="btn-logout cursor-pointer">
            <LogOut className="w-4 h-4" /> Sair
          </button>
        </div>
      </header>

      {pwOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4" onClick={() => setPwOpen(false)}>
          <form onSubmit={handleChangePassword} onClick={(e) => e.stopPropagation()} className="w-full max-w-sm bg-[#0c0c14] border border-white/10 rounded-2xl p-6 space-y-3">
            <h3 className="text-lg font-bold text-white flex items-center gap-2"><Lock className="w-5 h-5 text-amber-400" /> Trocar senha do painel</h3>
            <input type="password" value={pwCur} onChange={(e) => setPwCur(e.target.value)} placeholder="Senha atual" required className="w-full bg-black/40 border border-white/10 rounded-lg px-3 py-2 text-white text-sm" />
            <input type="password" value={pwNew} onChange={(e) => setPwNew(e.target.value)} placeholder="Nova senha (mín. 10 caracteres)" required className="w-full bg-black/40 border border-white/10 rounded-lg px-3 py-2 text-white text-sm" />
            <input type="password" value={pwNew2} onChange={(e) => setPwNew2(e.target.value)} placeholder="Repita a nova senha" required className="w-full bg-black/40 border border-white/10 rounded-lg px-3 py-2 text-white text-sm" />
            {pwMsg && <div className="text-xs text-amber-300">{pwMsg}</div>}
            <div className="flex justify-end gap-2 pt-1">
              <button type="button" onClick={() => setPwOpen(false)} className="px-4 py-2 rounded-lg border border-white/10 text-slate-300 text-sm">Cancelar</button>
              <button type="submit" className="px-4 py-2 rounded-lg bg-amber-500 text-black text-sm font-bold">Salvar</button>
            </div>
            <p className="text-[11px] text-slate-500">Ao trocar, os outros acessos abertos com a senha antiga são encerrados.</p>

            <div className="pt-4 mt-2 border-t border-white/10 space-y-2">
              <h4 className="text-sm font-bold text-white">Códigos de recuperação</h4>
              <p className="text-[11px] text-slate-400">Servem para entrar se você esquecer a senha (link "Esqueci a senha" no login). {rcLeft !== null && <b className={rcLeft ? "text-emerald-400" : "text-amber-400"}>{rcLeft ? `${rcLeft} código(s) disponível(is).` : "Nenhum código gerado ainda."}</b>}</p>
              {rcCodes.length > 0 ? (
                <div className="space-y-2">
                  <div className="grid grid-cols-2 gap-1 font-mono text-sm text-amber-200 bg-black/40 border border-amber-500/30 rounded-lg p-3">
                    {rcCodes.map((c) => <span key={c}>{c}</span>)}
                  </div>
                  <p className="text-[11px] text-amber-300">Guarde agora: eles não aparecem de novo. Gerar outros invalida estes.</p>
                  <div className="flex gap-2">
                    <button type="button" onClick={() => navigator.clipboard?.writeText(rcCodes.join("\n"))} className="px-3 py-1.5 rounded-lg border border-white/10 text-slate-300 text-xs">Copiar</button>
                    <button type="button" onClick={downloadCodes} className="px-3 py-1.5 rounded-lg border border-white/10 text-slate-300 text-xs">Baixar .txt</button>
                    <button type="button" onClick={() => setRcCodes([])} className="px-3 py-1.5 rounded-lg border border-white/10 text-slate-300 text-xs ml-auto">Já guardei</button>
                  </div>
                </div>
              ) : (
                <div className="flex gap-2">
                  <input type="password" value={rcCur} onChange={(e) => setRcCur(e.target.value)} placeholder="Senha atual" className="flex-1 bg-black/40 border border-white/10 rounded-lg px-3 py-2 text-white text-sm" />
                  <button type="button" onClick={handleRecoveryCodes} className="px-3 py-2 rounded-lg bg-white/10 text-white text-xs font-bold">Gerar códigos</button>
                </div>
              )}
              {rcMsg && <div className="text-xs text-amber-300">{rcMsg}</div>}
            </div>
          </form>
        </div>
      )}

      {/* Main Container */}
      <div className="admin-container">
        {/* Sidebar Nav */}
        <aside className="admin-sidebar">
          <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500 px-3 py-1">
            Operação & TV
          </div>

          <button 
            className={`nav-item ${activeTab === 'audience' ? 'active' : ''}`}
            onClick={() => setActiveTab('audience')}
          >
            <Activity className="w-5 h-5 text-amber-400" />
            <span>Audiência</span>
          </button>

          <button 
            className={`nav-item ${activeTab === 'tv_controls' ? 'active' : ''}`}
            onClick={() => setActiveTab('tv_controls')}
          >
            <Eye className="w-5 h-5 text-amber-400" />
            <span>TV & Visibilidade</span>
          </button>

          <button 
            className={`nav-item ${activeTab === 'logs' ? 'active' : ''}`}
            onClick={() => setActiveTab('logs')}
          >
            <Bug className="w-5 h-5 text-emerald-400" />
            <span>Logs & Erros TV</span>
            {tvLogs.length > 0 && (
              <span className="ml-auto bg-emerald-500/20 text-emerald-400 text-xs font-mono font-bold px-2 py-0.5 rounded-full border border-emerald-500/40">
                {tvLogs.length}
              </span>
            )}
          </button>

          <button 
            className={`nav-item ${activeTab === 'remote' ? 'active' : ''}`}
            onClick={() => setActiveTab('remote')}
          >
            <Radio className="w-5 h-5 text-cyan-400" />
            <span>Comandos Remotos</span>
          </button>

          <button 
            className={`nav-item ${activeTab === 'god_mode' ? 'active' : ''}`}
            onClick={() => setActiveTab('god_mode')}
          >
            <Sparkles className="w-5 h-5 text-purple-400" />
            <span>Ajustes Avançados</span>
            {godModeUnlocked && <span className="ml-auto text-xs text-amber-400">🔓</span>}
          </button>

          <div className="my-2 border-t border-white/[0.08]" />

          <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500 px-3 py-1">
            Mídias & Rede
          </div>

          <button 
            className={`nav-item ${activeTab === 'banners' ? 'active' : ''}`}
            onClick={() => setActiveTab('banners')}
          >
            <ImageIcon className="w-5 h-5 text-emerald-400" />
            <span>Banners TV & Web</span>
            {banners.length > 0 && (
              <span className="ml-auto bg-emerald-500/20 text-emerald-400 text-xs font-mono font-bold px-2 py-0.5 rounded-full border border-emerald-500/40">
                {banners.filter(b => b.active).length}
              </span>
            )}
          </button>

          <button 
            className={`nav-item ${activeTab === 'channels' ? 'active' : ''}`}
            onClick={() => setActiveTab('channels')}
          >
            <Tv className="w-5 h-5 text-blue-400" />
            <span>Canais IPTV</span>
          </button>

          <button
            className={`nav-item ${activeTab === 'm3u' ? 'active' : ''}`}
            onClick={() => setActiveTab('m3u')}
          >
            <ListPlus className="w-5 h-5 text-emerald-400" />
            <span>Listas M3U</span>
          </button>

          <button 
            className={`nav-item ${activeTab === 'layouts' ? 'active' : ''}`}
            onClick={() => setActiveTab('layouts')}
          >
            <Layers className="w-5 h-5 text-amber-400" />
            <span>Formatos Anúncio</span>
          </button>

          <button
            className={`nav-item ${activeTab === 'waitlist' ? 'active' : ''}`}
            onClick={() => setActiveTab('waitlist')}
          >
            <ListPlus className="w-5 h-5 text-emerald-400" />
            <span>Lista de Espera</span>
          </button>

          <button 
            className={`nav-item ${activeTab === 'users' ? 'active' : ''}`}
            onClick={() => setActiveTab('users')}
          >
            <Users className="w-5 h-5 text-pink-400" />
            <span>Usuários & PINs</span>
          </button>
        </aside>

        {/* Content Area */}
        <main className="admin-content">
          {activeTab === "audience" && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
              <AudiencePanel serverUrl={SERVER_URL} />
            </motion.div>
          )}

          {/* TAB 1: TV CONTROLS & VISIBILIDADE */}
          {activeTab === "tv_controls" && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
              <div className="bg-gradient-to-r from-amber-500/10 via-amber-500/5 to-transparent p-6 rounded-2xl border border-amber-500/30">
                <h2 className="text-xl font-black text-amber-400 flex items-center gap-2 mb-1">
                  <Eye className="w-6 h-6" /> Controle de Exibição & Log de Erros na Smart TV
                </h2>
                <p className="text-sm text-gray-400">
                  Altere a visibilidade de componentes e ative/desative o console de debug na tela da TV em tempo real.
                </p>
              </div>

              {/* Master Debug Log Switch */}
              <div className="bg-[#0c0c14] p-6 rounded-2xl border border-emerald-500/30 shadow-xl flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <div className="p-3 bg-emerald-500/20 rounded-xl text-emerald-400 border border-emerald-500/40">
                    <Terminal className="w-7 h-7" />
                  </div>
                  <div>
                    <h3 className="text-lg font-bold text-white flex items-center gap-2">
                      Console de Log de Erros na Tela da TV
                      {systemConfig.debugLogEnabled ? (
                        <span className="bg-emerald-500/20 text-emerald-400 text-xs px-2 py-0.5 rounded font-mono border border-emerald-500/40">ATIVO NA TV</span>
                      ) : (
                        <span className="bg-gray-800 text-gray-400 text-xs px-2 py-0.5 rounded font-mono">OCULTO</span>
                      )}
                    </h3>
                    <p className="text-xs text-gray-400 mt-1">
                      Quando ativado, exibe um quadro verde flutuante no canto superior esquerdo da TV com logs de reprodução e erros.
                    </p>
                  </div>
                </div>

                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={!!systemConfig?.debugLogEnabled}
                    onChange={(e) => updateSystemConfig({ debugLogEnabled: e.target.checked })}
                    className="sr-only peer"
                  />
                  <div className="w-14 h-7 bg-gray-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-0.5 after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-6 after:w-6 after:transition-all peer-checked:bg-emerald-500"></div>
                </label>
              </div>

              {/* Component Visibility Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {/* Chat Switch */}
                <div className="bg-[#0c0c14] p-5 rounded-xl border border-white/10 flex items-center justify-between">
                  <div>
                    <h4 className="font-bold text-white text-sm">Chat ao Vivo</h4>
                    <p className="text-xs text-gray-400">Gaveta de mensagens na TV</p>
                  </div>
                  <input 
                    type="checkbox" 
                    checked={!!systemConfig?.tvVisibility?.chat} 
                    onChange={(e) => updateSystemConfig({ tvVisibility: { ...systemConfig.tvVisibility, chat: e.target.checked } })}
                    className="w-5 h-5 accent-amber-500 cursor-pointer"
                  />
                </div>

                {/* QR Code Switch */}
                <div className="bg-[#0c0c14] p-5 rounded-xl border border-white/10 flex items-center justify-between">
                  <div>
                    <h4 className="font-bold text-white text-sm">QR Code de Pareamento</h4>
                    <p className="text-xs text-gray-400">Painel de vínculo com celular</p>
                  </div>
                  <input 
                    type="checkbox" 
                    checked={!!(systemConfig).tvVisibility.qrCode} 
                    onChange={(e) => updateSystemConfig({ tvVisibility: { ...systemConfig.tvVisibility, qrCode: e.target.checked } })}
                    className="w-5 h-5 accent-amber-500 cursor-pointer"
                  />
                </div>

                {/* Ads Switch */}
                <div className="bg-[#0c0c14] p-5 rounded-xl border border-white/10 flex items-center justify-between">
                  <div>
                    <h4 className="font-bold text-white text-sm">Overlays de Anúncios</h4>
                    <p className="text-xs text-gray-400">Banners L-Bar e flutuantes</p>
                  </div>
                  <input 
                    type="checkbox" 
                    checked={!!(systemConfig).tvVisibility.ads} 
                    onChange={(e) => updateSystemConfig({ tvVisibility: { ...systemConfig.tvVisibility, ads: e.target.checked } })}
                    className="w-5 h-5 accent-amber-500 cursor-pointer"
                  />
                </div>

                {/* Polls Switch */}
                <div className="bg-[#0c0c14] p-5 rounded-xl border border-white/10 flex items-center justify-between">
                  <div>
                    <h4 className="font-bold text-white text-sm">Enquetes Interativas</h4>
                    <p className="text-xs text-gray-400">Popups de votação na tela</p>
                  </div>
                  <input 
                    type="checkbox" 
                    checked={!!(systemConfig).tvVisibility.polls} 
                    onChange={(e) => updateSystemConfig({ tvVisibility: { ...systemConfig.tvVisibility, polls: e.target.checked } })}
                    className="w-5 h-5 accent-amber-500 cursor-pointer"
                  />
                </div>

                {/* Watermark Switch */}
                <div className="bg-[#0c0c14] p-5 rounded-xl border border-white/10 flex items-center justify-between">
                  <div>
                    <h4 className="font-bold text-white text-sm">Marca d'Água / Logo</h4>
                    <p className="text-xs text-gray-400">Selo Beep no canto da tela</p>
                  </div>
                  <input 
                    type="checkbox" 
                    checked={!!(systemConfig).tvVisibility.watermark} 
                    onChange={(e) => updateSystemConfig({ tvVisibility: { ...systemConfig.tvVisibility, watermark: e.target.checked } })}
                    className="w-5 h-5 accent-amber-500 cursor-pointer"
                  />
                </div>
              </div>

              {/* Theme Selector */}
              <div className="bg-[#0c0c14] p-6 rounded-2xl border border-white/10 space-y-4">
                <h3 className="text-base font-bold text-white">Tema Visual Remoto da TV</h3>
                <div className="grid grid-cols-3 md:grid-cols-5 gap-3">
                  {[
                    { id: 'dark',      name: 'Classic Dark',   color: 'bg-zinc-800',    dot: '#555' },
                    { id: 'cyberpunk', name: 'Cyberpunk',      color: 'bg-amber-500',   dot: '#f59e0b' },
                    { id: 'gold',      name: 'Gold VIP',       color: 'bg-amber-600',   dot: '#d97706' },
                    { id: 'emerald',   name: 'Emerald',        color: 'bg-emerald-500', dot: '#10b981' },
                    { id: 'neon',      name: 'Neon Blue',      color: 'bg-cyan-500',    dot: '#06b6d4' },
                    { id: 'blood',     name: 'Blood Red',      color: 'bg-red-700',     dot: '#b91c1c' },
                    { id: 'arctic',    name: 'Arctic White',   color: 'bg-slate-300',   dot: '#cbd5e1' },
                    { id: 'sunset',    name: 'Sunset Orange',  color: 'bg-orange-600',  dot: '#ea580c' },
                    { id: 'galaxy',    name: 'Galaxy Purple',  color: 'bg-purple-700',  dot: '#7c3aed' },
                    { id: 'retro',     name: 'Retro Green',    color: 'bg-lime-500',    dot: '#84cc16' },
                  ].map(t => (
                    <button
                      key={t.id}
                      onClick={() => updateSystemConfig({ tvVisibility: { ...systemConfig.tvVisibility, theme: t.id } })}
                      className={`p-3 rounded-xl border text-xs font-bold flex flex-col items-center gap-2 transition-all ${
                        systemConfig.tvVisibility.theme === t.id 
                          ? 'border-amber-400 bg-amber-500/15 text-amber-300 shadow-[0_0_15px_rgba(245,158,11,0.2)]' 
                          : 'border-white/10 bg-white/5 text-gray-400 hover:border-white/30'
                      }`}
                    >
                      <div className={`w-6 h-6 rounded-full ${t.color} ring-2 ring-white/10`} />
                      <span>{t.name}</span>
                    </button>
                  ))}
                </div>
              </div>
            </motion.div>
          )}

          {/* TAB 2: LOGS & ERROS */}
          {activeTab === "logs" && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
              <div className="flex items-center justify-between bg-[#0c0c14] p-6 rounded-2xl border border-emerald-500/30">
                <div>
                  <h2 className="text-xl font-black text-emerald-400 flex items-center gap-2">
                    <Bug className="w-6 h-6" /> Central de Logs & Erros em Tempo Real
                  </h2>
                  <p className="text-xs text-gray-400 mt-1">
                    Relatórios de exceções e eventos transmitidos automaticamente pelas Smart TVs.
                  </p>
                </div>

                <div className="flex items-center gap-3">
                  <select 
                    value={logFilter} 
                    onChange={e => setLogFilter(e.target.value)}
                    className="bg-black text-xs text-gray-300 px-3 py-2 rounded-xl border border-white/10 font-mono"
                  >
                    <option value="all">Todos os Tipos ({tvLogs.length})</option>
                    <option value="error">Apenas Erros Critical</option>
                    <option value="unhandled">Unhandled Rejection</option>
                    <option value="socket">Socket Events</option>
                  </select>

                  <button onClick={clearLogs} className="btn-secondary text-red-400 border-red-500/30 hover:bg-red-500/10">
                    <Trash2 className="w-4 h-4" /> Limpar Logs
                  </button>
                </div>
              </div>

              {filteredLogs.length === 0 ? (
                <div className="bg-[#0c0c14] p-12 rounded-2xl border border-white/10 text-center">
                  <ShieldCheck className="w-12 h-12 text-emerald-400 mx-auto mb-3 opacity-60" />
                  <p className="text-gray-300 font-bold">Nenhum erro registrado até o momento!</p>
                  <p className="text-xs text-gray-500 mt-1">As Smart TVs estão operando normalmente sem falhas de runtime.</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {filteredLogs.map((log) => (
                    <div key={log.id} className="bg-[#0c0c14] p-4 rounded-xl border border-white/10 hover:border-emerald-500/30 transition-all font-mono text-xs">
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center gap-2">
                          <span className="bg-red-500/20 text-red-400 px-2 py-0.5 rounded font-bold uppercase">{log.type}</span>
                          <span className="text-gray-400">{log.source}</span>
                        </div>
                        <span className="text-gray-500 text-[10px]">{new Date(log.ts).toLocaleString()}</span>
                      </div>
                      <p className="text-emerald-400 font-bold whitespace-pre-wrap">{log.message}</p>

                      {log.stack && (
                        <div className="mt-2">
                          <button 
                            onClick={() => setSelectedStack(selectedStack === log.id ? null : log.id)}
                            className="text-[10px] text-gray-400 hover:text-white underline"
                          >
                            {selectedStack === log.id ? "Ocultar Stack Trace" : "Ver Stack Trace Completo"}
                          </button>
                          {selectedStack === log.id && (
                            <pre className="mt-2 bg-black p-3 rounded text-[10px] text-gray-300 overflow-x-auto border border-white/10">
                              {log.stack}
                            </pre>
                          )}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </motion.div>
          )}

          {/* TAB 3: COMANDOS REMOTOS */}
          {activeTab === "remote" && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
              <div className="bg-[#0c0c14] p-6 rounded-2xl border border-cyan-500/30">
                <h2 className="text-xl font-black text-cyan-400 flex items-center gap-2 mb-1">
                  <Radio className="w-6 h-6" /> Comandos Diretos em Tempo Real para Smart TVs
                </h2>
                <p className="text-xs text-gray-400">
                  Dispare avisos, force sintonização ou reinicie as interfaces das TVs remotamente.
                </p>
              </div>

              {/* Toast Sender */}
              <div className="bg-[#0c0c14] p-6 rounded-2xl border border-white/10 space-y-4">
                <h3 className="text-base font-bold text-white flex items-center gap-2">
                  <Send className="w-5 h-5 text-amber-400" /> Transmissor de Mensagem Popup (Toast)
                </h3>
                <p className="text-xs text-gray-400">Exibe uma notificação âmbar animada no centro da tela da TV.</p>

                <div className="flex gap-3">
                  <input 
                    type="text"
                    value={toastInput}
                    onChange={e => setToastInput(e.target.value)}
                    placeholder="Ex: Manutenção programada em 5 minutos..."
                    className="flex-1 bg-black text-white text-sm px-4 py-3 rounded-xl border border-white/20 focus:border-amber-400 outline-none"
                  />
                  <button onClick={handleSendToast} className="btn-primary flex items-center gap-2 px-6">
                    <Send className="w-4 h-4" /> Disparar Toast
                  </button>
                </div>

                {toastSentSuccess && (
                  <p className="text-xs text-emerald-400 font-bold animate-pulse">✓ Mensagem enviada para todas as TVs em tempo real!</p>
                )}

                {/* Quick Presets */}
                <div className="flex gap-2 pt-2">
                  {[
                    "Manutenção rápida em instantes!",
                    "🎉 Novo cupom liberado! Aponte o QR Code!",
                    "🔥 Sintonize no canal Ao Vivo agora!"
                  ].map((p, idx) => (
                    <button key={idx} onClick={() => setToastInput(p)} className="text-[11px] bg-white/5 hover:bg-white/10 text-gray-300 px-3 py-1.5 rounded-lg border border-white/10">
                      {p}
                    </button>
                  ))}
                </div>
              </div>

              {/* Force Channel & Reload */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Force Channel */}
                <div className="bg-[#0c0c14] p-6 rounded-2xl border border-white/10 space-y-4">
                  <h3 className="text-base font-bold text-white flex items-center gap-2">
                    <Tv className="w-5 h-5 text-blue-400" /> Forçar Troca de Canal na TV
                  </h3>
                  <select 
                    value={selectedChannelForForce} 
                    onChange={e => setSelectedChannelForForce(e.target.value)}
                    className="w-full bg-black text-white text-sm p-3 rounded-xl border border-white/20"
                  >
                    <option value="">Selecione o canal para forçar...</option>
                    {channels.map(c => (
                      <option key={c.id} value={c.id}>{c.name} ({c.group})</option>
                    ))}
                  </select>
                  <button onClick={handleForceChannel} className="w-full btn-secondary text-blue-400 border-blue-500/40 hover:bg-blue-500/10">
                    Sintonizar Canal Selecionado
                  </button>
                </div>

                {/* Quick Action Buttons */}
                <div className="bg-[#0c0c14] p-6 rounded-2xl border border-white/10 space-y-4">
                  <h3 className="text-base font-bold text-white flex items-center gap-2">
                    <RefreshCw className="w-5 h-5 text-emerald-400" /> Ações do Sistema
                  </h3>
                  <div className="grid grid-cols-2 gap-3">
                    <button onClick={() => sendRemoteCommand('reload_tv')} className="p-3 bg-red-500/10 border border-red-500/30 text-red-400 rounded-xl font-bold text-xs hover:bg-red-500/20">
                      🔄 Reiniciar TV
                    </button>
                    <button onClick={() => sendRemoteCommand('reaction_storm')} className="p-3 bg-purple-500/10 border border-purple-500/30 text-purple-400 rounded-xl font-bold text-xs hover:bg-purple-500/20">
                      🎉 Chuva de Reações
                    </button>
                  </div>
                </div>
              </div>
            </motion.div>
          )}

          {/* TAB 4: FUNÇÕES SECRETAS & GOD MODE */}
          {activeTab === "god_mode" && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
              <div className="bg-gradient-to-r from-purple-900/30 via-purple-600/10 to-transparent p-6 rounded-2xl border border-purple-500/40">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-xl font-black text-purple-300 flex items-center gap-2">
                      <Sparkles className="w-6 h-6" /> Funções Secretas & God Mode (Painel Mestre)
                    </h2>
                    <p className="text-xs text-gray-300 mt-1">
                      Recursos de depuração avançada e injeção direta de pontos Beepix.
                    </p>
                  </div>
                  {godModeUnlocked ? (
                    <span className="bg-purple-500/20 text-purple-300 border border-purple-500/40 px-3 py-1 rounded-full text-xs font-bold flex items-center gap-1">
                      <Unlock className="w-3.5 h-3.5" /> DESBLOQUEADO
                    </span>
                  ) : (
                    <span className="bg-red-500/20 text-red-400 border border-red-500/40 px-3 py-1 rounded-full text-xs font-bold flex items-center gap-1">
                      <Lock className="w-3.5 h-3.5" /> BLOQUEADO
                    </span>
                  )}
                </div>
              </div>

              {!godModeUnlocked ? (
                <div className="bg-[#0c0c14] p-8 rounded-2xl border border-purple-500/30 text-center max-w-md mx-auto space-y-4">
                  <div className="w-12 h-12 bg-purple-500/20 text-purple-400 rounded-2xl flex items-center justify-center mx-auto border border-purple-500/40">
                    <Lock className="w-6 h-6" />
                  </div>
                  <h3 className="text-lg font-bold text-white">Digite o PIN Secreto para Acessar</h3>
                  <p className="text-xs text-gray-400">Insira a senha de segurança de 4 dígitos (padrão: 7777)</p>

                  <form onSubmit={handleUnlockGodMode} className="space-y-3">
                    {godPinError && <p className="text-xs text-red-400 font-bold">{godPinError}</p>}
                    <input 
                      type="password"
                      value={godPinInput}
                      onChange={e => setGodPinInput(e.target.value)}
                      placeholder="PIN (ex: 7777)"
                      className="w-full text-center bg-black text-purple-300 text-lg font-mono tracking-widest p-3 rounded-xl border border-purple-500/40 outline-none"
                    />
                    <button type="submit" className="w-full py-3 bg-purple-600 hover:bg-purple-500 text-white font-bold rounded-xl text-sm shadow-lg">
                      Desbloquear God Mode
                    </button>
                  </form>
                </div>
              ) : (
                <div className="space-y-6">
                  {/* Beepix Injector */}
                  <div className="bg-[#0c0c14] p-6 rounded-2xl border border-purple-500/30 space-y-4">
                    <h3 className="text-base font-bold text-white flex items-center gap-2">
                      <Zap className="w-5 h-5 text-yellow-400" /> Injetor de Beepix Infinito
                    </h3>
                    <p className="text-xs text-gray-400">Adicione saldo diretamente em qualquer PIN de usuário pareado com a TV.</p>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      <div>
                        <label className="text-xs text-gray-400 block mb-1">PIN Alvo</label>
                        <input 
                          type="text" 
                          value={beepixTargetPin} 
                          onChange={e => setBeepixTargetPin(e.target.value)} 
                          placeholder="646464" 
                          className="w-full bg-black text-white text-sm p-3 rounded-xl border border-white/20 font-mono"
                        />
                      </div>
                      <div>
                        <label className="text-xs text-gray-400 block mb-1">Quantidade de Beepix</label>
                        <select 
                          value={beepixAmountInput} 
                          onChange={e => setBeepixAmountInput(e.target.value)} 
                          className="w-full bg-black text-white text-sm p-3 rounded-xl border border-white/20 font-mono"
                        >
                          <option value="1000">+ 1.000 Beepix</option>
                          <option value="5000">+ 5.000 Beepix</option>
                          <option value="50000">+ 50.000 Beepix (VIP)</option>
                        </select>
                      </div>
                      <div className="flex items-end">
                        <button onClick={handleInjectBeepix} className="w-full py-3 bg-gradient-to-r from-yellow-500 to-amber-500 text-black font-black text-xs rounded-xl shadow-lg hover:brightness-110">
                          Injetar Beepix Agora
                        </button>
                      </div>
                    </div>

                    {beepixInjectSuccess && (
                      <p className="text-xs text-emerald-400 font-bold animate-pulse">✓ Saldo Beepix injetado com sucesso no PIN {beepixTargetPin}!</p>
                    )}
                  </div>

                  {/* Secret Toggles */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {/* Matrix Rain Mode */}
                    <div className="bg-[#0c0c14] p-5 rounded-xl border border-purple-500/30 flex items-center justify-between">
                      <div>
                        <h4 className="font-bold text-white text-sm flex items-center gap-2">
                          👾 Modo Matrix Hacker (Overlay)
                        </h4>
                        <p className="text-xs text-gray-400">Exibe chuva de código hacker na tela da TV</p>
                      </div>
                      <input 
                        type="checkbox"
                        checked={!!(systemConfig).secretFeatures.matrixMode}
                        onChange={e => updateSystemConfig({ secretFeatures: { ...systemConfig.secretFeatures, matrixMode: e.target.checked } })}
                        className="w-5 h-5 accent-purple-500 cursor-pointer"
                      />
                    </div>

                    {/* Turbo Latency */}
                    <div className="bg-[#0c0c14] p-5 rounded-xl border border-purple-500/30 flex items-center justify-between">
                      <div>
                        <h4 className="font-bold text-white text-sm flex items-center gap-2">
                          🚀 Turbo Low Latency HLS
                        </h4>
                        <p className="text-xs text-gray-400">Força latência mínima extrema no player</p>
                      </div>
                      <input 
                        type="checkbox"
                        checked={!!(systemConfig).secretFeatures.turboLatency}
                        onChange={e => updateSystemConfig({ secretFeatures: { ...systemConfig.secretFeatures, turboLatency: e.target.checked } })}
                        className="w-5 h-5 accent-purple-500 cursor-pointer"
                      />
                    </div>
                  </div>
                </div>
              )}
            </motion.div>
          )}

          {/* TAB 5: CANAIS IPTV */}
          {activeTab === "channels" && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
              {/* Header com Estatísticas */}
              <div className="bg-[#0c0c14] p-6 rounded-2xl border border-blue-500/30 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
                <div>
                  <h2 className="text-xl font-black text-blue-400 flex items-center gap-2">
                    <Tv className="w-6 h-6" /> Gerenciador de Grade de Canais IPTV
                  </h2>
                  <p className="text-xs text-gray-400 mt-1">
                    Controle em tempo real quais canais são transmitidos no AppWeb e Smart TVs.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="bg-blue-500/10 border border-blue-500/30 px-3 py-1.5 rounded-xl text-blue-400 text-xs font-mono">
                    Total: <span className="font-bold">{channels.length}</span>
                  </div>
                  <div className="bg-emerald-500/10 border border-emerald-500/30 px-3 py-1.5 rounded-xl text-emerald-400 text-xs font-mono">
                    Ativos: <span className="font-bold">{activeChannelsCount}</span>
                  </div>
                  <div className="bg-rose-500/10 border border-rose-500/30 px-3 py-1.5 rounded-xl text-rose-400 text-xs font-mono">
                    Inativos: <span className="font-bold">{inactiveChannelsCount}</span>
                  </div>
                  <button 
                    onClick={loadChannels} 
                    className="p-2 bg-white/5 hover:bg-white/10 border border-white/10 rounded-xl text-gray-300 hover:text-white transition-all ml-1"
                    title="Recarregar canais"
                  >
                    <RefreshCw className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Status do Teste de Canais */}
              {testStatusMsg && (
                <div className="bg-blue-900/30 border border-blue-500/40 px-4 py-3 rounded-2xl flex items-center gap-3 text-blue-200 text-xs animate-pulse">
                  <Activity className="w-4 h-4 text-blue-400 flex-shrink-0 animate-spin" />
                  <span>{testStatusMsg}</span>
                </div>
              )}

              {/* Canais do projeto, em acordeao (aberto por padrao) */}
              <details open className="group space-y-4">
                <summary className="cursor-pointer select-none list-none flex items-center justify-between gap-3 bg-[#0c0c14] px-5 py-4 rounded-2xl border border-white/10 hover:bg-white/5">
                  <span className="font-bold text-white">Canais do projeto <span className="text-xs text-gray-400 font-normal">({channels.length} canais)</span></span>
                  <span className="text-gray-400 text-xs transition-transform group-open:rotate-180">▼</span>
                </summary>

              {/* Teste de todos os canais do projeto (nao desliga nada sozinho) */}
              <div className="bg-[#0c0c14] p-4 rounded-2xl border border-blue-500/30 flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div className="text-xs text-gray-300">
                  {projectTest === null && "Teste os canais do projeto para ver quais respondem. Nada é desligado sozinho."}
                  {projectTest?.running && "Testando os canais do projeto... pode levar um pouco."}
                  {projectTest && !projectTest.running && (
                    <span>Resultado: <strong className="text-emerald-400">{projectTest.online} online</strong>, <strong className="text-rose-400">{projectTest.offline} offline</strong>.</span>
                  )}
                </div>
                <div className="flex flex-wrap gap-2">
                  <button disabled={!!projectTest?.running} onClick={handleTestProjectAll}
                    className="px-3 py-2 bg-blue-600/20 hover:bg-blue-600/30 border border-blue-500/40 rounded-xl text-blue-300 text-xs font-bold disabled:opacity-40">
                    Testar todos os canais do projeto
                  </button>
                  <button disabled={!projectTest || projectTest.running || projectTest.offline === 0} onClick={handleOffProjectFailed}
                    className="px-3 py-2 bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 rounded-xl text-amber-300 text-xs font-bold disabled:opacity-40">
                    Desligar os offline ({projectTest?.offline ?? 0})
                  </button>
                </div>
              </div>

              {/* Barra de Ações Rápidas e Busca */}
              <div className="bg-[#0c0c14] p-4 rounded-2xl border border-white/10 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
                {/* Campo de Busca */}
                <div className="relative flex-1 min-w-[240px]">
                  <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={channelSearch}
                    onChange={(e) => setChannelSearch(e.target.value)}
                    placeholder="Pesquisar canal por nome..."
                    className="w-full bg-white/5 border border-white/10 rounded-xl pl-10 pr-4 py-2 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-blue-500 transition-all"
                  />
                  {channelSearch && (
                    <button onClick={() => setChannelSearch("")} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-white">
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                {/* Botões de Seleção em Massa */}
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    disabled={isBulkUpdating || filteredChannels.length === 0}
                    onClick={() => handleSelectAllFiltered(true)}
                    className="flex items-center gap-1.5 px-3 py-2 bg-blue-600/20 hover:bg-blue-600/30 border border-blue-500/40 rounded-xl text-blue-300 text-xs font-bold transition-all disabled:opacity-50"
                  >
                    <CheckSquare className="w-3.5 h-3.5" />
                    Ativar Todos ({filteredChannels.length})
                  </button>

                  <button
                    disabled={isBulkUpdating || filteredChannels.length === 0}
                    onClick={() => handleSelectAllFiltered(false)}
                    className="flex items-center gap-1.5 px-3 py-2 bg-rose-600/20 hover:bg-rose-600/30 border border-rose-500/40 rounded-xl text-rose-300 text-xs font-bold transition-all disabled:opacity-50"
                  >
                    <Square className="w-3.5 h-3.5" />
                    Desativar Todos
                  </button>

                  <button
                    disabled={isBulkUpdating}
                    onClick={handleSelectOnlyWorking}
                    className="flex items-center gap-1.5 px-3 py-2 bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 rounded-xl text-amber-300 text-xs font-bold transition-all disabled:opacity-50"
                    title="Ativa apenas canais com URL de streaming real testada e funcional"
                  >
                    <Zap className="w-3.5 h-3.5" />
                    Apenas Funcionando
                  </button>
                </div>
              </div>

              {/* Filtro por Categorias (Chips) */}
              <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-none">
                <Filter className="w-4 h-4 text-gray-400 flex-shrink-0 ml-1" />
                {channelCategories.map((cat) => {
                  const isSelected = channelCategory === cat;
                  const countInCat = cat === "Todos" 
                    ? channels.length 
                    : channels.filter(c => c.group === cat).length;

                  return (
                    <button
                      key={cat}
                      onClick={() => setChannelCategory(cat)}
                      className={`flex-shrink-0 flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-medium transition-all ${
                        isSelected 
                          ? "bg-blue-600 text-white font-bold shadow-lg shadow-blue-600/30" 
                          : "bg-[#0c0c14] text-gray-400 hover:text-white border border-white/10 hover:border-white/20"
                      }`}
                    >
                      <span>{cat}</span>
                      <span className={`text-[10px] px-1.5 py-0.5 rounded-full ${isSelected ? "bg-white/20 text-white" : "bg-white/5 text-gray-400"}`}>
                        {countInCat}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Informações da listagem */}
              <div className="flex items-center justify-between text-xs text-gray-400 px-1">
                <span>Exibindo <strong>{filteredChannels.length}</strong> de {channels.length} canais {channelCategory !== "Todos" ? `em "${channelCategory}"` : ""}</span>
                {channelSearch && <span>Filtro de busca: "<em>{channelSearch}</em>"</span>}
              </div>

              {/* Selecao em lote */}
              <div className="sticky top-0 z-20 bg-[#0c0c14] p-3 rounded-2xl border border-white/10 flex flex-wrap items-center justify-between gap-3">
                <label className="flex items-center gap-2 text-xs text-gray-300 cursor-pointer">
                  <input type="checkbox" checked={allVisiblePicked} onChange={togglePickVisible} disabled={filteredChannels.length === 0} className="w-4 h-4 accent-blue-600 cursor-pointer" />
                  Selecionar os {filteredChannels.length} exibidos
                  <span className="text-gray-500">· {pickedIds.size} selecionados</span>
                </label>
                <div className="flex flex-wrap items-center gap-2">
                  {pickedIds.size > 0 && (
                    <button onClick={() => setPickedIds(new Set())} className="px-3 py-2 rounded-xl text-xs text-gray-400 hover:text-white">
                      Limpar seleção
                    </button>
                  )}
                  <button disabled={isBulkUpdating || pickedIds.size === 0} onClick={() => handleSetPicked(true)} className="px-3 py-2 bg-blue-600/20 hover:bg-blue-600/30 border border-blue-500/40 rounded-xl text-blue-300 text-xs font-bold disabled:opacity-40">
                    Ativar selecionados
                  </button>
                  <button disabled={isBulkUpdating || pickedIds.size === 0} onClick={() => handleSetPicked(false)} className="px-3 py-2 bg-rose-600 hover:bg-rose-500 rounded-xl text-white text-xs font-bold disabled:opacity-40">
                    Desativar selecionados ({pickedIds.size})
                  </button>
                </div>
              </div>

              {/* Grid de Canais */}
              {filteredChannels.length === 0 ? (
                <div className="bg-[#0c0c14] p-12 rounded-2xl border border-white/10 text-center">
                  <Tv className="w-12 h-12 text-gray-600 mx-auto mb-3" />
                  <p className="text-gray-400 font-bold">Nenhum canal encontrado</p>
                  <p className="text-xs text-gray-500 mt-1">Tente mudar o filtro de categoria ou o termo de busca.</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                  {filteredChannels.map((channel) => {
                    const isEnabled = channel.enabled !== false;

                    return (
                      <div 
                        key={channel.id} 
                        className={`p-3.5 rounded-xl border transition-all flex items-center justify-between gap-3 ${
                          isEnabled 
                            ? "bg-[#0c0c14] border-white/10 hover:border-blue-500/40" 
                            : "bg-[#0c0c14]/50 border-white/5 opacity-60 hover:opacity-100"
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0 flex-1">
                          <input type="checkbox" checked={pickedIds.has(channel.id)} onChange={() => togglePick(channel.id)} aria-label={`Selecionar ${channel.name}`} className="w-4 h-4 accent-blue-600 cursor-pointer flex-shrink-0" />
                          <img 
                            src={channel.logo || "https://placehold.co/40"} 
                            alt={channel.name} 
                            loading="lazy"
                            decoding="async"
                            onError={(e) => { e.currentTarget.src = "https://placehold.co/40"; }}
                            className="w-10 h-10 rounded-lg object-contain bg-black/60 p-1 border border-white/5 flex-shrink-0" 
                          />
                          <div className="min-w-0 flex-1">
                            <h4 className="font-bold text-white text-xs truncate" title={channel.name}>
                              {channel.name}
                            </h4>
                            <div className="flex items-center gap-2 mt-0.5">
                              <span className="text-[10px] bg-blue-500/10 text-blue-400 px-2 py-0.5 rounded-md font-medium">
                                {channel.group || "Geral"}
                              </span>
                              <span className={`text-[10px] font-bold ${isEnabled ? "text-emerald-400" : "text-gray-500"}`}>
                                {isEnabled ? "● Ativo" : "○ Desativado"}
                              </span>
                            </div>
                          </div>
                        </div>

                        <label className="relative inline-flex items-center cursor-pointer flex-shrink-0">
                          <input 
                            type="checkbox" 
                            checked={isEnabled} 
                            onChange={() => handleToggleChannel(channel.id, isEnabled)}
                            className="sr-only peer"
                          />
                          <div className="w-9 h-5 bg-white/10 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-blue-600"></div>
                        </label>
                      </div>
                    );
                  })}
                </div>
              )}
              </details>

              <M3uChannelsBlock serverUrl={SERVER_URL} />
            </motion.div>
          )}

          {/* TAB: BANNERS GESTÃO */}
          {activeTab === "m3u" && <M3uPanel serverUrl={SERVER_URL} />}

          {activeTab === "banners" && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
              {/* Header Banner */}
              <div className="bg-gradient-to-r from-emerald-500/15 via-teal-500/5 to-transparent p-6 rounded-2xl border border-emerald-500/30 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
                <div>
                  <h2 className="text-xl font-black text-emerald-400 flex items-center gap-2 mb-1">
                    <ImageIcon className="w-6 h-6" /> Gestão de Banners Promocionais (Web & TV)
                  </h2>
                  <p className="text-sm text-gray-400">
                    Cadastre, configure slots de exibição e controle em tempo real os banners da Smart TV e Web.
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <div className="bg-emerald-500/10 border border-emerald-500/30 px-3 py-1.5 rounded-xl text-emerald-400 text-xs font-mono">
                    <span className="font-bold">{banners.filter(b => b.active).length}</span> de {banners.length} ativos
                  </div>
                  <button 
                    onClick={loadBanners} 
                    className="p-2 bg-white/5 hover:bg-white/10 border border-white/10 rounded-xl text-gray-300 hover:text-white transition-all"
                    title="Atualizar lista"
                  >
                    <RefreshCw className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Form de Cadastro / Edição */}
              <div className={`bg-[#0c0c14] p-6 rounded-2xl border ${editingBannerId ? 'border-yellow-500/40' : 'border-white/10'} shadow-xl transition-all`}>
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-base font-bold text-white flex items-center gap-2">
                    {editingBannerId ? (
                      <>
                        <Pencil className="w-5 h-5 text-yellow-400" />
                        <span className="text-yellow-400">Editar Banner Promocional</span>
                      </>
                    ) : (
                      <>
                        <Plus className="w-5 h-5 text-emerald-400" />
                        <span>Inserir Novo Banner Promocional</span>
                      </>
                    )}
                  </h3>
                  {editingBannerId && (
                    <button 
                      type="button" 
                      onClick={handleCancelEdit}
                      className="text-xs text-gray-400 hover:text-white px-3 py-1 bg-white/10 hover:bg-white/15 rounded-lg flex items-center gap-1 transition-all cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" /> Cancelar Edição
                    </button>
                  )}
                </div>

                {bannerMsg && (
                  <div className={`p-3 mb-4 rounded-xl text-sm font-medium border ${bannerMsg.includes('sucesso') ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-300' : bannerMsg.includes('Editando') ? 'bg-yellow-500/10 border-yellow-500/40 text-yellow-300' : 'bg-red-500/10 border-red-500/40 text-red-300'}`}>
                    {bannerMsg}
                  </div>
                )}

                <form onSubmit={handleSaveBanner} className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-gray-400 uppercase tracking-wider mb-1.5">
                        Nome / Título do Banner *
                      </label>
                      <input 
                        type="text"
                        required
                        placeholder="Ex: Promoção Beepix Assinantes"
                        value={bannerForm.name}
                        onChange={e => setBannerForm({ ...bannerForm, name: e.target.value })}
                        className="w-full bg-black/40 border border-white/15 focus:border-emerald-500 rounded-xl px-4 py-2.5 text-white text-sm outline-none transition-all"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-gray-400 uppercase tracking-wider mb-1.5">
                        Posição / Slot na TV *
                      </label>
                      <select 
                        value={bannerForm.slot}
                        onChange={e => setBannerForm({ ...bannerForm, slot: e.target.value as Banner["slot"] })}
                        className="w-full bg-[#14141e] border border-white/15 focus:border-emerald-500 rounded-xl px-4 py-2.5 text-white text-sm outline-none transition-all cursor-pointer"
                      >
                        <option value="below_hero">Abaixo do Hero (Principal TV)</option>
                        <option value="between_categories">Entre Seções / Categorias</option>
                        <option value="hero_overlay">Overlay no Hero</option>
                        <option value="sidebar">Painel Lateral / Sidebar</option>
                        <option value="fullscreen">Tela Cheia / Pop-up</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-gray-400 uppercase tracking-wider mb-1.5">
                        URL da Imagem * (HD / Web / TV)
                      </label>
                      <input 
                        type="url"
                        required
                        placeholder="https://exemplo.com/banner.jpg"
                        value={bannerForm.imageUrl}
                        onChange={e => setBannerForm({ ...bannerForm, imageUrl: e.target.value })}
                        className="w-full bg-black/40 border border-white/15 focus:border-emerald-500 rounded-xl px-4 py-2.5 text-white text-sm outline-none transition-all"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-gray-400 uppercase tracking-wider mb-1.5">
                        URL de Ação / Link de Destino (Opcional)
                      </label>
                      <input 
                        type="url"
                        placeholder="https://beepapp.com.br/promocao"
                        value={bannerForm.linkUrl}
                        onChange={e => setBannerForm({ ...bannerForm, linkUrl: e.target.value })}
                        className="w-full bg-black/40 border border-white/15 focus:border-emerald-500 rounded-xl px-4 py-2.5 text-white text-sm outline-none transition-all"
                      />
                    </div>
                  </div>

                  {/* Datas e Status */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
                    <div>
                      <label className="block text-xs font-semibold text-gray-400 uppercase tracking-wider mb-1.5">
                        Data de Início
                      </label>
                      <input 
                        type="date"
                        value={bannerForm.startDate}
                        onChange={e => setBannerForm({ ...bannerForm, startDate: e.target.value })}
                        className="w-full bg-black/40 border border-white/15 focus:border-emerald-500 rounded-xl px-4 py-2 text-white text-sm outline-none transition-all cursor-pointer"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-gray-400 uppercase tracking-wider mb-1.5">
                        Data de Término (Opcional)
                      </label>
                      <input 
                        type="date"
                        value={bannerForm.endDate}
                        onChange={e => setBannerForm({ ...bannerForm, endDate: e.target.value })}
                        className="w-full bg-black/40 border border-white/15 focus:border-emerald-500 rounded-xl px-4 py-2 text-white text-sm outline-none transition-all cursor-pointer"
                      />
                    </div>

                    <div className="flex items-center gap-3 p-3 bg-black/30 rounded-xl border border-white/5">
                      <input 
                        type="checkbox"
                        id="bannerActive"
                        checked={bannerForm.active}
                        onChange={e => setBannerForm({ ...bannerForm, active: e.target.checked })}
                        className="w-5 h-5 accent-emerald-500 cursor-pointer"
                      />
                      <label htmlFor="bannerActive" className="text-sm font-semibold text-white cursor-pointer select-none">
                        Ativar Imediatamente na TV
                      </label>
                    </div>
                  </div>

                  {/* Live Preview se tiver URL */}
                  {bannerForm.imageUrl && (
                    <div className="p-3 bg-black/40 rounded-xl border border-white/10">
                      <span className="text-xs text-gray-400 block mb-2 font-mono">Pré-visualização do Banner:</span>
                      <div className="relative rounded-lg overflow-hidden max-h-48 bg-black flex items-center justify-center">
                        <img 
                          src={bannerForm.imageUrl} 
                          alt="Preview" 
                          className="max-h-48 w-auto object-contain rounded-lg"
                          onError={(e) => { (e.target as HTMLImageElement).src = "https://placehold.co/800x200?text=Erro+ao+carregar+imagem"; }}
                        />
                      </div>
                    </div>
                  )}

                  <div className="pt-2 flex items-center gap-3">
                    <button 
                      type="submit"
                      disabled={bannerSaving}
                      className={`px-6 py-3 ${editingBannerId ? 'bg-gradient-to-r from-yellow-600 to-amber-600 hover:from-yellow-500 hover:to-amber-500' : 'bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500'} text-white font-bold rounded-xl flex items-center gap-2 shadow-lg shadow-black/30 transition-all disabled:opacity-50 cursor-pointer`}
                    >
                      {bannerSaving ? (
                        <Loader2 className="w-5 h-5 animate-spin" />
                      ) : editingBannerId ? (
                        <Pencil className="w-5 h-5" />
                      ) : (
                        <Plus className="w-5 h-5" />
                      )}
                      {editingBannerId ? "Salvar Alterações no Banner" : "Publicar Banner na TV"}
                    </button>

                    {editingBannerId && (
                      <button 
                        type="button" 
                        onClick={handleCancelEdit}
                        className="px-5 py-3 bg-white/10 hover:bg-white/15 text-gray-300 hover:text-white font-semibold rounded-xl transition-all cursor-pointer"
                      >
                        Cancelar
                      </button>
                    )}
                  </div>
                </form>
              </div>

              {/* Lista de Banners Cadastrados */}
              <div>
                <h3 className="text-base font-bold text-white mb-4 flex items-center gap-2">
                  <Layers className="w-5 h-5 text-emerald-400" /> Banners Cadastrados ({banners.length})
                </h3>

                {banners.length === 0 ? (
                  <div className="bg-[#0c0c14] p-12 rounded-2xl border border-white/10 text-center">
                    <ImageIcon className="w-12 h-12 text-gray-600 mx-auto mb-3" />
                    <p className="text-gray-400 font-medium">Nenhum banner cadastrado no momento.</p>
                    <p className="text-xs text-gray-600 mt-1">Preencha o formulário acima para inserir seu primeiro banner promocional.</p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {banners.map((b) => (
                      <div 
                        key={b.id} 
                        className={`bg-[#0c0c14] rounded-2xl border ${editingBannerId === b.id ? 'border-yellow-500 ring-2 ring-yellow-500/40' : b.active ? 'border-emerald-500/30' : 'border-white/10'} p-4 flex flex-col justify-between overflow-hidden shadow-lg transition-all hover:border-emerald-500/60`}
                      >
                        <div>
                          {/* Banner Image Preview */}
                          <div className="relative aspect-video rounded-xl overflow-hidden bg-black/60 mb-3 border border-white/5">
                            <img 
                              src={b.imageUrl} 
                              alt={b.name}
                              className="w-full h-full object-cover"
                              onError={(e) => { (e.target as HTMLImageElement).src = "https://placehold.co/400x225?text=Imagem+Indisponível"; }}
                            />
                            <div className="absolute top-2 left-2">
                              <span className="bg-black/80 backdrop-blur-md text-[10px] font-mono font-bold px-2 py-0.5 rounded-full border border-white/20 text-emerald-400">
                                {b.slot === 'below_hero' ? 'Abaixo do Hero' :
                                 b.slot === 'between_categories' ? 'Entre Seções' :
                                 b.slot === 'hero_overlay' ? 'Hero Overlay' :
                                 b.slot === 'sidebar' ? 'Sidebar' : 'Fullscreen'}
                              </span>
                            </div>
                            <div className="absolute top-2 right-2">
                              {b.active ? (
                                <span className="bg-emerald-500/90 text-black text-[10px] font-bold px-2 py-0.5 rounded-full">
                                  ATIVO
                                </span>
                              ) : (
                                <span className="bg-gray-700/90 text-gray-300 text-[10px] font-bold px-2 py-0.5 rounded-full">
                                  PAUSADO
                                </span>
                              )}
                            </div>
                          </div>

                          {/* Info */}
                          <h4 className="font-bold text-white text-sm mb-1 line-clamp-1">{b.name}</h4>
                          
                          {b.linkUrl && (
                            <a 
                              href={b.linkUrl} 
                              target="_blank" 
                              rel="noreferrer" 
                              className="text-xs text-emerald-400 hover:underline flex items-center gap-1 mb-2 line-clamp-1"
                            >
                              <ExternalLink className="w-3 h-3 flex-shrink-0" /> {b.linkUrl}
                            </a>
                          )}

                          <div className="text-[11px] text-gray-400 font-mono space-y-0.5 mt-2">
                            {b.startDate && <div>Início: {b.startDate}</div>}
                            {b.endDate && <div>Fim: {b.endDate}</div>}
                          </div>
                        </div>

                        {/* Actions */}
                        <div className="pt-4 mt-3 border-t border-white/10 flex items-center justify-between gap-2">
                          <button 
                            onClick={() => handleToggleBanner(b.id)}
                            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${b.active ? 'bg-emerald-500/20 text-emerald-400 hover:bg-emerald-500/30' : 'bg-white/10 text-gray-400 hover:bg-white/20'}`}
                          >
                            {b.active ? 'Desativar' : 'Ativar na TV'}
                          </button>

                          <div className="flex items-center gap-1">
                            <button 
                              onClick={() => handleEditBanner(b)}
                              className="p-1.5 text-yellow-400 hover:bg-yellow-500/15 rounded-lg transition-all cursor-pointer"
                              title="Editar banner"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>

                            <button 
                              onClick={() => handleDeleteBanner(b.id)}
                              className="p-1.5 text-gray-500 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-all cursor-pointer"
                              title="Excluir banner"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </motion.div>
          )}

          {/* TAB 6: FORMATOS ANÚNCIO (LAYOUTS) */}
          {activeTab === "layouts" && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
              <div className="bg-[#0c0c14] p-6 rounded-2xl border border-orange-500/30">
                <h2 className="text-xl font-black text-orange-400 flex items-center gap-2">
                  <Layers className="w-6 h-6" /> Formatos de Anúncio Dinâmicos (L-Bar & Overlays)
                </h2>
              </div>
              <AdsPanel serverUrl={SERVER_URL} />
            </motion.div>
          )}

          {/* TAB: LISTA DE ESPERA DO LANÇAMENTO */}
          {activeTab === "waitlist" && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
              <div className="bg-[#0c0c14] p-6 rounded-2xl border border-emerald-500/30">
                <h2 className="text-xl font-black text-emerald-400 flex items-center gap-2">
                  <ListPlus className="w-6 h-6" /> Lista de Espera do Lançamento
                </h2>
              </div>
              <WaitlistPanel serverUrl={SERVER_URL} />
            </motion.div>
          )}

          {/* TAB 7: USUÁRIOS & PINS */}
          {activeTab === "users" && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
              <div className="bg-[#0c0c14] p-6 rounded-2xl border border-pink-500/30">
                <h2 className="text-xl font-black text-pink-400 flex items-center gap-2">
                  <Users className="w-6 h-6" /> Usuários Pareados & Saldos Beepix
                </h2>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {users.map(u => (
                  <div key={u.pin} className="bg-[#0c0c14] p-4 rounded-xl border border-white/10 font-mono">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-bold text-white">PIN: {u.pin}</span>
                      <span className="text-xs text-yellow-400 font-bold">{u.beepix} Beepix</span>
                    </div>
                  </div>
                ))}
              </div>
            </motion.div>
          )}
        </main>
      </div>
    </div>
  );
}
