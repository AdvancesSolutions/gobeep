import React, { useEffect, useMemo, useState } from 'react';

/**
 * Cartola BEETV: jogo de escalar time para a TV (webOS).
 * Dados de jogadores, preços e médias são de EXEMPLO (sem fonte de dados real).
 * Pontuação da rodada é simulada de forma determinística a partir da média de cada jogador.
 */

type Pos = 'GOL' | 'ZAG' | 'MEI' | 'ATA';
type Filter = 'TODOS' | Pos | 'BOLSO';
type Row = 'name' | 'filters' | 'market' | 'bonus' | 'palpite';

export interface CartolaTabProps {
  /** Saldo de pontos do BEETV (localStorage 'beetv_total_points') */
  totalPoints: number;
  /** Soma pontos ao saldo do BEETV */
  onEarnPoints: (amount: number) => void;
  /** Volta para a sidebar (seta esquerda na borda ou Voltar) */
  onExitToSidebar: () => void;
}

interface Player {
  id: string;
  name: string;
  pos: Pos;
  club: string;
  price: number; // C$
  avg: number; // média base de pontos por rodada
}

const PLAYERS: Player[] = [
  { id: 'g1', name: 'Goleiro FLA', pos: 'GOL', club: 'Flamengo', price: 8.5, avg: 5.2 },
  { id: 'g2', name: 'Goleiro PAL', pos: 'GOL', club: 'Palmeiras', price: 7.0, avg: 4.8 },
  { id: 'g3', name: 'Goleiro COR', pos: 'GOL', club: 'Corinthians', price: 5.0, avg: 4.1 },
  { id: 'z1', name: 'Zagueiro BOT', pos: 'ZAG', club: 'Botafogo', price: 6.5, avg: 4.9 },
  { id: 'z2', name: 'Zagueiro SAO', pos: 'ZAG', club: 'São Paulo', price: 4.5, avg: 3.7 },
  { id: 'z3', name: 'Zagueiro FLU', pos: 'ZAG', club: 'Fluminense', price: 9.0, avg: 6.1 },
  { id: 'm1', name: 'Meia INT', pos: 'MEI', club: 'Internacional', price: 8.0, avg: 5.6 },
  { id: 'm2', name: 'Meia GRE', pos: 'MEI', club: 'Grêmio', price: 5.5, avg: 4.2 },
  { id: 'm3', name: 'Meia CAM', pos: 'MEI', club: 'Atlético-MG', price: 4.0, avg: 3.5 },
  { id: 'a1', name: 'Atacante VAS', pos: 'ATA', club: 'Vasco', price: 10.0, avg: 6.8 },
  { id: 'a2', name: 'Atacante CRU', pos: 'ATA', club: 'Cruzeiro', price: 6.0, avg: 4.6 },
  { id: 'a3', name: 'Atacante BAH', pos: 'ATA', club: 'Bahia', price: 4.8, avg: 3.9 },
  { id: 'a4', name: 'Atacante SAN', pos: 'ATA', club: 'Santos', price: 3.5, avg: 3.1 },
  { id: 'm4', name: 'Meia FOR', pos: 'MEI', club: 'Fortaleza', price: 4.5, avg: 3.6 },
];

const BUDGET = 100;
const MAX_SQUAD = 5;
const CAPTAIN_MULT = 1.5;
const PALPITE_BONUS = 5;
const CHEAP_LIMIT = 5;
const ROUND_ID = 'R1';

const FILTERS: { id: Filter; label: string }[] = [
  { id: 'TODOS', label: 'TODOS' },
  { id: 'GOL', label: 'GOL' },
  { id: 'ZAG', label: 'ZAG' },
  { id: 'MEI', label: 'MEI' },
  { id: 'ATA', label: 'ATA' },
  { id: 'BOLSO', label: 'CABE NO BOLSO' },
];

const PALPITE_MATCH = 'Flamengo x Palmeiras';
const PALPITE_OPTIONS = ['Flamengo vence', 'Empate', 'Palmeiras vence'];

// Liga de amigos: exemplo para ilustrar o ranking
const FRIENDS: { name: string; points: number }[] = [
  { name: 'Ana', points: 52.3 },
  { name: 'Bruno', points: 61.0 },
  { name: 'Carla', points: 44.8 },
  { name: 'Diego', points: 39.5 },
  { name: 'Elisa', points: 70.2 },
];

const KEYS = {
  team: 'beetv_cartola_team',
  squad: 'beetv_cartola_squad',
  captain: 'beetv_cartola_captain',
  bonus: 'beetv_cartola_bonus',
  palpite: 'beetv_cartola_palpite',
  collected: 'beetv_cartola_collected',
} as const;

interface BonusState { pending: number; applied: number }
interface PalpiteState { round: string; choice: number | null }

const GOLD = '#FFCC00';
const BG = '#0b0b0c';
const CARD = '#17171a';
const LINE = '#2a2a2e';
const MUTED = '#9a9a9a';

function readJSON<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeJSON(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* armazenamento cheio ou indisponível: segue sem persistir */
  }
}

/** Pontuação simulada da rodada: determinística por jogador, a partir da média base. */
function roundScore(p: Player): number {
  let h = 0;
  const seed = `${ROUND_ID}:${p.id}`;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
  const factor = 0.5 + ((h % 100) / 100) * 1.2;
  return Math.round(p.avg * factor * 10) / 10;
}

const focusBox = (active: boolean): React.CSSProperties => ({
  border: `3px solid ${active ? GOLD : LINE}`,
  background: active ? 'rgba(255,204,0,0.14)' : CARD,
  boxShadow: active ? '0 0 0 2px rgba(255,204,0,0.35)' : 'none',
  color: active ? GOLD : '#fff',
});

export const CartolaTab: React.FC<CartolaTabProps> = ({ totalPoints, onEarnPoints, onExitToSidebar }) => {
  const [teamName, setTeamName] = useState<string>(() => readJSON<string>(KEYS.team, 'Meu Time'));
  const [squad, setSquad] = useState<string[]>(() => readJSON<string[]>(KEYS.squad, []));
  const [captain, setCaptain] = useState<string | null>(() => readJSON<string | null>(KEYS.captain, null));
  const [bonus, setBonus] = useState<BonusState>(() => readJSON<BonusState>(KEYS.bonus, { pending: 0, applied: 0 }));
  const [palpite, setPalpite] = useState<PalpiteState>(() =>
    readJSON<PalpiteState>(KEYS.palpite, { round: ROUND_ID, choice: null }),
  );
  const [collectedRound, setCollectedRound] = useState<string | null>(() =>
    readJSON<string | null>(KEYS.collected, null),
  );

  const [row, setRow] = useState<Row>('market');
  const [filterIdx, setFilterIdx] = useState(0);
  const [marketIdx, setMarketIdx] = useState(0);
  const [marketCol, setMarketCol] = useState(0); // 0 = escalar/remover, 1 = capitão
  const [bonusIdx, setBonusIdx] = useState(0); // 0 = coletar, 1 = palpite
  const [palpiteIdx, setPalpiteIdx] = useState(0);
  const [message, setMessage] = useState('');

  const filter = FILTERS[filterIdx].id;

  const market = useMemo(() => {
    return PLAYERS.filter((p) => {
      if (filter === 'TODOS') return true;
      if (filter === 'BOLSO') return p.price <= CHEAP_LIMIT;
      return p.pos === filter;
    });
  }, [filter]);

  const squadPlayers = useMemo(() => PLAYERS.filter((p) => squad.includes(p.id)), [squad]);
  const spent = squadPlayers.reduce((s, p) => s + p.price, 0);
  const remaining = BUDGET + bonus.applied - spent;
  const palpiteDone = palpite.round === ROUND_ID && palpite.choice !== null;
  const collectedThisRound = collectedRound === ROUND_ID;

  const squadScore = useMemo(() => {
    const total = squadPlayers.reduce((s, p) => s + roundScore(p) * (p.id === captain ? CAPTAIN_MULT : 1), 0);
    return Math.round(total * 10) / 10;
  }, [squadPlayers, captain]);

  const liveTeamScore = Math.round((squadScore + totalPoints * 0.1) * 10) / 10;

  const ranking = useMemo(() => {
    const rows = [...FRIENDS, { name: `${teamName} (você)`, points: squadScore }];
    return rows.sort((a, b) => b.points - a.points);
  }, [teamName, squadScore]);

  // Persistência
  useEffect(() => writeJSON(KEYS.team, teamName), [teamName]);
  useEffect(() => writeJSON(KEYS.squad, squad), [squad]);
  useEffect(() => writeJSON(KEYS.captain, captain), [captain]);
  useEffect(() => writeJSON(KEYS.bonus, bonus), [bonus]);
  useEffect(() => writeJSON(KEYS.palpite, palpite), [palpite]);
  useEffect(() => writeJSON(KEYS.collected, collectedRound), [collectedRound]);

  // Mantém o cursor dentro da lista ao trocar filtro
  useEffect(() => {
    setMarketIdx(0);
  }, [filter]);

  const flash = (text: string) => {
    setMessage(text);
    window.setTimeout(() => setMessage(''), 2500);
  };

  const toggleSquad = (p: Player) => {
    if (squad.includes(p.id)) {
      setSquad((prev) => prev.filter((id) => id !== p.id));
      if (captain === p.id) setCaptain(null);
      flash(`${p.name} removido do elenco`);
      return;
    }
    if (squad.length >= MAX_SQUAD) {
      flash(`Elenco cheio: máximo de ${MAX_SQUAD} jogadores`);
      return;
    }
    // Bônus do palpite entra como cartoletas extras na próxima escalação
    const available = remaining + bonus.pending;
    if (p.price > available) {
      flash('Sem cartoletas suficientes');
      return;
    }
    setSquad((prev) => [...prev, p.id]);
    if (bonus.pending > 0) {
      setBonus({ pending: 0, applied: bonus.applied + bonus.pending });
      flash(`+C$ ${bonus.pending.toFixed(1)} do palpite aplicados`);
    }
  };

  const setCaptainFor = (p: Player) => {
    if (!squad.includes(p.id)) {
      flash('Escale o jogador antes de torná-lo capitão');
      return;
    }
    setCaptain((prev) => (prev === p.id ? null : p.id));
  };

  const collectBonus = () => {
    if (collectedThisRound) {
      flash('Bônus desta rodada já coletado');
      return;
    }
    if (squad.length === 0) {
      flash('Escale jogadores antes de coletar');
      return;
    }
    const amount = Math.round(squadScore);
    onEarnPoints(amount);
    setCollectedRound(ROUND_ID);
    flash(`+${amount} pontos adicionados ao BEETV`);
  };

  const choosePalpite = (index: number) => {
    if (palpiteDone) {
      flash('Palpite desta rodada já feito');
      return;
    }
    setPalpite({ round: ROUND_ID, choice: index });
    setBonus((b) => ({ ...b, pending: PALPITE_BONUS }));
    flash(`Palpite registrado: +C$ ${PALPITE_BONUS.toFixed(1)} na próxima escalação`);
  };

  // Teclado / controle remoto LG (setas, OK, Voltar 461) e Magic Remote (hover/click)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const active = document.activeElement as HTMLElement | null;
      const inInput = !!active && active.tagName === 'INPUT';
      const key = e.key;
      const code = e.keyCode;
      const isBack = key === 'Escape' || code === 461 || code === 4 || code === 10009;

      if (inInput) {
        if (key === 'Enter' || key === 'ArrowDown' || key === 'ArrowUp' || isBack) {
          e.preventDefault();
          active?.blur();
          if (isBack) return;
          setRow(key === 'ArrowUp' ? 'name' : 'filters');
        }
        return;
      }

      const isLeft = key === 'ArrowLeft' || code === 37;
      const isRight = key === 'ArrowRight' || code === 39;
      const isUp = key === 'ArrowUp' || code === 38;
      const isDown = key === 'ArrowDown' || code === 40;
      const isOk = key === 'Enter' || code === 13;

      if (isBack) {
        e.preventDefault();
        if (row === 'palpite') {
          setRow('bonus');
          return;
        }
        onExitToSidebar();
        return;
      }
      if (!(isLeft || isRight || isUp || isDown || isOk)) return;
      e.preventDefault();

      switch (row) {
        case 'name': {
          if (isDown) setRow('filters');
          else if (isOk) document.getElementById('cartola-team-name')?.focus();
          break;
        }
        case 'filters': {
          if (isLeft) {
            if (filterIdx === 0) onExitToSidebar();
            else setFilterIdx((i) => i - 1);
          } else if (isRight) setFilterIdx((i) => Math.min(FILTERS.length - 1, i + 1));
          else if (isUp) setRow('name');
          else if (isDown) setRow('market');
          else if (isOk) setMarketIdx(0);
          break;
        }
        case 'market': {
          const current = market[marketIdx];
          if (isUp) {
            if (marketIdx === 0) setRow('filters');
            else setMarketIdx((i) => i - 1);
          } else if (isDown) {
            if (marketIdx < market.length - 1) setMarketIdx((i) => i + 1);
            else setRow('bonus');
          } else if (isLeft) {
            if (marketCol === 1) setMarketCol(0);
            else onExitToSidebar();
          } else if (isRight) {
            setMarketCol(1);
          } else if (isOk && current) {
            if (marketCol === 0) toggleSquad(current);
            else setCaptainFor(current);
          }
          break;
        }
        case 'bonus': {
          if (isUp) setRow('market');
          else if (isLeft) {
            if (bonusIdx === 1) setBonusIdx(0);
            else onExitToSidebar();
          } else if (isRight) setBonusIdx(1);
          else if (isOk) {
            if (bonusIdx === 0) collectBonus();
            else if (palpiteDone) flash('Palpite desta rodada já feito');
            else {
              setPalpiteIdx(0);
              setRow('palpite');
            }
          }
          break;
        }
        case 'palpite': {
          if (isUp) setPalpiteIdx((i) => Math.max(0, i - 1));
          else if (isDown) setPalpiteIdx((i) => Math.min(PALPITE_OPTIONS.length - 1, i + 1));
          else if (isOk) {
            choosePalpite(palpiteIdx);
            setRow('bonus');
          }
          break;
        }
      }
    };

    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [row, filterIdx, marketIdx, marketCol, bonusIdx, palpiteIdx, market, squad, captain, bonus, palpite, collectedRound, remaining, squadScore, totalPoints]);

  // Janela de 8 itens do mercado, centrada no cursor
  const windowStart = Math.max(0, Math.min(marketIdx - 4, market.length - 8));
  const visibleMarket = market.slice(windowStart, windowStart + 8);

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background: BG,
        color: '#fff',
        padding: '40px 60px',
        fontFamily: 'inherit',
        display: 'flex',
        flexDirection: 'column',
        gap: 20,
        zIndex: 60,
        overflow: 'hidden',
      }}
    >
      {/* Cabeçalho */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <div style={{ color: GOLD, fontSize: 40, fontWeight: 900 }}>Cartola BEETV</div>
          <div style={{ color: MUTED, fontSize: 18 }}>Dados de exemplo · rodada {ROUND_ID.slice(1)}</div>
        </div>
        <div style={{ textAlign: 'right' }}>
          <div style={{ color: GOLD, fontSize: 28, fontWeight: 800 }}>Pontos BEETV: {Math.round(totalPoints)}</div>
          <div style={{ color: MUTED, fontSize: 18 }}>Voltar ou ◀ na borda: menu</div>
        </div>
      </div>

      {/* Nome do time */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
        <div
          onMouseEnter={() => setRow('name')}
          style={{ ...focusBox(row === 'name'), padding: '10px 16px', borderRadius: 12, display: 'flex', gap: 12, alignItems: 'center' }}
        >
          <span style={{ color: MUTED, fontSize: 18 }}>Time:</span>
          <input
            id="cartola-team-name"
            value={teamName}
            maxLength={20}
            onChange={(e) => setTeamName(e.target.value)}
            onFocus={() => setRow('name')}
            style={{
              background: 'transparent',
              border: 'none',
              outline: 'none',
              color: '#fff',
              fontSize: 26,
              fontWeight: 800,
              width: 320,
            }}
          />
        </div>
        <div style={{ color: MUTED, fontSize: 20 }}>
          Cartoletas: <span style={{ color: '#fff', fontWeight: 800 }}>C$ {remaining.toFixed(1)}</span>
          {bonus.pending > 0 && <span style={{ color: GOLD }}> (+C$ {bonus.pending.toFixed(1)} pendente)</span>}
        </div>
        <div style={{ color: MUTED, fontSize: 20 }}>
          Elenco: <span style={{ color: '#fff', fontWeight: 800 }}>{squad.length}/{MAX_SQUAD}</span>
        </div>
        <div style={{ color: MUTED, fontSize: 20 }}>
          Pontuação da rodada: <span style={{ color: GOLD, fontWeight: 800 }}>{liveTeamScore.toFixed(1)}</span>
        </div>
      </div>

      {/* Filtros */}
      <div style={{ display: 'flex', gap: 12 }}>
        {FILTERS.map((f, i) => {
          const active = row === 'filters' && filterIdx === i;
          const selected = filterIdx === i;
          return (
            <div
              key={f.id}
              onMouseEnter={() => { setRow('filters'); setFilterIdx(i); }}
              onClick={() => { setFilterIdx(i); setMarketIdx(0); }}
              style={{
                ...focusBox(active || selected),
                padding: '10px 18px',
                borderRadius: 12,
                fontSize: 20,
                fontWeight: 800,
                cursor: 'pointer',
              }}
            >
              {f.label}
            </div>
          );
        })}
      </div>

      <div style={{ display: 'flex', gap: 28, flex: 1, minHeight: 0 }}>
        {/* Mercado */}
        <div style={{ flex: 1.4, display: 'flex', flexDirection: 'column', gap: 10, minHeight: 0 }}>
          <div style={{ color: MUTED, fontSize: 18 }}>
            Mercado ({market.length}) · OK: escalar/remover · ▶ + OK: capitão (1.5x)
          </div>
          {visibleMarket.map((p, i) => {
            const idx = windowStart + i;
            const cursor = row === 'market' && idx === marketIdx;
            const inSquad = squad.includes(p.id);
            const isCap = captain === p.id;
            return (
              <div
                key={p.id}
                onMouseEnter={() => { setRow('market'); setMarketIdx(idx); }}
                style={{
                  ...focusBox(cursor),
                  borderRadius: 14,
                  padding: '12px 18px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 16,
                  fontSize: 22,
                }}
              >
                <span style={{ width: 60, fontWeight: 900, color: GOLD }}>{p.pos}</span>
                <span style={{ flex: 1, fontWeight: 700 }}>
                  {p.name} <span style={{ color: MUTED, fontWeight: 500 }}>· {p.club}</span>
                </span>
                <span style={{ width: 150, color: MUTED }}>Média {p.avg.toFixed(1)}</span>
                <span style={{ width: 130, fontWeight: 800 }}>C$ {p.price.toFixed(1)}</span>
                <span
                  onClick={() => { setMarketIdx(idx); setMarketCol(0); toggleSquad(p); }}
                  style={{
                    ...focusBox(cursor && marketCol === 0),
                    padding: '6px 14px',
                    borderRadius: 10,
                    fontWeight: 800,
                    fontSize: 18,
                    width: 130,
                    textAlign: 'center',
                    cursor: 'pointer',
                  }}
                >
                  {inSquad ? 'Remover' : 'Escalar'}
                </span>
                <span
                  onClick={() => { setMarketIdx(idx); setMarketCol(1); setCaptainFor(p); }}
                  style={{
                    ...focusBox(cursor && marketCol === 1),
                    padding: '6px 14px',
                    borderRadius: 10,
                    fontWeight: 800,
                    fontSize: 18,
                    width: 130,
                    textAlign: 'center',
                    cursor: 'pointer',
                    color: isCap ? GOLD : '#fff',
                  }}
                >
                  {isCap ? '★ Capitão' : 'Capitão'}
                </span>
              </div>
            );
          })}
        </div>

        {/* Painel direito */}
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 18, minHeight: 0 }}>
          {/* Elenco */}
          <div style={{ ...focusBox(false), borderRadius: 14, padding: 16 }}>
            <div style={{ color: GOLD, fontWeight: 900, fontSize: 22, marginBottom: 8 }}>Meu elenco</div>
            {squadPlayers.length === 0 && <div style={{ color: MUTED, fontSize: 18 }}>Nenhum jogador escalado</div>}
            {squadPlayers.map((p) => (
              <div key={p.id} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 19, padding: '4px 0' }}>
                <span>
                  {p.id === captain ? '★ ' : ''}
                  {p.name}
                </span>
                <span style={{ color: MUTED }}>{roundScore(p).toFixed(1)}</span>
              </div>
            ))}
          </div>

          {/* Bônus e palpite */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ display: 'flex', gap: 12 }}>
              <div
                onMouseEnter={() => { setRow('bonus'); setBonusIdx(0); }}
                onClick={collectBonus}
                style={{
                  ...focusBox(row === 'bonus' && bonusIdx === 0),
                  flex: 1,
                  borderRadius: 14,
                  padding: '14px 16px',
                  fontSize: 20,
                  fontWeight: 800,
                  textAlign: 'center',
                  cursor: 'pointer',
                  opacity: collectedThisRound ? 0.5 : 1,
                }}
              >
                {collectedThisRound ? 'Bônus coletado' : 'Coletar Bônus da Rodada'}
              </div>
              <div
                onMouseEnter={() => { setRow('bonus'); setBonusIdx(1); }}
                onClick={() => {
                  if (palpiteDone) flash('Palpite desta rodada já feito');
                  else { setPalpiteIdx(0); setRow('palpite'); }
                }}
                style={{
                  ...focusBox(row === 'bonus' && bonusIdx === 1),
                  flex: 1,
                  borderRadius: 14,
                  padding: '14px 16px',
                  fontSize: 20,
                  fontWeight: 800,
                  textAlign: 'center',
                  cursor: 'pointer',
                }}
              >
                {palpiteDone ? 'Palpite feito' : 'Palpite Relâmpago'}
              </div>
            </div>

            {row === 'palpite' && (
              <div style={{ ...focusBox(true), borderRadius: 14, padding: 16 }}>
                <div style={{ fontSize: 20, fontWeight: 800, marginBottom: 8 }}>{PALPITE_MATCH}</div>
                {PALPITE_OPTIONS.map((opt, i) => (
                  <div
                    key={opt}
                    onMouseEnter={() => setPalpiteIdx(i)}
                    onClick={() => { choosePalpite(i); setRow('bonus'); }}
                    style={{
                      ...focusBox(palpiteIdx === i),
                      borderRadius: 10,
                      padding: '10px 14px',
                      marginBottom: 8,
                      fontSize: 19,
                      cursor: 'pointer',
                    }}
                  >
                    {opt}
                  </div>
                ))}
                <div style={{ color: MUTED, fontSize: 16 }}>
                  Acertar dá +C$ {PALPITE_BONUS.toFixed(1)} na próxima escalação. Voltar cancela.
                </div>
              </div>
            )}
          </div>

          {/* Ranking */}
          <div style={{ ...focusBox(false), borderRadius: 14, padding: 16, flex: 1, minHeight: 0, overflow: 'hidden' }}>
            <div style={{ color: GOLD, fontWeight: 900, fontSize: 22, marginBottom: 8 }}>Liga de Amigos (exemplo)</div>
            {ranking.map((r, i) => {
              const isMe = r.name.endsWith('(você)');
              return (
                <div
                  key={r.name}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    fontSize: 19,
                    padding: '4px 8px',
                    borderRadius: 8,
                    color: isMe ? GOLD : '#fff',
                    background: isMe ? 'rgba(255,204,0,0.12)' : 'transparent',
                    fontWeight: isMe ? 800 : 500,
                  }}
                >
                  <span>{i + 1}. {r.name}</span>
                  <span>{r.points.toFixed(1)}</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Mensagem */}
      <div style={{ minHeight: 28, color: GOLD, fontSize: 20, fontWeight: 700 }}>{message}</div>
    </div>
  );
};

export default CartolaTab;
