import { Calendar } from 'lucide-react';
import SemDados from '../../components/SemDados';

export default function ProgramSchedule() {
  return (
    <SemDados
      titulo="Grade de Programação"
      subtitulo="Gerencie a programação semanal da sua emissora"
      icone={Calendar}
      cor="#f59e0b"
      falta="Falta a tabela de programas por emissora (nome, dia, horário). Quando existir, a grade é editada aqui e salva no servidor."
    />
  );
}
