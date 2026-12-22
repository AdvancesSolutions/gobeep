import { Megaphone, Target } from 'lucide-react';

/* O simulador anterior era cálculo fictício. Removido: não há ainda motor de campanhas no servidor.
   Para voltar, é preciso: audiência por público (idade, gênero, interesse) e preço por inserção. */
export default function CampaignPlanner() {
  return (
    <div className="flex flex-col gap-6 h-full pb-10">
      <div>
        <h1 className="text-3xl font-bold tracking-tight flex items-center gap-3">
          <Megaphone className="text-primary" /> Planejador de Campanhas
        </h1>
        <p className="text-muted-foreground mt-1">
          Escolha onde e quando anunciar com base na audiência real das emissoras.
        </p>
      </div>

      <div className="bg-card border border-border rounded-xl p-6 shadow-sm">
        <h2 className="text-lg font-bold flex items-center gap-2 mb-2">
          <Target size={20} className="text-blue-500" /> Sem dados ainda
        </h2>
        <p className="text-sm text-muted-foreground">
          Ainda não há dados de público por faixa etária, gênero e interesse, nem tabela de preços por inserção.
          Quando essas fontes estiverem no servidor, o planejador usa os dados reais.
        </p>
      </div>
    </div>
  );
}
