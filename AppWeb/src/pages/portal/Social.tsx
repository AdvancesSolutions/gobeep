// Rede social do Beep: capturas, videos, enquetes, musicas e pedidos para a radio.
// Os posts de exemplo e as interacoes ficam so neste navegador; ainda nao ha servidor para compartilhar.
import { useEffect, useState } from "react";
import { Heart, MessageCircle, Share2, Music, ImagePlus, Send, Trash2 } from "lucide-react";

type Kind = "captura" | "video" | "enquete" | "musica" | "pedido";
type Post = {
  id: string; kind: Kind; author: string; source: string; when: string; text: string;
  image?: string; video?: string; song?: string; options?: { label: string; votes: number }[];
  likes: number; comments: { author: string; text: string }[]; example?: boolean; mine?: boolean;
};
type State = { posts: Post[]; liked: string[]; voted: Record<string, number> };

const ex = (p: Omit<Post, "example">): Post => ({ ...p, example: true });
const SEED: Post[] = [
  ex({ id: "s1", kind: "captura", author: "Marina", source: "TV · Jogo da noite", when: "há 5 min", text: "A sala inteira levantou nesse lance!", image: "social/foto-publico.jpg", likes: 24, comments: [{ author: "Lucas", text: "Aqui em casa foi igual." }] }),
  ex({ id: "s2", kind: "enquete", author: "Programa da Manhã", source: "Rádio", when: "há 12 min", text: "Qual assunto você quer no próximo bloco?", options: [{ label: "Trânsito", votes: 18 }, { label: "Esportes", votes: 31 }, { label: "Música", votes: 26 }], likes: 9, comments: [] }),
  ex({ id: "s3", kind: "musica", author: "Diego", source: "Rádio · tocou agora", when: "há 18 min", text: "Fazia tempo que eu não ouvia essa.", song: "Música identificada pelo Beep", image: "social/foto-radio-carro.jpg", likes: 15, comments: [] }),
  ex({ id: "s4", kind: "pedido", author: "Beatriz", source: "Pedido para a rádio", when: "há 25 min", text: "Toca um sertanejo para quem está voltando do trabalho?", likes: 7, comments: [] }),
  ex({ id: "s5", kind: "captura", author: "Rafa", source: "Rádio · programação", when: "há 40 min", text: "Estúdio no ar. Alguém mais ouvindo o programa?", image: "social/radio-hero.jpg", likes: 11, comments: [] }),
  ex({ id: "s6", kind: "captura", author: "Paula", source: "TV · Telejornal", when: "há 1 h", text: "Cenário novo do jornal. Gostaram?", image: "social/tv-hero.jpg", likes: 19, comments: [] }),
];

const FILTERS: { id: Kind | "tudo"; label: string }[] = [
  { id: "tudo", label: "Tudo" }, { id: "captura", label: "Capturas" }, { id: "video", label: "Vídeos" },
  { id: "enquete", label: "Enquetes" }, { id: "musica", label: "Músicas" }, { id: "pedido", label: "Pedidos" },
];
const box = "rounded-3xl bg-white p-4 md:p-5 shadow-sm";
const field = "w-full rounded-full bg-slate-100 px-4 py-2.5 text-sm text-slate-900 outline-none focus:ring-2 focus:ring-[#F7C600]";

// reduz a foto para caber no armazenamento do navegador
function shrink(file: File) {
  return new Promise<string>((ok, fail) => {
    const img = new Image();
    img.onload = () => {
      const k = Math.min(1, 900 / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = img.width * k; c.height = img.height * k;
      c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(img.src);
      ok(c.toDataURL("image/jpeg", 0.8));
    };
    img.onerror = fail;
    img.src = URL.createObjectURL(file);
  });
}

export default function Social({ name, email }: { name: string; email: string }) {
  const key = `beep_social_${email}`;
  const [state, setState] = useState<State>(() => {
    try { const s = JSON.parse(localStorage.getItem(key) || "null"); if (s?.posts) return s; } catch { /* comeca do zero */ }
    return { posts: SEED, liked: [], voted: {} };
  });
  const [filter, setFilter] = useState<Kind | "tudo">("tudo");

  useEffect(() => {
    // video enviado so vale nesta sessao (nao cabe no armazenamento)
    try { localStorage.setItem(key, JSON.stringify({ ...state, posts: state.posts.filter((p) => !p.video) })); } catch { /* armazenamento cheio */ }
  }, [key, state]);

  const change = (id: string, f: (p: Post) => Post) => setState((s) => ({ ...s, posts: s.posts.map((p) => (p.id === id ? f(p) : p)) }));
  const shown = state.posts.filter((p) => filter === "tudo" || p.kind === filter);

  return (
    <div className="space-y-4">
      <Composer name={name} publish={(p) => { setState((s) => ({ ...s, posts: [p, ...s.posts] })); setFilter("tudo"); }} />
      <div className="flex gap-2 overflow-x-auto pb-1">
        {FILTERS.map((f) => (
          <button key={f.id} onClick={() => setFilter(f.id)} className={`whitespace-nowrap rounded-full px-4 py-2 text-sm font-semibold ${filter === f.id ? "bg-slate-900 text-white" : "bg-white text-slate-600"}`}>{f.label}</button>
        ))}
      </div>
      {shown.map((p) => (
        <Card key={p.id} post={p} me={name} liked={state.liked.includes(p.id)} voted={state.voted[p.id]}
          like={() => setState((s) => ({ ...s, liked: s.liked.includes(p.id) ? s.liked.filter((i) => i !== p.id) : [...s.liked, p.id] }))}
          vote={(n) => setState((s) => (s.voted[p.id] !== undefined ? s : { ...s, voted: { ...s.voted, [p.id]: n } }))}
          comment={(text) => change(p.id, (x) => ({ ...x, comments: [...x.comments, { author: name, text }] }))}
          remove={() => setState((s) => ({ ...s, posts: s.posts.filter((x) => x.id !== p.id) }))} />
      ))}
      {!shown.length && <div className={`${box} text-sm text-slate-400`}>Nada aqui ainda. Publique o primeiro.</div>}
    </div>
  );
}

function Composer({ name, publish }: { name: string; publish: (p: Post) => void }) {
  const [kind, setKind] = useState<Kind>("captura");
  const [text, setText] = useState("");
  const [source, setSource] = useState("");
  const [options, setOptions] = useState(["", ""]);
  const [media, setMedia] = useState<{ image?: string; video?: string }>({});
  const [msg, setMsg] = useState("");
  const kinds: [Kind, string][] = [["captura", "Captura ou vídeo"], ["enquete", "Enquete"], ["musica", "Música"], ["pedido", "Pedir música"]];
  const hint = { captura: "O que está passando aí?", video: "", enquete: "Qual é a pergunta?", musica: "O que achou da música?", pedido: "Qual música você quer ouvir?" }[kind];

  const pick = async (file?: File) => {
    if (!file) return;
    setMsg("");
    if (file.type.startsWith("video/")) return setMedia({ video: URL.createObjectURL(file) });
    try { setMedia({ image: await shrink(file) }); } catch { setMsg("Não foi possível abrir essa imagem."); }
  };
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const opts = options.map((o) => o.trim()).filter(Boolean);
    if (!text.trim()) return setMsg("Escreva alguma coisa antes de publicar.");
    if (kind === "enquete" && opts.length < 2) return setMsg("A enquete precisa de duas opções.");
    publish({
      id: String(Date.now()), kind: media.video ? "video" : kind, author: name, source: source.trim() || "Beep", when: "agora",
      text: text.trim(), ...(kind === "captura" || kind === "musica" ? media : {}),
      options: kind === "enquete" ? opts.map((label) => ({ label, votes: 0 })) : undefined,
      likes: 0, comments: [], mine: true,
    });
    setText(""); setSource(""); setOptions(["", ""]); setMedia({}); setMsg("");
  };

  return (
    <form onSubmit={submit} className={`${box} space-y-3`}>
      <div className="flex flex-wrap gap-2">
        {kinds.map(([id, label]) => (
          <button type="button" key={id} onClick={() => setKind(id)} className={`rounded-full px-3 py-1.5 text-xs font-semibold ${kind === id ? "bg-[#F7C600] text-black" : "bg-slate-100 text-slate-600"}`}>{label}</button>
        ))}
      </div>
      <input className={field} placeholder={hint} value={text} maxLength={280} onChange={(e) => setText(e.target.value)} />
      <input className={field} placeholder="Canal, rádio ou programa" value={source} maxLength={60} onChange={(e) => setSource(e.target.value)} />
      {kind === "enquete" && options.map((o, i) => (
        <input key={i} className={field} placeholder={`Opção ${i + 1}`} value={o} maxLength={40} onChange={(e) => setOptions(options.map((x, n) => (n === i ? e.target.value : x)))} />
      ))}
      {media.image && <img src={media.image} alt="Prévia" className="max-h-52 rounded-2xl" />}
      {media.video && <video src={media.video} controls className="max-h-52 rounded-2xl" />}
      <div className="flex items-center gap-3">
        {(kind === "captura" || kind === "musica") && (
          <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-500">
            <ImagePlus size={18} />Foto ou vídeo
            <input type="file" accept="image/*,video/*" className="hidden" onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ""; }} />
          </label>
        )}
        <span className="flex-1 text-xs text-red-500">{msg}</span>
        <button className="rounded-full bg-slate-900 px-5 py-2 text-sm font-semibold text-white">Publicar</button>
      </div>
    </form>
  );
}

function Card({ post, me, liked, voted, like, vote, comment, remove }: {
  post: Post; me: string; liked: boolean; voted?: number; like: () => void; vote: (n: number) => void; comment: (t: string) => void; remove: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [copied, setCopied] = useState(false);
  const total = (post.options || []).reduce((n, o) => n + o.votes, 0) + (voted === undefined ? 0 : 1);
  const share = async () => {
    const t = `${post.author} no Beep: ${post.text}`;
    if (navigator.share) await navigator.share({ title: "Beep", text: t }).catch(() => {});
    else { await navigator.clipboard.writeText(t); setCopied(true); }
  };
  return (
    <article className={box}>
      <header className="mb-3 flex items-center gap-3">
        <span className="flex size-11 items-center justify-center rounded-full bg-slate-900 text-sm font-bold text-[#F7C600]">{post.author.slice(0, 2).toUpperCase()}</span>
        <span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold">{post.author}</span><span className="block truncate text-xs text-slate-400">{post.source} · {post.when}</span></span>
        {post.example && <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-700">exemplo</span>}
        {post.mine && <button onClick={remove} aria-label="Apagar publicação" className="text-slate-400"><Trash2 size={16} /></button>}
      </header>
      <p className="mb-3 text-[15px]">{post.text}</p>
      {post.song && <div className="mb-3 flex items-center gap-2 rounded-2xl bg-slate-100 px-4 py-3 text-sm font-semibold"><Music size={18} />{post.song}</div>}
      {post.image && <img src={post.image} alt={post.text} className="mb-3 max-h-96 w-full rounded-2xl object-cover" />}
      {post.video && <video src={post.video} controls className="mb-3 max-h-96 w-full rounded-2xl bg-black" />}
      {post.options && (
        <div className="mb-3 space-y-2">
          {post.options.map((o, i) => {
            const pct = total ? Math.round(((o.votes + (voted === i ? 1 : 0)) / total) * 100) : 0;
            return (
              <button key={o.label} onClick={() => vote(i)} disabled={voted !== undefined} className={`relative block w-full overflow-hidden rounded-2xl border px-4 py-2.5 text-left text-sm ${voted === i ? "border-[#F7C600]" : "border-slate-200"}`}>
                {voted !== undefined && <span className="absolute inset-y-0 left-0 bg-[#F7C600]/25" style={{ width: `${pct}%` }} />}
                <span className="relative flex justify-between"><span>{o.label}</span>{voted !== undefined && <b>{pct}%</b>}</span>
              </button>
            );
          })}
        </div>
      )}
      <div className="flex items-center gap-5 border-t border-slate-100 pt-3 text-sm text-slate-500">
        <button onClick={like} aria-pressed={liked} className={`flex items-center gap-1.5 ${liked ? "text-red-500" : ""}`}><Heart size={18} fill={liked ? "currentColor" : "none"} />{post.likes + (liked ? 1 : 0)}{post.kind === "pedido" && " apoios"}</button>
        <button onClick={() => setOpen(!open)} className="flex items-center gap-1.5"><MessageCircle size={18} />{post.comments.length}</button>
        <button onClick={share} className="ml-auto flex items-center gap-1.5"><Share2 size={18} />{copied ? "Copiado" : "Compartilhar"}</button>
      </div>
      {open && (
        <div className="mt-3 space-y-2">
          {post.comments.map((c, i) => <p key={i} className="rounded-2xl bg-slate-100 px-4 py-2 text-sm"><b>{c.author}</b> {c.text}</p>)}
          <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (text.trim()) { comment(text.trim()); setText(""); } }}>
            <input className={field} placeholder={`Comentar como ${me}`} value={text} maxLength={200} onChange={(e) => setText(e.target.value)} />
            <button aria-label="Enviar comentário" className="rounded-full bg-[#F7C600] px-3"><Send size={16} /></button>
          </form>
        </div>
      )}
    </article>
  );
}
