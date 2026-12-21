import React, { useEffect } from 'react';
import TVApp from './TVApp';
import { normalizeKey } from '../../lib/tvRemote';

export const TVClient: React.FC = () => {
  useEffect(() => {
    // Bloqueia a saída nativa em todas as marcas:
    //  - LG webOS      keyCode 461 ("GoBack")
    //  - Samsung Tizen keyCode 10009 ("Return") / 10182 ("Exit")
    //  - Android TV    keyCode 4  ("Back")
    // O botão Voltar é tratado pela própria UI (minimiza o player / fecha
    // overlays), então o sistema não deve encerrar o app.
    // IMPORTANTE: usamos apenas preventDefault (e NÃO stopPropagation) para
    // que o evento continue chegando aos handlers da própria UI (player,
    // home, liberação de som). stopPropagation aqui engolia o Voltar da TV
    // antes que o app pudesse reagir a ele.
    const forceBlockExit = (e: KeyboardEvent) => {
      const key = normalizeKey(e);
      if (key === 'back' || key === 'exit') {
        e.preventDefault();
      }
    };
    window.addEventListener('keydown', forceBlockExit, true);
    window.addEventListener('keyup', forceBlockExit, true);
    return () => {
      window.removeEventListener('keydown', forceBlockExit, true);
      window.removeEventListener('keyup', forceBlockExit, true);
    };
  }, []);

  return <TVApp />;
};

export default TVClient;
