import React, { useEffect, useMemo, useRef, useState } from 'react';
import { View, Text, TextInput, ScrollView, TouchableOpacity, Alert } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { usePoints } from '../contexts/PointsContext';
import { PageHeader } from '../components/PageHeader';
import { SummaryBar } from '../components/cartola/SummaryBar';
import { PitchView } from '../components/cartola/PitchView';
import { MarketRow } from '../components/cartola/MarketRow';
import { Toast } from '../components/cartola/Toast';
import {
  CAPTAIN_MULT,
  CHEAP_LIMIT,
  DEFAULT_FORMATION,
  FORMATIONS,
  FRIENDS,
  MAX_SQUAD,
  PALPITE_BONUS,
  PALPITE_MATCH,
  PALPITE_OPTIONS,
  PLAYERS,
  PLAYERS_BY_ID,
  POS_NAME,
  Formation,
  Player,
  Pos,
  friendRoundScore,
  getFormation,
  nextPrice,
  playerRoundScore,
  round1,
} from '../constants/cartola';

type Tab = 'time' | 'mercado' | 'liga';
type Filter = 'TODOS' | Pos | 'BOLSO';

const TABS: { id: Tab; label: string }[] = [
  { id: 'time', label: 'Meu time' },
  { id: 'mercado', label: 'Mercado' },
  { id: 'liga', label: 'Liga' },
];

const FILTERS: { id: Filter; label: string }[] = [
  { id: 'TODOS', label: 'Todos' },
  { id: 'GOL', label: 'Goleiro' },
  { id: 'ZAG', label: 'Zagueiro' },
  { id: 'MEI', label: 'Meia' },
  { id: 'ATA', label: 'Atacante' },
  { id: 'BOLSO', label: 'Cabe no bolso' },
];

const KEYS = {
  team: 'beetv_cartola_team',
  squad: 'beetv_cartola_squad',
  captain: 'beetv_cartola_captain',
  formation: 'beetv_cartola_formation',
  round: 'beetv_cartola_round',
  prices: 'beetv_cartola_prices',
  palpite: 'beetv_cartola_palpite',
  collected: 'beetv_cartola_collected',
  history: 'beetv_cartola_history',
} as const;

interface PalpiteState { round: number; choice: number | null }
interface RoundHistory { round: number; points: number }

export default function CartolaScreen() {
  const { totalPoints: balance, addPoints, removePoints } = usePoints();
  const insets = useSafeAreaInsets();

  const [loaded, setLoaded] = useState(false);
  const [tab, setTab] = useState<Tab>('time');
  const [teamName, setTeamName] = useState('Meu Time');
  const [round, setRound] = useState(1);
  const [squad, setSquad] = useState<string[]>([]);
  const [captain, setCaptain] = useState<string | null>(null);
  const [formationId, setFormationId] = useState<string>(DEFAULT_FORMATION);
  const [prices, setPrices] = useState<Record<string, number>>({});
  const [palpite, setPalpite] = useState<PalpiteState>({ round: 1, choice: null });
  const [collectedRound, setCollectedRound] = useState<number | null>(null);
  const [history, setHistory] = useState<RoundHistory[]>([]);
  const [filter, setFilter] = useState<Filter>('TODOS');
  const [message, setMessage] = useState('');
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const formation = getFormation(formationId);
  const priceOf = (p: Player) => prices[p.id] ?? p.price;

  // Carrega o estado salvo (mesmas chaves das versões anteriores)
  useEffect(() => {
    (async () => {
      try {
        const entries = await AsyncStorage.multiGet(Object.values(KEYS));
        const map: Record<string, string | null> = {};
        entries.forEach(([k, v]) => { map[k] = v; });
        const parse = <T,>(key: string, fallback: T): T => {
          const raw = map[key];
          if (!raw) return fallback;
          try { return JSON.parse(raw) as T; } catch { return fallback; }
        };
        setTeamName(parse<string>(KEYS.team, 'Meu Time'));
        setRound(parse<number>(KEYS.round, 1));
        setSquad(parse<string[]>(KEYS.squad, []));
        setCaptain(parse<string | null>(KEYS.captain, null));
        setFormationId(parse<string>(KEYS.formation, DEFAULT_FORMATION));
        setPrices(parse<Record<string, number>>(KEYS.prices, {}));
        setPalpite(parse<PalpiteState>(KEYS.palpite, { round: 1, choice: null }));
        setCollectedRound(parse<number | null>(KEYS.collected, null));
        setHistory(parse<RoundHistory[]>(KEYS.history, []));
      } finally {
        setLoaded(true);
      }
    })();
  }, []);

  // Salva depois de carregar, para não sobrescrever o estado salvo
  useEffect(() => {
    if (!loaded) return;
    AsyncStorage.multiSet([
      [KEYS.team, JSON.stringify(teamName)],
      [KEYS.round, JSON.stringify(round)],
      [KEYS.squad, JSON.stringify(squad)],
      [KEYS.captain, JSON.stringify(captain)],
      [KEYS.formation, JSON.stringify(formationId)],
      [KEYS.prices, JSON.stringify(prices)],
      [KEYS.palpite, JSON.stringify(palpite)],
      [KEYS.collected, JSON.stringify(collectedRound)],
      [KEYS.history, JSON.stringify(history)],
    ]).catch(() => {});
  }, [loaded, teamName, round, squad, captain, formationId, prices, palpite, collectedRound, history]);

  // Limpa o timer do toast ao sair da tela
  useEffect(() => () => { if (toastTimer.current) clearTimeout(toastTimer.current); }, []);

  const flash = (text: string) => {
    setMessage(text);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setMessage(''), 2500);
  };

  // Pontuação de cada jogador na rodada atual, calculada uma vez por rodada
  const roundScores = useMemo(() => {
    const m = new Map<string, number>();
    PLAYERS.forEach((p) => m.set(p.id, playerRoundScore(p, round)));
    return m;
  }, [round]);

  const squadPlayers = useMemo(
    () => squad.map((id) => PLAYERS_BY_ID.get(id)).filter((p): p is Player => !!p),
    [squad],
  );
  const owned = useMemo(() => new Set(squad), [squad]);

  const countByPos = useMemo(() => {
    const c: Record<Pos, number> = { GOL: 0, ZAG: 0, MEI: 0, ATA: 0 };
    squadPlayers.forEach((p) => { c[p.pos] += 1; });
    return c;
  }, [squadPlayers]);

  const market = useMemo(() => PLAYERS.filter((p) => {
    if (filter === 'TODOS') return true;
    if (filter === 'BOLSO') return priceOf(p) <= CHEAP_LIMIT;
    return p.pos === filter;
  }), [filter, prices]);

  const inPlayers = squadPlayers.reduce((s, p) => s + priceOf(p), 0);

  const squadScore = useMemo(() => {
    const total = squadPlayers.reduce(
      (s, p) => s + (roundScores.get(p.id) ?? 0) * (p.id === captain ? CAPTAIN_MULT : 1),
      0,
    );
    return round1(total);
  }, [squadPlayers, captain, roundScores]);

  const teamTotal = round1(history.reduce((s, h) => s + h.points, 0));
  const palpiteDone = palpite.round === round && palpite.choice !== null;
  const collectedThisRound = collectedRound === round;

  const ranking = useMemo(() => {
    const friendTotal = (name: string) => {
      let t = 0;
      for (let r = 1; r < round; r++) t += friendRoundScore(name, r);
      return round1(t);
    };
    const rows = [
      ...FRIENDS.map((name) => ({ name, points: friendTotal(name) })),
      { name: `${teamName} (você)`, points: teamTotal },
    ];
    return rows.sort((a, b) => b.points - a.points);
  }, [teamName, teamTotal, round]);

  // Ações (mesmas regras de antes; saldo e extrato ficam na carteira)
  const trade = (p: Player) => {
    if (owned.has(p.id)) {
      const sale = priceOf(p);
      setSquad((prev) => prev.filter((id) => id !== p.id));
      if (captain === p.id) setCaptain(null);
      addPoints(sale, `Cartola: venda ${p.name}`);
      flash(`${p.name} vendido por ${sale} Bips`);
      return;
    }
    if (squad.length >= MAX_SQUAD) return flash(`Elenco cheio: máximo de ${MAX_SQUAD} jogadores`);
    if (countByPos[p.pos] >= formation.slots[p.pos]) {
      return flash(`A formação ${formation.label} não tem vaga de ${POS_NAME[p.pos].toLowerCase()}`);
    }
    const price = priceOf(p);
    if (price > balance) return flash('Saldo insuficiente de Bips');
    removePoints(price, `Cartola: compra ${p.name}`);
    setSquad((prev) => [...prev, p.id]);
    flash(`${p.name} comprado por ${price} Bips`);
  };

  const toggleCaptain = (p: Player) => {
    if (!owned.has(p.id)) return flash('Escale o jogador antes de torná-lo capitão');
    setCaptain((prev) => (prev === p.id ? null : p.id));
  };

  const changeFormation = (f: Formation) => {
    if (f.id === formationId) return;
    const overflow = (['GOL', 'ZAG', 'MEI', 'ATA'] as Pos[]).filter((pos) => countByPos[pos] > f.slots[pos]);
    if (overflow.length > 0) {
      return flash(`Venda antes: ${overflow.map((pos) => POS_NAME[pos].toLowerCase()).join(', ')} acima da formação ${f.label}`);
    }
    setFormationId(f.id);
    flash(`Formação ${f.label} escolhida`);
  };

  const collectBonus = () => {
    if (collectedThisRound) return flash('Bônus desta rodada já coletado');
    if (squad.length === 0) return flash('Escale jogadores antes de coletar');
    // 1 ponto do Cartola = 1 Bip creditado na carteira
    const amount = Math.round(squadScore);
    addPoints(amount, `Cartola: bônus da rodada ${round}`);
    setCollectedRound(round);
    flash(`+${amount} Bips creditados na carteira`);
  };

  const choosePalpite = (index: number) => {
    if (palpiteDone) return flash('Palpite desta rodada já feito');
    setPalpite({ round, choice: index });
    addPoints(PALPITE_BONUS, `Cartola: palpite da rodada ${round}`);
    flash(`Palpite registrado: +${PALPITE_BONUS} Bips`);
  };

  const doCloseRound = () => {
    setHistory((h) => [...h, { round, points: squadScore }]);
    const nextPrices: Record<string, number> = { ...prices };
    PLAYERS.forEach((p) => { nextPrices[p.id] = nextPrice(priceOf(p), p, round); });
    setPrices(nextPrices);
    setRound((r) => r + 1);
    flash(`Rodada ${round} encerrada: ${squadScore.toFixed(1)} pts`);
  };

  const closeRound = () => {
    Alert.alert(
      `Encerrar rodada ${round}?`,
      'A pontuação entra no histórico e os preços são atualizados. Seu elenco continua para a próxima rodada.',
      [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Encerrar', style: 'destructive', onPress: doCloseRound },
      ],
    );
  };

  const openMarketFor = (pos: Pos) => {
    setFilter(pos);
    setTab('mercado');
  };

  return (
    <View className="flex-1 bg-background">
      <PageHeader title="Cartola" subtitle={`Rodada ${round}`} />

      {/* Abas */}
      <View className="flex-row mx-4 mb-3 bg-card border border-border rounded-2xl p-1">
        {TABS.map((t) => {
          const active = tab === t.id;
          return (
            <TouchableOpacity
              key={t.id}
              onPress={() => setTab(t.id)}
              className={`flex-1 py-2.5 rounded-xl items-center ${active ? 'bg-primary' : ''}`}
            >
              <Text className={`font-bold text-sm ${active ? 'text-primary-foreground' : 'text-foreground'}`}>{t.label}</Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: insets.bottom + 140 }} showsVerticalScrollIndicator={false}>
        <SummaryBar balance={balance} inPlayers={Math.round(inPlayers)} roundPts={squadScore} />

        {tab === 'time' && (
          <>
            <View className="bg-card border border-border rounded-2xl p-3 mb-4">
              <Text className="text-muted-foreground text-xs mb-1">Nome do time</Text>
              <TextInput
                value={teamName}
                onChangeText={setTeamName}
                maxLength={20}
                className="text-foreground text-base font-bold py-1"
                placeholderTextColor="#888"
              />
            </View>

            <Text className="text-foreground font-bold text-base mb-2">Formação (zag · meio · atac.)</Text>
            <View className="flex-row gap-2 mb-3">
              {FORMATIONS.map((f) => {
                const active = f.id === formationId;
                return (
                  <TouchableOpacity
                    key={f.id}
                    onPress={() => changeFormation(f)}
                    className={`flex-1 py-2 rounded-xl border items-center ${active ? 'bg-primary border-primary' : 'bg-card border-border'}`}
                  >
                    <Text className={`font-bold ${active ? 'text-primary-foreground' : 'text-foreground'}`}>{f.label}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <PitchView
              formation={formation}
              players={squadPlayers}
              captainId={captain}
              round={round}
              onPlayerPress={toggleCaptain}
              onEmptyPress={openMarketFor}
            />

            <Text className="text-muted-foreground text-xs mb-2">
              Toque num jogador para marcar o capitão (1.5x). Toque em “+” para escolher alguém do mercado.
            </Text>
            {squadPlayers.map((p) => (
              <MarketRow
                key={p.id}
                player={p}
                price={priceOf(p)}
                diff={round1(priceOf(p) - p.price)}
                owned
                isCaptain={captain === p.id}
                onTrade={() => trade(p)}
                onCaptain={() => toggleCaptain(p)}
              />
            ))}
          </>
        )}

        {tab === 'mercado' && (
          <>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingBottom: 12 }}>
              {FILTERS.map((f) => {
                const active = filter === f.id;
                return (
                  <TouchableOpacity
                    key={f.id}
                    onPress={() => setFilter(f.id)}
                    className={`px-4 py-2 rounded-full border ${active ? 'bg-primary border-primary' : 'bg-card border-border'}`}
                  >
                    <Text className={`font-bold text-sm ${active ? 'text-primary-foreground' : 'text-foreground'}`}>{f.label}</Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
            {market.map((p) => (
              <MarketRow
                key={p.id}
                player={p}
                price={priceOf(p)}
                diff={round1(priceOf(p) - p.price)}
                owned={owned.has(p.id)}
                isCaptain={captain === p.id}
                onTrade={() => trade(p)}
                onCaptain={() => toggleCaptain(p)}
              />
            ))}
          </>
        )}

        {tab === 'liga' && (
          <>
            <Text className="text-foreground font-bold text-base mb-2">Palpite relâmpago</Text>
            <View className="bg-card border border-border rounded-2xl p-4 mb-4">
              <Text className="text-muted-foreground text-xs mb-2">{PALPITE_MATCH}</Text>
              {palpiteDone ? (
                <Text className="text-foreground">Palpite feito: {PALPITE_OPTIONS[palpite.choice as number]}</Text>
              ) : (
                PALPITE_OPTIONS.map((opt, i) => (
                  <TouchableOpacity key={opt} onPress={() => choosePalpite(i)} className="border border-border rounded-xl py-3 px-3 mt-2">
                    <Text className="text-foreground font-bold">{opt}</Text>
                  </TouchableOpacity>
                ))
              )}
              <Text className="text-muted-foreground text-xs mt-2">Registrar o palpite credita +{PALPITE_BONUS} Bips na carteira.</Text>
            </View>

            {history.length > 0 && (
              <>
                <Text className="text-foreground font-bold text-base mb-2">Histórico</Text>
                <View className="bg-card border border-border rounded-2xl p-3 mb-4">
                  {[...history].reverse().slice(0, 6).map((h) => (
                    <View key={h.round} className="flex-row justify-between py-2 px-2">
                      <Text className="text-foreground text-sm">Rodada {h.round}</Text>
                      <Text className="text-primary text-sm font-bold">{h.points.toFixed(1)} pts</Text>
                    </View>
                  ))}
                </View>
              </>
            )}

            <Text className="text-foreground font-bold text-base mb-2">Liga de amigos (exemplo)</Text>
            <View className="bg-card border border-border rounded-2xl p-3 mb-4">
              {ranking.map((r, i) => {
                const isMe = r.name.endsWith('(você)');
                return (
                  <View key={r.name} className={`flex-row justify-between py-2 px-2 rounded-lg ${isMe ? 'bg-primary/10' : ''}`}>
                    <Text className={`text-sm ${isMe ? 'text-primary font-black' : 'text-foreground'}`}>{i + 1}. {r.name}</Text>
                    <Text className={`text-sm ${isMe ? 'text-primary font-black' : 'text-muted-foreground'}`}>{r.points.toFixed(1)} pts</Text>
                  </View>
                );
              })}
            </View>
          </>
        )}
      </ScrollView>

      {/* Ações fixas embaixo */}
      <View
        className="absolute bottom-0 left-0 right-0 bg-background border-t border-border px-4 pt-3 flex-row gap-3"
        style={{ paddingBottom: insets.bottom + 12 }}
      >
        <TouchableOpacity
          onPress={collectBonus}
          className={`flex-1 bg-primary rounded-2xl py-3.5 items-center ${collectedThisRound ? 'opacity-50' : ''}`}
        >
          <Text className="text-primary-foreground font-black text-sm">
            {collectedThisRound ? 'Bônus coletado' : `Coletar bônus (+${Math.round(squadScore)})`}
          </Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={closeRound} className="flex-1 border border-primary rounded-2xl py-3.5 items-center">
          <Text className="text-foreground font-black text-sm">Encerrar rodada {round}</Text>
        </TouchableOpacity>
      </View>

      <Toast message={message} />
    </View>
  );
}
