import { useState } from 'react';
import { Tv, Radio, Clock, DollarSign, Eye, Filter, Search, ShoppingCart } from 'lucide-react';

/* ──── Mock Data ──── */
interface MediaSlot {
  id: string;
  channel: string;
  type: 'tv' | 'radio';
  program: string;
  time: string;
  duration: string;
  price: string;
  priceValue: number;
  reach: string;
  available: boolean;
  premium: boolean;
}

const MEDIA_SLOTS: MediaSlot[] = [
  { id: '1', channel: 'TV Globo', type: 'tv', program: 'Jornal da Noite', time: '19:00 - 19:30', duration: '30s', price: 'R$ 8.500', priceValue: 8500, reach: '12.4K viewers', available: true, premium: true },
  { id: '2', channel: 'TV Globo', type: 'tv', program: 'Novela das 21h', time: '21:00 - 21:30', duration: '30s', price: 'R$ 12.000', priceValue: 12000, reach: '18.2K viewers', available: true, premium: true },
  { id: '3', channel: 'SBT', type: 'tv', program: 'Show da Manhã', time: '09:00 - 09:15', duration: '15s', price: 'R$ 3.200', priceValue: 3200, reach: '5.8K viewers', available: true, premium: false },
  { id: '4', channel: 'Record TV', type: 'tv', program: 'Balanço Geral', time: '12:00 - 12:30', duration: '30s', price: 'R$ 4.500', priceValue: 4500, reach: '7.1K viewers', available: false, premium: false },
  { id: '5', channel: 'Band', type: 'tv', program: 'Esporte Total', time: '12:30 - 13:00', duration: '15s', price: 'R$ 2.800', priceValue: 2800, reach: '4.2K viewers', available: true, premium: false },
  { id: '6', channel: 'Rádio Mix FM', type: 'radio', program: 'Morning Show', time: '07:00 - 08:00', duration: '30s', price: 'R$ 1.200', priceValue: 1200, reach: '28K ouvintes', available: true, premium: true },
  { id: '7', channel: 'Rádio Jovem Pan', type: 'radio', program: 'Pânico', time: '12:00 - 13:00', duration: '15s', price: 'R$ 1.800', priceValue: 1800, reach: '35K ouvintes', available: true, premium: true },
  { id: '8', channel: 'Rádio CBN', type: 'radio', program: 'Jornal da CBN', time: '06:00 - 09:00', duration: '30s', price: 'R$ 2.500', priceValue: 2500, reach: '42K ouvintes', available: false, premium: true },
  { id: '9', channel: 'Rádio Cidade FM', type: 'radio', program: 'Tarde Total', time: '14:00 - 17:00', duration: '15s', price: 'R$ 800', priceValue: 800, reach: '15K ouvintes', available: true, premium: false },
  { id: '10', channel: 'RedeTV!', type: 'tv', program: 'SuperPop', time: '22:00 - 23:00', duration: '30s', price: 'R$ 2.100', priceValue: 2100, reach: '3.1K viewers', available: true, premium: false },
];

export default function MediaInventory() {
  const [filter, setFilter] = useState<'all' | 'tv' | 'radio'>('all');
  const [search, setSearch] = useState('');
  const [showAvailableOnly, setShowAvailableOnly] = useState(false);
  const [cart, setCart] = useState<string[]>([]);

  const filtered = MEDIA_SLOTS.filter((s) => {
    if (filter !== 'all' && s.type !== filter) return false;
    if (showAvailableOnly && !s.available) return false;
    if (search && !s.channel.toLowerCase().includes(search.toLowerCase()) && !s.program.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });

  const cartTotal = cart.reduce((sum, id) => {
    const s = MEDIA_SLOTS.find((m) => m.id === id);
    return sum + (s?.priceValue || 0);
  }, 0);

  const toggleCart = (id: string) => {
    setCart((prev) => prev.includes(id) ? prev.filter((c) => c !== id) : [...prev, id]);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-end justify-between">
        <div>
          <h1 className="text-2xl font-extrabold text-white tracking-tight flex items-center gap-3">
            <Tv size={24} style={{ color: '#8b5cf6' }} />
            Inventário de Mídia
          </h1>
          <p className="text-xs mt-1" style={{ color: 'rgba(255,255,255,0.35)' }}>Espaços comerciais disponíveis nas emissoras parceiras</p>
        </div>
        {cart.length > 0 && (
          <button className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold" style={{ background: 'linear-gradient(135deg, #ffcc00, #ff9d00)', color: '#000' }}>
            <ShoppingCart size={16} />
            Carrinho ({cart.length}) · R$ {cartTotal.toLocaleString()}
          </button>
        )}
      </div>

      {/* Filters */}
      <div className="flex items-center gap-3 flex-wrap">
        <div className="flex gap-1">
          {([['all', 'Todos'], ['tv', 'TV'], ['radio', 'Rádio']] as const).map(([key, label]) => (
            <button key={key} onClick={() => setFilter(key)} className="px-3 py-1.5 rounded-lg text-xs font-semibold transition-all" style={{ background: filter === key ? 'rgba(255,204,0,0.12)' : 'rgba(255,255,255,0.03)', border: filter === key ? '1px solid rgba(255,204,0,0.3)' : '1px solid rgba(255,255,255,0.06)', color: filter === key ? '#ffcc00' : 'rgba(255,255,255,0.4)' }}>
              {label}
            </button>
          ))}
        </div>

        <div className="flex-1 max-w-sm relative">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-white/30" />
          <input
            type="text"
            placeholder="Buscar canal ou programa..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-3 py-2 rounded-lg text-xs outline-none"
            style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)', color: '#fff' }}
          />
        </div>

        <label className="flex items-center gap-2 cursor-pointer">
          <input type="checkbox" checked={showAvailableOnly} onChange={(e) => setShowAvailableOnly(e.target.checked)} className="accent-yellow-500" />
          <span className="text-xs text-white/50">Apenas disponíveis</span>
        </label>
      </div>

      {/* Slots Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {filtered.map((slot) => (
          <div
            key={slot.id}
            className={`rounded-xl p-4 transition-all duration-200 ${cart.includes(slot.id) ? 'ring-2 ring-yellow-500/50' : ''} ${slot.available ? 'hover:scale-[1.02] cursor-pointer' : 'opacity-50'}`}
            style={{
              background: slot.premium ? 'rgba(255,204,0,0.04)' : 'rgba(255,255,255,0.025)',
              border: slot.premium ? '1px solid rgba(255,204,0,0.15)' : '1px solid rgba(255,255,255,0.06)',
            }}
            onClick={() => slot.available && toggleCart(slot.id)}
          >
            <div className="flex items-start justify-between mb-3">
              <div className="flex items-center gap-2">
                <div className="w-9 h-9 rounded-lg flex items-center justify-center" style={{ background: slot.type === 'tv' ? 'rgba(59,130,246,0.12)' : 'rgba(236,72,153,0.12)' }}>
                  {slot.type === 'tv' ? <Tv size={16} className="text-blue-400" /> : <Radio size={16} className="text-pink-400" />}
                </div>
                <div>
                  <p className="text-xs font-bold text-white/90">{slot.channel}</p>
                  <p className="text-[10px] text-white/40">{slot.program}</p>
                </div>
              </div>
              {slot.premium && (
                <span className="text-[9px] px-1.5 py-0.5 rounded font-bold" style={{ background: 'rgba(255,204,0,0.15)', color: '#ffcc00' }}>PREMIUM</span>
              )}
            </div>

            <div className="flex items-center gap-3 text-[10px] text-white/40 mb-3">
              <span className="flex items-center gap-1"><Clock size={10} />{slot.time}</span>
              <span>{slot.duration}</span>
              <span className="flex items-center gap-1"><Eye size={10} />{slot.reach}</span>
            </div>

            <div className="flex items-center justify-between">
              <span className="text-sm font-bold text-white">{slot.price}</span>
              {slot.available ? (
                <span className="text-[10px] font-semibold px-2 py-1 rounded-lg" style={{ background: cart.includes(slot.id) ? 'rgba(255,204,0,0.15)' : 'rgba(16,185,129,0.12)', color: cart.includes(slot.id) ? '#ffcc00' : '#34d399' }}>
                  {cart.includes(slot.id) ? '✓ No Carrinho' : 'Disponível'}
                </span>
              ) : (
                <span className="text-[10px] font-semibold px-2 py-1 rounded-lg" style={{ background: 'rgba(239,68,68,0.12)', color: '#f87171' }}>Vendido</span>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
