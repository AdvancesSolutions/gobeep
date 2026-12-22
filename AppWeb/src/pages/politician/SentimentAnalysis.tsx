import { Activity } from 'lucide-react';
import SemDados from '../../components/SemDados';

export default function SentimentAnalysis() {
  return (
    <SemDados
      titulo="Sentimento Popular"
      subtitulo="Análise das reações do público durante pronunciamentos"
      icone={Activity}
      cor="#10b981"
      falta="Falta a fonte de reações (comentários ou votos) e a classificação de sentimento no servidor."
    />
  );
}
