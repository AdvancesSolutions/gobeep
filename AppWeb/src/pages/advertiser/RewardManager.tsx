import { Store, ShoppingBag, PlusCircle, TrendingUp, Percent, Package } from 'lucide-react';

/* Sem fonte real de vouchers, estoque e resgates para anunciante ainda.
   Quando existir a tabela de vouchers por anunciante, ligar aqui. Nada fictício é mostrado. */
const SEM = 'Sem dados ainda';

export default function RewardManager() {
  return (
    <div className="p-8 max-w-7xl mx-auto text-white">
      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-8 gap-4">
        <div>
          <h1 className="text-3xl font-black tracking-tight flex items-center gap-3">
            <Store className="text-yellow-500" size={32} />
            Marketplace Beep
          </h1>
          <p className="text-muted-foreground mt-1">Gerencie seu Estoque Digital e acompanhe conversões Offline-para-Online.</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
        <div className="bg-card border border-border rounded-xl p-6">
          <p className="text-sm text-muted-foreground font-medium mb-1">Custo de Aquisição (CAC)</p>
          <h2 className="text-4xl font-black">{SEM}</h2>
        </div>

        <div className="bg-card border border-border rounded-xl p-6">
          <p className="text-sm text-muted-foreground font-medium mb-1 flex items-center gap-2"><ShoppingBag size={16}/> Resgates (Hoje)</p>
          <h2 className="text-4xl font-black">{SEM}</h2>
        </div>

        <div className="bg-card border border-border rounded-xl p-6">
          <p className="text-sm text-muted-foreground font-medium mb-1 flex items-center gap-2"><Package size={16}/> Estoque Digital</p>
          <h2 className="text-4xl font-black">{SEM}</h2>
        </div>

        <div className="bg-card border border-border rounded-xl p-6">
          <p className="text-sm text-muted-foreground font-medium mb-1 flex items-center gap-2"><Percent size={16}/> Taxa de Conversão</p>
          <h2 className="text-4xl font-black">{SEM}</h2>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
        <div className="md:col-span-2 bg-card border border-border rounded-xl p-6">
          <h3 className="font-bold flex items-center gap-2 mb-6">
            <TrendingUp size={18} className="text-yellow-500"/> Volume de Resgates na Semana
          </h3>
          <p className="text-sm text-muted-foreground py-24 text-center">{SEM}</p>
        </div>

        <div className="bg-card border border-border rounded-xl p-6">
          <h3 className="font-bold mb-6">Campanhas Ativas</h3>
          <p className="text-sm text-muted-foreground py-12 text-center">{SEM}</p>
        </div>
      </div>
    </div>
  );
}
