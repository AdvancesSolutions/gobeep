import { DollarSign } from 'lucide-react';
import SemDados from '../../components/SemDados';

export default function Revenue() {
  return (
    <SemDados
      titulo="Receita & Patrocínios"
      subtitulo="Faturamento, metas e contratos de patrocínio"
      icone={DollarSign}
      cor="#10b981"
      falta="Falta o registro de faturamento e de contratos de patrocínio por emissora no servidor."
    />
  );
}
