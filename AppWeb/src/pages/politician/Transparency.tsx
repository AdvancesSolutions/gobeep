import { FileText } from 'lucide-react';
import SemDados from '../../components/SemDados';

export default function Transparency() {
  return (
    <SemDados
      titulo="Prestação de Contas"
      subtitulo="Transparência total: orçamento, projetos e investimentos do mandato"
      icone={FileText}
      cor="#ffcc00"
      falta="Falta o registro de orçamento, projetos e despesas do mandato no servidor."
    />
  );
}
