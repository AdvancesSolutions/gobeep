import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { View, Text, TouchableOpacity, FlatList, ScrollView, TextInput, Image, StyleSheet, AppState, ActivityIndicator } from 'react-native';
import { Stack, router } from 'expo-router';
import { VideoView, useVideoPlayer } from 'expo-video';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChevronLeft, Star, Search, Zap } from 'lucide-react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Haptics from 'expo-haptics';
import { TV_CATS, TV_CHANNELS } from '../data/tvChannels';
import { syncPanelChannels } from '../data/panelChannels';
import { recordTvPlayback } from '../src/services/playbackLog';
import { usePoints } from '../contexts/PointsContext';
import { useTVSocket } from '../src/contexts/SocketContext';
import { io } from 'socket.io-client';
import { getAudienceUrl } from '../src/config/server';

/**
 * Player de TV ao vivo do AppMobile.
 * Pontuação: +1 Beepix a cada 60 s de reprodução contínua (app em primeiro plano),
 * limitado a DAILY_CAP por dia. Com TV/servidor pareado (PIN ativo) o ponto vai para o
 * saldo do servidor via evento `tv_score` (mesmo saldo da TV); sem pareamento, vai para o
 * saldo local (PointsContext).
 */
const YELLOW = '#ffcc00';
const BG = '#0a0a0c';
const CARD = '#15151a';
const SECONDS_PER_POINT = 60;
const DAILY_CAP = 60;
const FAV_KEY = '@beepapp_tvplayer_fav';
const LAST_KEY = '@beepapp_tvplayer_last';
const DAILY_KEY = '@beepapp_tvplayer_daily';
const BUF_KEY = '@beepapp_tvplayer_buffer';
const DEAD_KEY = '@beepapp_tvplayer_dead';
const DEVICE_KEY = '@beepapp_audience_id';
const audienceSocket = io(getAudienceUrl(), { autoConnect: false });

/** Perfis de buffer (estilo Netflix): quanto maior, menos travadas, porem abre mais devagar. */
const BUFFERS = [
  { id: 'fast', label: 'Rápido', hint: 'abre logo, pode travar', start: 1.5, ahead: 10 },
  { id: 'normal', label: 'Normal', hint: 'equilibrado', start: 4, ahead: 30 },
  { id: 'stable', label: 'Estável', hint: 'sem travar, abre mais devagar', start: 10, ahead: 90 },
] as const;

const today = () => new Date().toISOString().slice(0, 10);

/** Espera a lista do painel e remonta o player quando ela muda. */
export default function TVPlayerScreen() {
  const [version, setVersion] = useState('');
  useEffect(() => {
    let alive = true;
    const sync = () => syncPanelChannels().then((v) => { if (alive) setVersion(v); });
    sync();
    const t = setInterval(sync, 30000);
    return () => { alive = false; clearInterval(t); };
  }, []);
  if (!version) return <View style={[s.root, { justifyContent: 'center' }]}><Stack.Screen options={{ headerShown: false }} /><ActivityIndicator size="large" color={YELLOW} /></View>;
  return <TVPlayer key={version} />;
}

function TVPlayer() {
  const TABS = ['Todos', 'Favoritos', ...TV_CATS];
  const insets = useSafeAreaInsets();
  const { addPoints, totalPoints } = usePoints();
  const { socket, connected, activePin, beepix } = useTVSocket();

  const [bufId, setBufId] = useState<'fast' | 'normal' | 'stable'>('normal');
  const [dead, setDead] = useState<Record<number, true>>({});
  const [buffered, setBuffered] = useState(0);
  const retryRef = useRef(0);
  const player = useVideoPlayer(null, (p) => { p.bufferOptions = { minBufferForPlayback: 4, preferredForwardBufferDuration: 30 }; });
  const [current, setCurrent] = useState<number | null>(null);
  const [tab, setTab] = useState(0);
  const [query, setQuery] = useState('');
  const [fav, setFav] = useState<Record<number, true>>({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const [elapsed, setElapsed] = useState(0); // segundos acumulados rumo ao próximo ponto
  const [earnedToday, setEarnedToday] = useState(0);
  const [toast, setToast] = useState('');

  const playingRef = useRef(false);
  const activeRef = useRef(true);
  const elapsedRef = useRef(0);
  const earnedRef = useRef(0);
  const currentRef = useRef<number | null>(null);
  currentRef.current = current;

  // persistência: favoritos, último canal e teto diário
  useEffect(() => {
    (async () => {
      try {
        const f = await AsyncStorage.getItem(FAV_KEY);
        if (f) setFav(JSON.parse(f));
        const d = await AsyncStorage.getItem(DAILY_KEY);
        if (d) {
          const p = JSON.parse(d);
          if (p.date === today()) { earnedRef.current = p.pts || 0; setEarnedToday(earnedRef.current); }
        }
        const b = await AsyncStorage.getItem(BUF_KEY);
        if (b === 'fast' || b === 'normal' || b === 'stable') setBufId(b);
        const dd = await AsyncStorage.getItem(DEAD_KEY);
        if (dd) setDead(JSON.parse(dd));
        const l = await AsyncStorage.getItem(LAST_KEY);
        if (l != null) { const n = parseInt(l, 10); if (n >= 0 && n < TV_CHANNELS.length) setCurrent(n); }
      } catch { /* sem persistência: segue */ }
    })();
  }, []);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => { activeRef.current = s === 'active'; });
    return () => sub.remove();
  }, []);

  const award = useCallback(() => {
    if (earnedRef.current >= DAILY_CAP) return;
    earnedRef.current += 1;
    setEarnedToday(earnedRef.current);
    AsyncStorage.setItem(DAILY_KEY, JSON.stringify({ date: today(), pts: earnedRef.current })).catch(() => {});
    const name = currentRef.current != null ? TV_CHANNELS[currentRef.current][0] : 'TV';
    if (socket && connected && activePin) {
      socket.emit('tv_score', { amount: 1, pin: activePin });
    } else {
      addPoints(1, `Assistindo ${name}`);
    }
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    setToast('+1 Beepix');
    setTimeout(() => setToast(''), 2200);
  }, [socket, connected, activePin, addPoints]);

  // relógio de pontuação: conta só com vídeo tocando e app em primeiro plano
  useEffect(() => {
    const id = setInterval(() => {
      if (!playingRef.current || !activeRef.current) return;
      elapsedRef.current += 1;
      if (elapsedRef.current >= SECONDS_PER_POINT) {
        elapsedRef.current = 0;
        award();
      }
      setElapsed(elapsedRef.current);
    }, 1000);
    return () => clearInterval(id);
  }, [award]);

  // audiencia: avisa o servidor o canal que esta tocando (id anonimo do aparelho), a cada 30 s
  const [isOn, setIsOn] = useState(false);
  useEffect(() => {
    const s = player.addListener('playingChange', ({ isPlaying }) => setIsOn(isPlaying));
    return () => s.remove();
  }, [player]);
  useEffect(() => {
    if (!isOn || current == null) return;
    audienceSocket.connect();
    let timer: ReturnType<typeof setInterval> | undefined;
    let stopped = false;
    (async () => {
      let dev = await AsyncStorage.getItem(DEVICE_KEY).catch(() => null);
      if (!dev) {
        dev = 'app' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
        await AsyncStorage.setItem(DEVICE_KEY, dev).catch(() => {});
      }
      if (stopped) return;
      const [name, , cat, logo] = TV_CHANNELS[current];
      const ping = () => {
        if (activeRef.current) audienceSocket.emit('audience_ping', { dev, st: 'watching', ch: name, logo: logo || '', cat: TV_CATS[cat] ?? 'TV', plat: 'outro' });
      };
      ping();
      timer = setInterval(ping, 30000);
    })();
    return () => { stopped = true; if (timer) clearInterval(timer); };
  }, [isOn, current]);

  const select = (idx: number) => {
    setDead((prev) => {
      if (!prev[idx]) return prev;
      const next = { ...prev }; delete next[idx];
      AsyncStorage.setItem(DEAD_KEY, JSON.stringify(next)).catch(() => {});
      return next;
    });
    setCurrent(idx);
    setError(false);
    setLoading(true);
    playingRef.current = false;
    elapsedRef.current = 0;
    setElapsed(0);
    AsyncStorage.setItem(LAST_KEY, String(idx)).catch(() => {});
  };

  const toggleFav = (idx: number) => {
    setFav((prev) => {
      const next = { ...prev };
      if (next[idx]) delete next[idx]; else next[idx] = true;
      AsyncStorage.setItem(FAV_KEY, JSON.stringify(next)).catch(() => {});
      return next;
    });
  };

  const markDead = useCallback((idx: number) => {
    setDead((prev) => {
      const next = { ...prev, [idx]: true as const };
      AsyncStorage.setItem(DEAD_KEY, JSON.stringify(next)).catch(() => {});
      return next;
    });
  }, []);

  const loadChannel = useCallback(async (idx: number) => {
    const prof = BUFFERS.find((x) => x.id === bufId) || BUFFERS[1];
    player.bufferOptions = { minBufferForPlayback: prof.start, preferredForwardBufferDuration: prof.ahead, prioritizeTimeOverSizeThreshold: true };
    try {
      await player.replaceAsync({ uri: TV_CHANNELS[idx][1] });
      player.play();
      recordTvPlayback(TV_CHANNELS[idx][0], TV_CATS[TV_CHANNELS[idx][2]] ?? '');
    } catch {
      setError(true); setLoading(false);
    }
  }, [player, bufId]);

  // troca de canal / de perfil de buffer
  useEffect(() => {
    if (current == null) return;
    retryRef.current = 0;
    loadChannel(current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current, bufId]);

  // estado do player: carregando, tocando, erro (com 1 nova tentativa automatica)
  useEffect(() => {
    const s1 = player.addListener('statusChange', ({ status }) => {
      if (status === 'loading') { setLoading(true); }
      else if (status === 'readyToPlay') { setLoading(false); setError(false); }
      else if (status === 'error') {
        const idx = currentRef.current;
        if (idx != null && retryRef.current < 1) { retryRef.current += 1; loadChannel(idx); return; }
        setLoading(false); setError(true);
        if (idx != null) markDead(idx);
      }
    });
    const s2 = player.addListener('playingChange', ({ isPlaying }) => { playingRef.current = isPlaying; if (isPlaying) { setLoading(false); setError(false); } });
    return () => { s1.remove(); s2.remove(); };
  }, [player, loadChannel, markDead]);

  // medidor de buffer (segundos a frente da reproducao)
  useEffect(() => {
    const id = setInterval(() => {
      try { setBuffered(Math.max(0, Math.round(player.bufferedPosition - player.currentTime))); } catch { /* player liberado */ }
    }, 1000);
    return () => clearInterval(id);
  }, [player]);

  const pickBuffer = (id: 'fast' | 'normal' | 'stable') => {
    setBufId(id);
    AsyncStorage.setItem(BUF_KEY, id).catch(() => {});
  };

  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    const out: number[] = [];
    for (let i = 0; i < TV_CHANNELS.length; i++) {
      const c = TV_CHANNELS[i];
      if (tab === 1 && !fav[i]) continue;
      if (tab >= 2 && c[2] !== tab - 2) continue;
      if (q && !c[0].toLowerCase().includes(q)) continue;
      out.push(i);
    }
    return out;
  }, [tab, query, fav]);

  const ch = current != null ? TV_CHANNELS[current] : null;
  const balance = activePin && beepix != null ? beepix : totalPoints;
  const capped = earnedToday >= DAILY_CAP;
  const remaining = SECONDS_PER_POINT - elapsed;

  const renderItem = ({ item }: { item: number }) => {
    const c = TV_CHANNELS[item];
    const sel = item === current;
    const isDead = !!dead[item];
    return (
      <TouchableOpacity style={[s.row, sel && s.rowSel, isDead && { opacity: 0.45 }]} onPress={() => select(item)} activeOpacity={0.7}>
        <Text style={s.num}>{String(item + 1).padStart(3, '0')}</Text>
        <View style={s.logo}>
          {c[3] ? <Image source={{ uri: c[3] }} style={s.logoImg} resizeMode="contain" /> : <Text style={s.logoTxt}>{c[0].charAt(0)}</Text>}
        </View>
        <View style={{ flex: 1 }}>
          <Text style={[s.rname, sel && { color: YELLOW }]} numberOfLines={1}>{c[0]}</Text>
          <Text style={s.rsub} numberOfLines={1}>{TV_CATS[c[2]]}{sel ? ' · Ao vivo' : ''}{isDead ? ' · fora do ar (toque para tentar)' : ''}</Text>
        </View>
        <TouchableOpacity hitSlop={10} onPress={() => toggleFav(item)}>
          <Star size={20} color={fav[item] ? YELLOW : '#555'} fill={fav[item] ? YELLOW : 'transparent'} />
        </TouchableOpacity>
      </TouchableOpacity>
    );
  };

  return (
    <View style={[s.root, { paddingTop: insets.top }]}>
      <Stack.Screen options={{ headerShown: false }} />
      <View style={s.header}>
        <TouchableOpacity onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} hitSlop={10}>
          <ChevronLeft size={26} color="#fff" />
        </TouchableOpacity>
        <Text style={s.title}>TV ao Vivo</Text>
        <View style={s.pill}><Zap size={14} color={YELLOW} /><Text style={s.pillTxt}>{balance} Beepix</Text></View>
      </View>

      <View style={s.player}>
        {ch ? (
          <VideoView
            style={StyleSheet.absoluteFill}
            player={player}
            nativeControls
            allowsFullscreen
            contentFit="contain"
          />
        ) : (
          <View style={s.empty}><Text style={s.emptyTxt}>Escolha um canal para assistir e ganhar Beepix</Text></View>
        )}
        {loading && ch && !error ? (
          <View style={s.overlay} pointerEvents="none">
            <ActivityIndicator size="large" color={YELLOW} />
            <Text style={s.errSub}>Carregando buffer… {buffered}s</Text>
          </View>
        ) : null}
        {error ? <View style={s.overlay}><Text style={s.err}>Sem sinal neste canal.</Text><Text style={s.errSub}>Marquei como fora do ar. Escolha outro na lista.</Text></View> : null}
        {toast ? <View style={s.toast} pointerEvents="none"><Text style={s.toastTxt}>{toast}</Text></View> : null}
      </View>

      {ch ? (
        <View style={s.info}>
          <View style={{ flex: 1 }}>
            <Text style={s.cname} numberOfLines={1}>{ch[0]}</Text>
            <Text style={s.csub}>{TV_CATS[ch[2]]} · Ao vivo</Text>
          </View>
          <TouchableOpacity onPress={() => current != null && toggleFav(current)} hitSlop={10}>
            <Star size={26} color={current != null && fav[current] ? YELLOW : '#777'} fill={current != null && fav[current] ? YELLOW : 'transparent'} />
          </TouchableOpacity>
        </View>
      ) : null}

      <View style={s.score}>
        <View style={s.bar}><View style={[s.barFill, { width: `${capped ? 100 : (elapsed / SECONDS_PER_POINT) * 100}%` }]} /></View>
        <Text style={s.scoreTxt}>
          {capped ? `Limite diário atingido (${DAILY_CAP}). Volte amanhã!` : `+1 Beepix em ${remaining}s · hoje ${earnedToday}/${DAILY_CAP}${activePin ? ' · saldo da TV' : ''}`}
        </Text>
      </View>

      <View style={s.bufRow}>
        <Text style={s.bufLbl}>Buffer</Text>
        {BUFFERS.map((b) => (
          <TouchableOpacity key={b.id} onPress={() => pickBuffer(b.id)} style={[s.bufChip, bufId === b.id && s.chipOn]}>
            <Text style={[s.chipTxt, bufId === b.id && { color: BG, fontWeight: '700' }]}>{b.label}</Text>
          </TouchableOpacity>
        ))}
        <Text style={s.bufInfo}>{ch ? `${buffered}s` : ''}</Text>
      </View>
      <Text style={s.bufHint}>{(BUFFERS.find((x) => x.id === bufId) || BUFFERS[1]).hint}</Text>

      <View style={s.search}>
        <Search size={18} color="#777" />
        <TextInput style={s.input} value={query} onChangeText={setQuery} placeholder="Buscar canal" placeholderTextColor="#666" autoCorrect={false} />
      </View>

      <View style={{ height: 46 }}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, gap: 8, alignItems: 'center' }}>
          {TABS.map((t, i) => (
            <TouchableOpacity key={t} onPress={() => setTab(i)} style={[s.chip, tab === i && s.chipOn]}>
              <Text style={[s.chipTxt, tab === i && { color: BG, fontWeight: '700' }]}>{t}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      <FlatList
        data={list}
        keyExtractor={(i) => String(i)}
        renderItem={renderItem}
        initialNumToRender={14}
        windowSize={8}
        contentContainerStyle={{ paddingBottom: insets.bottom + 20 }}
        ListEmptyComponent={<Text style={s.emptyList}>{tab === 1 ? 'Nenhum favorito ainda. Toque na estrela.' : 'Nenhum canal encontrado.'}</Text>}
      />
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: BG },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 10, gap: 10 },
  title: { flex: 1, color: '#fff', fontSize: 20, fontWeight: '700' },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: 'rgba(255,204,0,0.14)', borderColor: 'rgba(255,204,0,0.45)', borderWidth: 1, borderRadius: 20, paddingHorizontal: 12, paddingVertical: 6 },
  pillTxt: { color: YELLOW, fontWeight: '700', fontSize: 13 },
  player: { width: '100%', aspectRatio: 16 / 9, backgroundColor: '#000' },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  emptyTxt: { color: '#888', textAlign: 'center' },
  overlay: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(0,0,0,0.45)' },
  err: { color: '#fff', fontWeight: '700', fontSize: 16 },
  errSub: { color: '#aaa', marginTop: 4 },
  toast: { position: 'absolute', top: 12, right: 12, backgroundColor: YELLOW, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 6 },
  toastTxt: { color: BG, fontWeight: '800' },
  info: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingTop: 12 },
  cname: { color: '#fff', fontSize: 18, fontWeight: '700' },
  csub: { color: '#999', marginTop: 2, fontSize: 13 },
  score: { paddingHorizontal: 16, paddingTop: 10 },
  bar: { height: 5, borderRadius: 3, backgroundColor: '#26262d', overflow: 'hidden' },
  barFill: { height: '100%', backgroundColor: YELLOW },
  scoreTxt: { color: '#aaa', fontSize: 12, marginTop: 6 },
  bufRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, marginTop: 10 },
  bufLbl: { color: '#aaa', fontSize: 12, marginRight: 2 },
  bufChip: { paddingHorizontal: 12, paddingVertical: 5, borderRadius: 14, backgroundColor: CARD },
  bufInfo: { color: YELLOW, fontSize: 12, marginLeft: 'auto', fontWeight: '700' },
  bufHint: { color: '#777', fontSize: 11, paddingHorizontal: 16, marginTop: 4 },
  search: { flexDirection: 'row', alignItems: 'center', gap: 8, marginHorizontal: 16, marginTop: 12, marginBottom: 10, backgroundColor: CARD, borderRadius: 12, paddingHorizontal: 12 },
  input: { flex: 1, color: '#fff', paddingVertical: 10, fontSize: 15 },
  chip: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 18, backgroundColor: CARD },
  chipOn: { backgroundColor: YELLOW },
  chipTxt: { color: '#bbb', fontSize: 13 },
  row: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 10, gap: 12 },
  rowSel: { backgroundColor: 'rgba(255,204,0,0.08)' },
  num: { width: 34, color: '#666', fontSize: 12 },
  logo: { width: 44, height: 44, borderRadius: 10, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  logoImg: { width: 40, height: 40 },
  logoTxt: { color: '#7a3fb5', fontWeight: '800', fontSize: 18 },
  rname: { color: '#fff', fontSize: 15, fontWeight: '600' },
  rsub: { color: '#888', fontSize: 12, marginTop: 2 },
  emptyList: { color: '#777', textAlign: 'center', marginTop: 30 },
});
