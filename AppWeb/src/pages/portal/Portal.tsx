// Portal web do usuario (rota /painel): resultados, audiencia, TV/radio ao vivo, recompensas e convite.
import { useCallback, useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { loginUrlFor } from "../../lib/returnUrl";
import { io } from "socket.io-client";
import Hls from "hls.js";
import { Home, Tv, Gift, Users, LogOut, Radio, Square, Trophy, Search, Smartphone, X, User } from "lucide-react";
import { getBackendUrl } from "../../services/backendUrl";
import { getToken, saveToken, clearSession, hasSession, getRefCode, clearRefCode } from "../../lib/auth";
import Sides from "./Sides";
import Social from "./Social";

type Watch = { seconds: number; todayBips: number; dailyCap: number };
type Me = {
  user: { email: string; name: string };
  balance: number;
  watch: Watch;
  ledger: { amount: number; label: string; at: string }[];
  bets: { list: { title: string; status: string }[]; total: number; hitRate: number | null; won: number };
  redemptions: { title: string; code: string; status: string }[];
  referral: { code: string; invited: number; bonus: number; welcome: number };
  tvPin: string | null;
};
type Top = { name: string; logo: string; viewers: number; share: number };
type Audience = { active: number; watching: number; tv: Top[]; radio: Top[] };
type Channel = { id?: string | number; name: string; logo?: string; url: string; category?: string };
type Station = { id: string; name: string; freq: string; url: string };
type Item = { id: string; title: string; desc?: string; cost: number };
type Playing = { kind: "tv" | "radio"; name: string; logo: string; url: string } | null;

const ANDROID_URL = import.meta.env.VITE_ANDROID_APP_URL as string | undefined;
const TV_URL = import.meta.env.VITE_TV_APP_URL as string | undefined;

const card = "rounded-3xl bg-white p-4 md:p-5 shadow-sm";
const gold = "bg-[#F7C600] text-black font-semibold rounded-full px-5 py-2 text-sm disabled:opacity-40";
const ghost = "rounded-full border border-slate-200 px-4 py-2 text-sm text-slate-600 hover:border-[#F7C600]";
const input = "w-full rounded-full bg-slate-100 px-4 py-2.5 text-sm text-slate-900 outline-none focus:ring-2 focus:ring-[#F7C600]";
const title = "mb-3 text-lg font-semibold text-slate-900";

function deviceId() {
  let d = localStorage.getItem("beep_web_dev");
  if (!d) {
    d = "web" + Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => b.toString(16).padStart(2, "0")).join("");
    localStorage.setItem("beep_web_dev", d);
  }
  return d;
}

export default function Portal() {
  const navigate = useNavigate();
  const location = useLocation();
  const api = getBackendUrl();
  const [me, setMe] = useState<Me | null>(null);
  const [error, setError] = useState("");
  const [tab, setTab] = useState<"inicio" | "aovivo" | "loja" | "convide" | "conta">("inicio");
  const [playing, setPlaying] = useState<Playing>(null);
  const [tvBalance, setTvBalance] = useState<number | null>(null);
  const [tvMsg, setTvMsg] = useState("");
  const socket = useRef<ReturnType<typeof io> | null>(null);
  const video = useRef<HTMLVideoElement>(null);

  const logout = useCallback(() => {
    clearSession();
    (window as any).google?.accounts?.id?.disableAutoSelect();
    navigate("/entrar");
  }, [navigate]);

  const call = useCallback(
    async (path: string, init: RequestInit = {}) => {
      const r = await fetch(`${api}/api/portal${path}`, {
        ...init,
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${getToken() || ""}` },
      });
      if (r.status === 401) {
        // sessão expirou: limpa e volta ao login guardando onde o usuário estava
        clearSession();
        navigate(loginUrlFor(location.pathname + location.search), { replace: true });
        throw new Error("login");
      }
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.error || "Não foi possível completar o pedido.");
      return d;
    },
    [api, navigate, location.pathname, location.search],
  );

  const reload = useCallback(async () => {
    try {
      const d = await call("/me");
      if (d.token) saveToken(d.token);
      setMe(d);
      setError("");
    } catch (e) {
      setError((e as Error).message === "Failed to fetch" ? "Sem conexão com o servidor." : (e as Error).message);
    }
  }, [call]);

  // entrada: exige sessao e aplica o convite pendente
  useEffect(() => {
    if (!hasSession()) { navigate(loginUrlFor(location.pathname + location.search), { replace: true }); return; }
    const ref = getRefCode();
    const apply = ref
      ? call("/referral", { method: "POST", body: JSON.stringify({ code: ref }) }).catch(() => {}).finally(() => clearRefCode())
      : Promise.resolve();
    apply.then(reload);
  }, [call, navigate, reload]);

  // socket: audiencia e sincronia com a TV pareada
  const pin = me?.tvPin ?? null;
  useEffect(() => {
    const s = io(api, { transports: ["websocket", "polling"] });
    socket.current = s;
    s.on("connect", () => { if (pin) s.emit("mobile_pair", { pin }); });
    s.on("beepix_sync", (d: { beepix: number }) => { setTvBalance(d.beepix); setTvMsg(""); });
    s.on("pair_error", (d: { message?: string }) => setTvMsg(d?.message || "TV não encontrada."));
    s.on("pair_lost", () => setTvMsg("TV desligada no momento."));
    return () => { s.disconnect(); socket.current = null; };
  }, [api, pin]);

  // player unico (TV ou radio)
  useEffect(() => {
    const el = video.current;
    if (!el || !playing) return;
    let hls: Hls | null = null;
    if (playing.kind === "tv" && /m3u8|stream-proxy/.test(playing.url) && Hls.isSupported()) {
      hls = new Hls();
      hls.loadSource(playing.url);
      hls.attachMedia(el);
    } else {
      el.src = playing.url;
    }
    el.play().catch(() => {});
    return () => { hls?.destroy(); el.removeAttribute("src"); el.load(); };
  }, [playing]);

  // a cada 30 s com o audio/video tocando: conta o tempo e a audiencia
  useEffect(() => {
    if (!playing) return;
    const ping = (st: "watching" | "off") =>
      socket.current?.emit("audience_ping", { dev: deviceId(), st, ch: playing.name, logo: playing.logo, cat: playing.kind === "radio" ? "Rádio" : "TV", plat: "web" });
    const beat = () => {
      const el = video.current;
      if (!el || el.paused || el.readyState < 3) return;
      ping("watching");
      call("/watch", { method: "POST", body: JSON.stringify({ channel: playing.name }) })
        .then((d) => setMe((m) => (m ? { ...m, balance: d.balance, watch: d.watch } : m)))
        .catch(() => {});
    };
    const first = setTimeout(beat, 3000);
    const timer = setInterval(beat, 30000);
    return () => { clearTimeout(first); clearInterval(timer); ping("off"); };
  }, [playing, call]);

  if (!me) {
    return (
      <div className="min-h-screen bg-[#07090E] flex flex-col items-center justify-center gap-4 text-white/70 text-sm">
        <span>{error || "Carregando..."}</span>
        {error && <><button className={gold} onClick={reload}>Tentar de novo</button><button className={ghost} onClick={logout}>Sair</button></>}
      </div>
    );
  }

  const tabs = [
    { id: "inicio", label: "Início", icon: Home },
    { id: "aovivo", label: "Ao vivo", icon: Tv },
    { id: "loja", label: "Recompensas", icon: Gift },
    { id: "convide", label: "Indique", icon: Users },
    { id: "conta", label: "Minha conta", icon: User },
  ] as const;

  return (
    <div className="min-h-screen bg-[#eef2f7] text-slate-900 font-sans pb-40 md:pb-24">
      <header className="sticky top-0 z-20 bg-white shadow-sm">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3">
          <span className="text-2xl font-extrabold">beep<span className="text-[#F7C600]">.</span></span>
          <nav className="hidden md:flex gap-1">
            {tabs.map((t) => (
              <button key={t.id} onClick={() => setTab(t.id)} className={`flex items-center gap-2 rounded-full px-4 py-2 text-sm ${tab === t.id ? "bg-slate-900 text-white font-semibold" : "text-slate-500"}`}><t.icon size={16} />{t.label}</button>
            ))}
          </nav>
          <div className="flex items-center gap-2">
            <span className="rounded-full bg-[#F7C600]/20 px-3 py-1 text-sm font-bold">{me.balance} Bips</span>
            <button onClick={logout} className="flex items-center gap-1 text-xs text-slate-500" title="Sair"><LogOut size={16} />Sair</button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-4">
        <Sides api={api} call={call} play={(p) => { setPlaying(p); setTab("aovivo"); }}>
          {!me.tvPin && tab === "conta" && <InstallBanner />}
          {tab === "inicio" && <Social name={me.user.name} email={me.user.email} />}
          {tab === "conta" && <Dashboard me={me} call={call} tvBalance={tvBalance} tvMsg={tvMsg} reload={reload} />}
          <div className={tab === "aovivo" ? "space-y-4" : "hidden"}>
            <div className={`${card} ${playing?.kind === "tv" ? "" : "hidden"}`}>
              <video ref={video} controls playsInline className="aspect-video w-full rounded-2xl bg-black" />
              <div className="mt-2 text-sm font-semibold">{playing?.name}</div>
            </div>
            <Live api={api} call={call} play={setPlaying} playing={playing} />
          </div>
          {tab === "loja" && <Shop me={me} call={call} reload={reload} />}
          {tab === "convide" && <Invite me={me} />}
        </Sides>
      </main>

      {playing && (
        <div className="fixed inset-x-0 bottom-14 md:bottom-0 z-30 border-t border-slate-200 bg-white">
          <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-2 text-sm">
            {playing.kind === "radio" ? <Radio size={18} /> : <Tv size={18} />}
            <button className="flex-1 truncate text-left" onClick={() => setTab("aovivo")}>{playing.name}</button>
            <span className="text-xs text-slate-400">hoje {me.watch.todayBips}/{me.watch.dailyCap} Bips</span>
            <button onClick={() => setPlaying(null)} aria-label="Parar"><Square size={18} /></button>
          </div>
        </div>
      )}

      <nav className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-slate-200 bg-white md:hidden">
        {tabs.map((t) => (
          <button key={t.id} onClick={() => setTab(t.id)} className={`flex h-14 flex-col items-center justify-center gap-1 text-[11px] ${tab === t.id ? "text-slate-900 font-semibold" : "text-slate-400"}`}>
            <t.icon size={18} />{t.label}
          </button>
        ))}
      </nav>
    </div>
  );
}

function InstallBanner() {
  const [hidden, setHidden] = useState(sessionStorage.getItem("beep_banner") === "0");
  if (hidden) return null;
  const link = (url: string | undefined, label: string) =>
    url ? <a className={gold} href={url} target="_blank" rel="noreferrer">{label}</a> : <span className={`${ghost} opacity-60`}>{label} (em breve)</span>;
  return (
    <div className="relative rounded-2xl border border-[#F7C600]/40 bg-[#F7C600]/10 p-4">
      <button className="absolute right-3 top-3 text-slate-400" aria-label="Fechar" onClick={() => { sessionStorage.setItem("beep_banner", "0"); setHidden(true); }}><X size={16} /></button>
      <div className="flex items-center gap-2 font-bold"><Smartphone size={18} className="text-[#F7C600]" />Leve o Beep para o celular e a TV</div>
      <p className="mt-1 text-sm text-slate-600">Com o app do celular e a TV pareada, o limite diário de Bips assistindo dobra.</p>
      <div className="mt-3 flex flex-wrap gap-2">{link(ANDROID_URL, "App Android")}{link(TV_URL, "App para Smart TV")}</div>
    </div>
  );
}

type Call = (path: string, init?: RequestInit) => Promise<any>;

function Dashboard({ me, call, tvBalance, tvMsg, reload }: { me: Me; call: Call; tvBalance: number | null; tvMsg: string; reload: () => void }) {
  const [aud, setAud] = useState<Audience | null>(null);
  const [pin, setPin] = useState("");
  const [msg, setMsg] = useState("");
  useEffect(() => {
    const load = () => call("/audience").then(setAud).catch(() => {});
    load();
    const t = setInterval(load, 15000);
    return () => clearInterval(t);
  }, [call]);
  const setTv = (value: string | null) => call("/tv", { method: "PUT", body: JSON.stringify({ pin: value }) }).then(() => { setMsg(""); setPin(""); reload(); }).catch((e) => setMsg(e.message));
  const stat = (label: string, value: string | number) => (
    <div className={card}><div className="text-2xl font-extrabold text-amber-600">{value}</div><div className="text-xs text-slate-400">{label}</div></div>
  );
  return (
    <>
      <div className="grid grid-cols-2 gap-3">
        {stat("Saldo em Bips", me.balance)}
        {stat("Tempo assistindo e ouvindo", `${Math.floor(me.watch.seconds / 60)} min`)}
        {stat("Palpites", me.bets.total)}
        {stat("Taxa de acerto", me.bets.hitRate === null ? "—" : `${me.bets.hitRate}%`)}
      </div>

      <section className={card}>
        <h2 className={title}>Audiência ao vivo</h2>
        <p className="-mt-2 mb-3 text-xs text-slate-400">{aud ? `${aud.watching} assistindo ou ouvindo agora, de ${aud.active} aparelhos ativos` : "Carregando..."}</p>
        <div className="grid gap-4 xl:grid-cols-2">
          <Podium label="TV" list={aud?.tv || []} />
          <Podium label="Rádio" list={aud?.radio || []} />
        </div>
      </section>

      <div className="grid gap-4 xl:grid-cols-2">
        <section className={card}>
          <h2 className={title}>Meus palpites e Cartola</h2>
          {me.bets.list.length ? (
            <ul className="space-y-2 text-sm">{me.bets.list.map((b, i) => <li key={i} className="flex justify-between"><span>{b.title}</span><span className="text-slate-400">{b.status}</span></li>)}</ul>
          ) : (
            <p className="text-sm text-slate-400">Nenhum palpite na sua conta ainda. Os palpites, ligas e bolões aparecem aqui quando o app enviar para a conta.</p>
          )}
          <p className="mt-3 text-xs text-slate-400">Ganhos com palpites: {me.bets.won} Bips</p>
        </section>
        <section className={card}>
          <h2 className={title}>Extrato</h2>
          {me.ledger.length ? (
            <ul className="max-h-56 space-y-2 overflow-y-auto text-sm">
              {me.ledger.map((l, i) => (
                <li key={i} className="flex justify-between gap-2"><span>{l.label}<span className="ml-2 text-xs text-slate-400">{new Date(l.at).toLocaleDateString("pt-BR")}</span></span><span className={l.amount > 0 ? "text-emerald-600" : "text-red-400"}>{l.amount > 0 ? "+" : ""}{l.amount}</span></li>
              ))}
            </ul>
          ) : <p className="text-sm text-slate-400">Assista ou ouça ao vivo para ganhar os primeiros Bips.</p>}
        </section>
      </div>

      <section className={card}>
        <h2 className={title}>Minha TV</h2>
        {me.tvPin ? (
          <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
            <span>TV pareada: <b>{me.tvPin}</b>{tvBalance !== null && <> · saldo na TV: <b className="text-amber-600">{tvBalance} Beepix</b></>}{tvMsg && <span className="ml-2 text-amber-600">{tvMsg}</span>}</span>
            <button className={ghost} onClick={() => setTv(null)}>Desconectar</button>
          </div>
        ) : (
          <form className="flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); setTv(pin); }}>
            <input className={`${input} max-w-60`} inputMode="numeric" maxLength={6} placeholder="Código de 6 dígitos da TV" value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))} />
            <button className={gold} disabled={pin.length !== 6}>Parear TV</button>
            {msg && <span className="self-center text-sm text-red-500">{msg}</span>}
          </form>
        )}
      </section>
    </>
  );
}

function Podium({ label, list }: { label: string; list: Top[] }) {
  return (
    <div>
      <div className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-400">{label}</div>
      <div className="space-y-2">
        {[0, 1, 2].map((i) => (
          <div key={i} className={`flex items-center gap-3 rounded-xl border p-3 ${i === 0 ? "border-[#F7C600]/60 bg-[#F7C600]/10" : "border-slate-200"}`}>
            <span className="flex w-10 items-center gap-1 font-extrabold text-amber-600">{i === 0 && <Trophy size={14} />}{i + 1}º</span>
            {list[i]?.logo && <img src={list[i].logo} alt="" className="h-7 w-7 object-contain" />}
            <span className="flex-1 truncate text-sm">{list[i]?.name || "Sem audiência agora"}</span>
            {list[i] && <span className="text-xs text-slate-400">{list[i].viewers} · {list[i].share}%</span>}
          </div>
        ))}
      </div>
    </div>
  );
}

function Live({ api, call, play, playing }: { api: string; call: Call; play: (p: Playing) => void; playing: Playing }) {
  const [channels, setChannels] = useState<Channel[]>([]);
  const [radios, setRadios] = useState<Station[]>([]);
  const [q, setQ] = useState("");
  useEffect(() => {
    fetch(`${api}/channels`).then((r) => r.json()).then(setChannels).catch(() => {});
    call("/radios").then(setRadios).catch(() => {});
  }, [api, call]);
  const shown = channels.filter((c) => c.name.toLowerCase().includes(q.toLowerCase())).slice(0, 60);
  const row = (active: boolean) => `flex items-center gap-3 rounded-xl border p-3 text-left text-sm ${active ? "border-[#F7C600]" : "border-slate-200"}`;
  return (
    <>
      <section className={card}>
        <h2 className={title}>Rádios</h2>
        <div className="grid gap-2 sm:grid-cols-3">
          {radios.map((r) => (
            <button key={r.id} className={row(playing?.url === r.url)} onClick={() => play({ kind: "radio", name: r.name, logo: "", url: r.url })}>
              <Radio size={18} className="text-[#F7C600]" /><span><b>{r.name}</b><br /><span className="text-xs text-slate-400">{r.freq}</span></span>
            </button>
          ))}
        </div>
      </section>
      <section className={card}>
        <h2 className={title}>TV ao vivo</h2>
        <label className="relative mb-3 block"><Search size={14} className="absolute left-3 top-3 text-slate-400" /><input className={`${input} pl-9`} placeholder={`Buscar entre ${channels.length} canais`} value={q} onChange={(e) => setQ(e.target.value)} /></label>
        <div className="grid grid-cols-2 gap-2 xl:grid-cols-3">
          {shown.map((c, i) => (
            <button key={c.id ?? i} className={row(playing?.url === c.url)} onClick={() => play({ kind: "tv", name: c.name, logo: c.logo || "", url: c.url })}>
              {c.logo ? <img src={c.logo} alt="" loading="lazy" className="h-8 w-8 object-contain" /> : <Tv size={18} />}<span className="truncate">{c.name}</span>
            </button>
          ))}
        </div>
      </section>
    </>
  );
}

function Shop({ me, call, reload }: { me: Me; call: Call; reload: () => void }) {
  const [items, setItems] = useState<Item[] | null>(null);
  const [msg, setMsg] = useState("");
  useEffect(() => { call("/catalog").then(setItems).catch((e) => setMsg(e.message)); }, [call]);
  const redeem = (item: Item) => {
    if (!window.confirm(`Trocar ${item.cost} Bips por "${item.title}"?`)) return;
    call("/redeem", { method: "POST", body: JSON.stringify({ id: item.id }) })
      .then((d) => { setMsg(`Resgate feito. Seu código: ${d.code}`); reload(); })
      .catch((e) => setMsg(e.message));
  };
  return (
    <>
      {msg && <div className={`${card} text-sm text-amber-700`}>{msg}</div>}
      {items && !items.length && <div className={`${card} text-sm text-slate-500`}>Ainda não há recompensas publicadas. Volte em breve.</div>}
      <div className="grid gap-3 sm:grid-cols-2">
        {items?.map((i) => (
          <div key={i.id} className={`${card} flex flex-col gap-2`}>
            <b>{i.title}</b><p className="flex-1 text-sm text-slate-500">{i.desc}</p>
            <span className="text-amber-600 font-bold">{i.cost} Bips</span>
            <button className={gold} disabled={me.balance < i.cost} onClick={() => redeem(i)}>{me.balance < i.cost ? "Saldo insuficiente" : "Resgatar"}</button>
          </div>
        ))}
      </div>
      {!!me.redemptions.length && (
        <section className={card}>
          <h2 className={title}>Meus resgates</h2>
          <ul className="space-y-2 text-sm">{me.redemptions.map((r) => <li key={r.code} className="flex justify-between gap-2"><span>{r.title}</span><span className="font-mono text-slate-500">{r.code} · {r.status}</span></li>)}</ul>
        </section>
      )}
    </>
  );
}

function Invite({ me }: { me: Me }) {
  const [copied, setCopied] = useState(false);
  const link = `${window.location.origin}${window.location.pathname}#/cadastro?ref=${me.referral.code}`;
  const share = async () => {
    if (navigator.share) await navigator.share({ title: "Beep", text: "Entre no Beep com meu convite", url: link }).catch(() => {});
    else { await navigator.clipboard.writeText(link); setCopied(true); }
  };
  return (
    <section className={`${card} space-y-3`}>
      <h2 className={title}>Indique e ganhe: seja um Beeper</h2>
      <p className="text-sm text-slate-600">Você ganha {me.referral.bonus} Bips a cada amigo cadastrado pelo seu link. Ele começa com {me.referral.welcome} Bips.</p>
      <div className="text-3xl font-black tracking-widest text-amber-600">{me.referral.code}</div>
      <input readOnly className={input} value={link} onFocus={(e) => e.target.select()} />
      <button className={gold} onClick={share}>{copied ? "Link copiado" : "Compartilhar"}</button>
      <p className="text-xs text-slate-400">Amigos cadastrados: {me.referral.invited}</p>
    </section>
  );
}
