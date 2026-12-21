import React, { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { 
  ShoppingBag, Plus, Sparkles, Send, Trash2, ExternalLink, 
  Eye, CheckCircle2, AlertCircle, RefreshCw, X, Radio, ArrowRight
} from "lucide-react";
import { io, Socket } from "socket.io-client";
import { type Broadcaster } from "@/data/broadcasters";

export interface ProductItem {
  id: string;
  name: string;
  imageUrl: string;
  price: string;
  affiliateUrl: string;
  description?: string;
  createdAt?: number;
}

const getBackendUrl = () => {
  if (typeof window !== "undefined" && window.location.hostname && window.location.hostname !== "localhost" && window.location.hostname !== "127.0.0.1") {
    return `http://${window.location.hostname}:3002`;
  }
  return "http://localhost:3002";
};

const DEFAULT_PRESETS: Omit<ProductItem, "id">[] = [
  {
    name: "Jaqueta de Couro Bomber Black Premium",
    imageUrl: "https://images.unsplash.com/photo-1551028719-00167b16eac5?w=800&auto=format&fit=crop&q=80",
    price: "R$ 349,90",
    affiliateUrl: "https://beepapp.com.br/shop/jaqueta-bomber-look",
    description: "Look oficial usado pelo apresentador no programa ao vivo."
  },
  {
    name: "Óculos de Sol Aviador Gold Classic UV400",
    imageUrl: "https://images.unsplash.com/photo-1511499767150-a48a237f0083?w=800&auto=format&fit=crop&q=80",
    price: "R$ 189,90",
    affiliateUrl: "https://beepapp.com.br/shop/oculos-aviador-gold",
    description: "Acessório elegante em destaque na tela."
  },
  {
    name: "Relógio Smart Chrono Ultra Titanium",
    imageUrl: "https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=800&auto=format&fit=crop&q=80",
    price: "R$ 599,00",
    affiliateUrl: "https://beepapp.com.br/shop/smartwatch-chrono-titanium",
    description: "Edição de luxo apresentada durante o programa."
  }
];

interface ProductShowcaseProps {
  broadcaster: Broadcaster;
}

export const ProductShowcase: React.FC<ProductShowcaseProps> = ({ broadcaster }) => {
  const [products, setProducts] = useState<ProductItem[]>([]);
  const [socket, setSocket] = useState<Socket | null>(null);
  const [loading, setLoading] = useState(false);
  const [activeBanner, setActiveBanner] = useState<ProductItem | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  
  // Form State
  const [form, setForm] = useState({
    name: "",
    imageUrl: "",
    price: "",
    affiliateUrl: "",
    description: ""
  });
  const [editingId, setEditingId] = useState<string | null>(null);

  useEffect(() => {
    const s = io(getBackendUrl(), { transports: ["polling", "websocket"] });
    setSocket(s);

    s.on("products_updated", (list: ProductItem[]) => {
      if (Array.isArray(list)) setProducts(list);
    });

    s.on("show_product_banner", (banner: ProductItem) => {
      setActiveBanner(banner);
    });

    s.on("dismiss_product_banner", () => {
      setActiveBanner(null);
    });

    return () => {
      s.disconnect();
    };
  }, []);

  const loadProducts = async () => {
    setLoading(true);
    try {
      const res = await fetch(`${getBackendUrl()}/admin/products`);
      if (res.ok) {
        const data = await res.json();
        setProducts(data);
      }
    } catch {}
    setLoading(false);
  };

  useEffect(() => {
    loadProducts();
  }, []);

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name || !form.imageUrl || !form.price) return;
    try {
      const payload = editingId ? { ...form, id: editingId } : form;
      const res = await fetch(`${getBackendUrl()}/admin/products`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
      if (res.ok) {
        setFeedback(editingId ? "Produto atualizado na vitrine!" : "Produto cadastrado com sucesso!");
        setForm({ name: "", imageUrl: "", price: "", affiliateUrl: "", description: "" });
        setEditingId(null);
        loadProducts();
        setTimeout(() => setFeedback(null), 3500);
      }
    } catch {
      setFeedback("Erro ao salvar produto.");
    }
  };

  const handleTrigger = async (product: ProductItem) => {
    try {
      if (socket) {
        socket.emit("trigger_product_card", { product, duration: 25000 });
      }
      await fetch(`${getBackendUrl()}/admin/products/trigger`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ product, duration: 25000 })
      });
      setActiveBanner(product);
      setFeedback(`🚀 "${product.name}" disparado na Smart TV e Celulares!`);
      setTimeout(() => setFeedback(null), 4000);
    } catch {
      setFeedback("Erro ao disparar produto na TV.");
    }
  };

  const handleDismiss = async () => {
    try {
      if (socket) socket.emit("dismiss_product_banner");
      await fetch(`${getBackendUrl()}/admin/products/dismiss`, { method: "POST" });
      setActiveBanner(null);
      setFeedback("Banner de produto ocultado na TV.");
      setTimeout(() => setFeedback(null), 3000);
    } catch {}
  };

  const handleDelete = async (id: string) => {
    try {
      const res = await fetch(`${getBackendUrl()}/admin/products/${id}`, { method: "DELETE" });
      if (res.ok) {
        setProducts(prev => prev.filter(p => p.id !== id));
        setFeedback("Produto removido.");
        setTimeout(() => setFeedback(null), 2500);
      }
    } catch {}
  };

  const loadPreset = (preset: Omit<ProductItem, "id">) => {
    setForm({
      name: preset.name,
      imageUrl: preset.imageUrl,
      price: preset.price,
      affiliateUrl: preset.affiliateUrl,
      description: preset.description || ""
    });
    setEditingId(null);
  };

  return (
    <div className="p-4 md:p-6 space-y-6 max-w-5xl mx-auto">
      {/* Header */}
      <div className="bg-card rounded-2xl p-5 border border-border shadow-sm flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <div className="w-8 h-8 rounded-xl bg-amber-500/15 flex items-center justify-center text-amber-500">
              <ShoppingBag size={18} />
            </div>
            <h2 className="text-xl font-black tracking-tight text-foreground">
              Vitrine de Produtos (Shop-the-Look)
            </h2>
          </div>
          <p className="text-xs text-muted-foreground">
            Dispare em tempo real os looks, roupas e itens usados pelo apresentador direto na Smart TV e App Mobile dos telespectadores.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {activeBanner && (
            <button
              onClick={handleDismiss}
              className="px-3 py-1.5 bg-red-500/10 hover:bg-red-500/20 text-red-500 border border-red-500/30 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all"
            >
              <X size={14} /> Ocultar Banner Ativo
            </button>
          )}
          <button
            onClick={loadProducts}
            disabled={loading}
            className="p-2 bg-muted hover:bg-muted/80 rounded-xl text-muted-foreground hover:text-foreground transition-all"
            title="Atualizar lista"
          >
            <RefreshCw size={16} className={loading ? "animate-spin" : ""} />
          </button>
        </div>
      </div>

      {/* Banner Ativo Status Card */}
      {activeBanner && (
        <motion.div 
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="bg-amber-500/10 border border-amber-500/40 rounded-2xl p-4 flex items-center justify-between gap-4"
        >
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-xl overflow-hidden bg-black shrink-0 border border-amber-500/30">
              <img src={activeBanner.imageUrl} alt={activeBanner.name} className="w-full h-full object-cover" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping" />
                <span className="text-[10px] font-black uppercase text-amber-500 tracking-wider">No Ar na Smart TV & Celular</span>
              </div>
              <h4 className="font-bold text-sm text-foreground line-clamp-1">{activeBanner.name}</h4>
              <span className="text-xs font-mono font-bold text-amber-400">{activeBanner.price}</span>
            </div>
          </div>
          <button
            onClick={handleDismiss}
            className="px-3 py-1.5 bg-red-500 text-white rounded-xl text-xs font-bold hover:bg-red-600 transition-all shrink-0"
          >
            Encerrar
          </button>
        </motion.div>
      )}

      {/* Feedback Toast */}
      {feedback && (
        <div className="p-3 bg-primary/10 border border-primary/30 rounded-xl text-xs font-bold text-primary flex items-center gap-2 animate-fade-in">
          <CheckCircle2 size={16} />
          {feedback}
        </div>
      )}

      {/* Form de Cadastro / Edição */}
      <div className="bg-card rounded-2xl p-5 border border-border shadow-sm space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
            <Plus size={16} className="text-primary" />
            {editingId ? "Editar Produto da Vitrine" : "Cadastrar Novo Produto para a Transmissão"}
          </h3>

          {/* Quick Presets */}
          <div className="flex items-center gap-1 text-[11px] text-muted-foreground">
            <Sparkles size={12} className="text-amber-500" />
            <span>Exemplos:</span>
            {DEFAULT_PRESETS.map((p, i) => (
              <button
                key={i}
                type="button"
                onClick={() => loadPreset(p)}
                className="px-2 py-0.5 rounded bg-muted hover:bg-muted/80 text-foreground font-medium transition-all"
              >
                Look {i + 1}
              </button>
            ))}
          </div>
        </div>

        <form onSubmit={handleSaveProduct} className="space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-muted-foreground uppercase mb-1">
                Nome do Produto *
              </label>
              <input
                type="text"
                required
                placeholder="Ex: Jaqueta de Couro do Apresentador"
                value={form.name}
                onChange={e => setForm({ ...form, name: e.target.value })}
                className="w-full bg-background border border-border focus:border-primary rounded-xl px-3.5 py-2 text-foreground text-sm outline-none transition-all"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-muted-foreground uppercase mb-1">
                Preço / Oferta *
              </label>
              <input
                type="text"
                required
                placeholder="Ex: R$ 299,90 ou 10x de R$ 29,90"
                value={form.price}
                onChange={e => setForm({ ...form, price: e.target.value })}
                className="w-full bg-background border border-border focus:border-primary rounded-xl px-3.5 py-2 text-foreground text-sm outline-none transition-all"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-muted-foreground uppercase mb-1">
                URL da Foto do Produto * (HD)
              </label>
              <input
                type="url"
                required
                placeholder="https://exemplo.com/foto-produto.jpg"
                value={form.imageUrl}
                onChange={e => setForm({ ...form, imageUrl: e.target.value })}
                className="w-full bg-background border border-border focus:border-primary rounded-xl px-3.5 py-2 text-foreground text-sm outline-none transition-all"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-muted-foreground uppercase mb-1">
                Link de Afiliado / Loja Virtual (Destino ao Clicar)
              </label>
              <input
                type="url"
                placeholder="https://loja.parceiro.com.br/produto-look"
                value={form.affiliateUrl}
                onChange={e => setForm({ ...form, affiliateUrl: e.target.value })}
                className="w-full bg-background border border-border focus:border-primary rounded-xl px-3.5 py-2 text-foreground text-sm outline-none transition-all"
              />
            </div>
          </div>

          {/* Image Preview */}
          {form.imageUrl && (
            <div className="flex items-center gap-3 p-2 bg-muted/40 rounded-xl border border-border">
              <img 
                src={form.imageUrl} 
                alt="Preview" 
                className="w-12 h-12 rounded-lg object-cover bg-black"
                onError={(e) => { (e.target as HTMLImageElement).src = "https://placehold.co/100x100?text=Erro"; }}
              />
              <div className="text-xs">
                <p className="font-bold text-foreground">{form.name || "Sem título"}</p>
                <p className="text-amber-500 font-mono font-bold">{form.price || "R$ 0,00"}</p>
              </div>
            </div>
          )}

          <div className="flex items-center gap-2 pt-2">
            <button
              type="submit"
              className="px-5 py-2.5 bg-primary text-primary-foreground font-bold rounded-xl text-xs flex items-center gap-2 hover:opacity-90 transition-all cursor-pointer shadow-md"
            >
              <Plus size={14} />
              {editingId ? "Salvar Alterações" : "Salvar Produto na Vitrine"}
            </button>

            {editingId && (
              <button
                type="button"
                onClick={() => {
                  setEditingId(null);
                  setForm({ name: "", imageUrl: "", price: "", affiliateUrl: "", description: "" });
                }}
                className="px-4 py-2.5 bg-muted text-muted-foreground font-semibold rounded-xl text-xs hover:text-foreground transition-all"
              >
                Cancelar
              </button>
            )}
          </div>
        </form>
      </div>

      {/* Grid de Produtos Cadastrados */}
      <div>
        <h3 className="text-sm font-bold text-foreground mb-3 flex items-center gap-2">
          <ShoppingBag size={16} className="text-amber-500" />
          Produtos Disponíveis ({products.length})
        </h3>

        {products.length === 0 ? (
          <div className="bg-card rounded-2xl p-8 border border-border text-center">
            <ShoppingBag size={36} className="text-muted-foreground mx-auto mb-2 opacity-50" />
            <p className="text-sm font-semibold text-foreground">Nenhum produto cadastrado na vitrine.</p>
            <p className="text-xs text-muted-foreground mt-1">Preencha o formulário acima para cadastrar o primeiro look da transmissão.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {products.map((prod) => {
              const isCurrent = activeBanner?.id === prod.id || activeBanner?.name === prod.name;
              return (
                <div
                  key={prod.id}
                  className={`bg-card rounded-2xl border ${isCurrent ? "border-amber-500 ring-2 ring-amber-500/30" : "border-border"} p-4 flex flex-col justify-between overflow-hidden shadow-sm hover:border-primary/50 transition-all`}
                >
                  <div>
                    {/* Imagem */}
                    <div className="relative aspect-video rounded-xl overflow-hidden bg-black/60 mb-3 border border-border">
                      <img
                        src={prod.imageUrl}
                        alt={prod.name}
                        className="w-full h-full object-cover"
                        onError={(e) => { (e.target as HTMLImageElement).src = "https://placehold.co/400x225?text=Imagem+Indispon%C3%ADvel"; }}
                      />
                      <div className="absolute top-2 right-2">
                        <span className="bg-black/80 backdrop-blur-md text-[10px] font-mono font-black px-2 py-0.5 rounded-full border border-white/20 text-amber-400 shadow">
                          {prod.price}
                        </span>
                      </div>
                      {isCurrent && (
                        <div className="absolute top-2 left-2">
                          <span className="bg-emerald-500 text-black text-[9px] font-black px-2 py-0.5 rounded-full">
                            NO AR NA TV
                          </span>
                        </div>
                      )}
                    </div>

                    {/* Título */}
                    <h4 className="font-bold text-sm text-foreground mb-1 line-clamp-1">{prod.name}</h4>
                    {prod.description && (
                      <p className="text-xs text-muted-foreground line-clamp-2 mb-2">{prod.description}</p>
                    )}

                    {prod.affiliateUrl && (
                      <a
                        href={prod.affiliateUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="text-[11px] text-primary hover:underline flex items-center gap-1 mb-2 line-clamp-1"
                      >
                        <ExternalLink size={10} className="shrink-0" /> {prod.affiliateUrl}
                      </a>
                    )}
                  </div>

                  {/* Actions */}
                  <div className="pt-3 mt-3 border-t border-border flex items-center justify-between gap-2">
                    <button
                      onClick={() => handleTrigger(prod)}
                      className={`flex-1 py-2 px-3 rounded-xl text-xs font-black flex items-center justify-center gap-1.5 transition-all shadow-md cursor-pointer ${
                        isCurrent
                          ? "bg-amber-500 text-black animate-pulse"
                          : "bg-gradient-to-r from-amber-500 to-yellow-400 hover:from-amber-400 hover:to-yellow-300 text-black"
                      }`}
                    >
                      <Send size={13} />
                      {isCurrent ? "No Ar (Disparar Novamente)" : "Disparar na TV"}
                    </button>

                    <button
                      onClick={() => handleDelete(prod.id)}
                      className="p-2 text-muted-foreground hover:text-red-500 hover:bg-red-500/10 rounded-xl transition-all"
                      title="Excluir produto"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

export default ProductShowcase;
