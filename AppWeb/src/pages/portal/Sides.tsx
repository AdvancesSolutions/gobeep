// Colunas laterais, iguais em todas as abas: minha lista, quem esta perto e o que esta em alta.
import { useEffect, useState } from "react";
import { Search, Radio, Tv, MapPin } from "lucide-react";

type Item = { kind: "tv" | "radio"; name: string; logo: string; url: string; info?: string };
type Top = { name: string; logo: string; viewers: number; share: number };

// EXEMPLO: ainda nao existe no servidor a localizacao (com consentimento) dos usuarios.
const NEARBY = [
  { who: "MA", what: "Jornal da noite", where: "no seu bairro", color: "bg-rose-400" },
  { who: "JP", what: "Esporte ao vivo", where: "a cerca de 1 km", color: "bg-amber-400" },
  { who: "LC", what: "Música no rádio", where: "a cerca de 2 km", color: "bg-emerald-400" },
];

const panel = "rounded-3xl bg-white p-5 shadow-sm";
// logo do canal; se o endereco falhar, mostra o icone
function Logo({ item, img, size, tone }: { item: Item; img: string; size: number; tone?: string }) {
  const [broken, setBroken] = useState("");
  if (item.logo && broken !== item.logo) return <img src={item.logo} alt="" className={img} onError={() => setBroken(item.logo)} />;
  const Icon = item.kind === "radio" ? Radio : Tv;
  return <Icon size={size} className={tone} />;
}

export default function Sides({ api, call, play, children }: { api: string; call: (p: string) => Promise<any>; play: (p: Item) => void; children: React.ReactNode }) {
  const [list, setList] = useState<Item[]>([]);
  const [top, setTop] = useState<(Top & { kind: "tv" | "radio" })[]>([]);
  const [q, setQ] = useState("");

  useEffect(() => {
    Promise.all([
      call("/radios").catch(() => []),
      fetch(`${api}/channels`).then((r) => r.json()).catch(() => []),
    ]).then(([radios, channels]) =>
      setList([
        ...(radios as any[]).map((r) => ({ kind: "radio" as const, name: r.name, logo: "", url: r.url, info: r.freq })),
        ...(channels as any[]).map((c) => ({ kind: "tv" as const, name: c.name, logo: c.logo || "", url: c.url, info: c.category })),
      ]),
    );
    const load = () =>
      call("/audience")
        .then((a) => setTop([...a.tv.map((t: Top) => ({ ...t, kind: "tv" })), ...a.radio.map((t: Top) => ({ ...t, kind: "radio" }))].sort((x, y) => y.viewers - x.viewers)))
        .catch(() => {});
    load();
    const t = setInterval(load, 15000);
    return () => clearInterval(t);
  }, [api, call]);

  const found = list.filter((i) => i.name.toLowerCase().includes(q.toLowerCase()));
  const mine = [...found.filter((i) => i.kind === "radio").slice(0, 3), ...found.filter((i) => i.kind === "tv").slice(0, 5)];

  return (
    <div className="grid items-start gap-4 lg:grid-cols-[260px_minmax(0,1fr)_280px]">
      <section className={`${panel} order-2 lg:order-1`}>
        <h2 className="mb-3 text-lg font-semibold">Sua lista</h2>
        <label className="relative mb-4 block">
          <Search size={15} className="absolute left-3.5 top-3 text-slate-400" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar canal ou rádio" className="w-full rounded-full bg-slate-100 py-2.5 pl-10 pr-3 text-sm outline-none focus:ring-2 focus:ring-[#F7C600]" />
        </label>
        <ul className="space-y-3">
          {mine.map((i) => (
            <li key={i.kind + i.name}>
              <button onClick={() => play(i)} className="flex w-full items-center gap-3 text-left">
                <span className="flex size-11 shrink-0 items-center justify-center overflow-hidden rounded-full bg-slate-100 text-slate-600"><Logo item={i} img="size-8 object-contain" size={18} /></span>
                <span className="min-w-0"><span className="block truncate text-sm font-semibold">{i.name}</span><span className="block truncate text-xs text-slate-400">{i.info || (i.kind === "tv" ? "TV" : "Rádio")}</span></span>
              </button>
            </li>
          ))}
          {!mine.length && <li className="text-sm text-slate-400">Nada encontrado.</li>}
        </ul>
      </section>
      <div className="order-1 min-w-0 space-y-4 lg:order-2">{children}</div>
        <aside className={`${panel} order-3`}>
          <h2 className="text-xl font-semibold">Perto de você</h2>
          <p className="mb-4 text-xs text-slate-400">Exemplo: ainda sem localização real.</p>
          <ul className="space-y-3">
            {NEARBY.map((p) => (
              <li key={p.who} className="flex items-center gap-3">
                <span className={`flex size-11 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white ${p.color}`}>{p.who}</span>
                <span className="min-w-0"><span className="block truncate text-sm font-semibold">{p.what}</span><span className="flex items-center gap-1 text-xs text-slate-400"><MapPin size={11} />{p.where}</span></span>
              </li>
            ))}
          </ul>
          <h2 className="mb-3 mt-6 text-xl font-semibold">Em alta agora</h2>
          <ul className="space-y-2 text-sm">
            {top.slice(0, 5).map((t, n) => <li key={t.kind + t.name} className="flex gap-2"><b className="w-5">{n + 1}º</b><span className="flex-1 truncate">{t.name}</span><span className="text-slate-400">{t.viewers}</span></li>)}
            {!top.length && <li className="text-slate-400">Sem audiência agora.</li>}
          </ul>
        </aside>
    </div>
  );
}
