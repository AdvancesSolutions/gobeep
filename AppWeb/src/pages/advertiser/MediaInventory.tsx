import { Tv } from 'lucide-react';
import SemDados from '../../components/SemDados';

export default function MediaInventory() {
  return (
    <SemDados
      titulo="Inventário de Mídia"
      subtitulo="Espaços comerciais disponíveis nas emissoras parceiras"
      icone={Tv}
      cor="#8b5cf6"
      falta="Falta a tabela de espaços comerciais por emissora (horário, preço, disponibilidade) no servidor."
    />
  );
}
