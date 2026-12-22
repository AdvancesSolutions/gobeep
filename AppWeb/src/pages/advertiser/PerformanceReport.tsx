import { BarChart3 } from 'lucide-react';
import SemDados from '../../components/SemDados';

export default function PerformanceReport() {
  return (
    <SemDados
      titulo="Relatórios de Performance"
      subtitulo="Métricas consolidadas de todas as campanhas"
      icone={BarChart3}
      cor="#3b82f6"
      falta="Falta o registro de impressões, cliques e conversões por campanha. Campanhas ainda não existem no servidor."
    />
  );
}
