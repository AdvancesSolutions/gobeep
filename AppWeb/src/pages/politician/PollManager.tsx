import { BarChart3 } from 'lucide-react';
import SemDados from '../../components/SemDados';

export default function PollManager() {
  return (
    <SemDados
      titulo="Termômetro de Debate"
      subtitulo="Intenção de voto em tempo real durante o debate"
      icone={BarChart3}
      cor="#3b82f6"
      falta="Falta a coleta de votos da enquete no servidor. Sem ela, nenhum percentual é exibido."
    />
  );
}
