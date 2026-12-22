import { Calendar } from 'lucide-react';
import SemDados from '../../components/SemDados';

export default function PublicAgenda() {
  return (
    <SemDados
      titulo="Agenda Pública"
      subtitulo="Compromissos, sessões e eventos do mandato"
      icone={Calendar}
      cor="#8b5cf6"
      falta="Falta a tabela de compromissos do mandato no servidor (data, local, descrição)."
    />
  );
}
