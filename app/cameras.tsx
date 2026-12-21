import React, { useCallback, useEffect, useRef, useState } from 'react';
import { PageHeader } from '../components/PageHeader';
import { View, Text, ScrollView, TouchableOpacity, TextInput, Image, ActivityIndicator, Alert } from 'react-native';
import { Stack, router } from 'expo-router';
import { ArrowLeft, Camera, Search, Plus, Trash2, Tv, ChevronUp, ChevronDown, ChevronLeft, ChevronRight, ZoomIn, ZoomOut } from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import { VideoView, useVideoPlayer } from 'expo-video';
import { getApiUrl } from '../src/config/server';
import { useTVSocket } from '../src/contexts/SocketContext';

type Cam = { id: string; name: string; host: string; user: string; active: boolean };

const api = async (path: string, init?: RequestInit) => {
  const r = await fetch(getApiUrl(path), init);
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error((j as any).error || 'Falha no servidor');
  return j as any;
};

function LiveVideo({ url }: { url: string }) {
  const player = useVideoPlayer({ uri: url }, (p) => { p.loop = false; p.muted = true; p.play(); });
  return <VideoView player={player} nativeControls={false} contentFit="contain" style={{ width: '100%', height: '100%' }} />;
}

export default function BeepCamScreen() {
  const { sendPip } = useTVSocket();
  const [cams, setCams] = useState<Cam[]>([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');
  const [scanning, setScanning] = useState(false);
  const [found, setFound] = useState<{ host: string; added: boolean }[] | null>(null);
  const [form, setForm] = useState<{ name: string; host: string; user: string; pass: string } | null>(null);
  const [lens, setLens] = useState(0);
  const [live, setLive] = useState<string | null>(null);
  const [still, setStill] = useState<string | null>(null);
  const [tvOn, setTvOn] = useState(false);
  const alive = useRef(true);
  const active = cams.find((c) => c.active) || null;

  const load = useCallback(async () => {
    try { const j = await api('/cameras'); setCams(j.cameras || []); setErr(''); }
    catch { setErr('Servidor Beep inacessÃ­vel. Confira se o celular estÃ¡ no mesmo Wi-Fi.'); }
    setLoading(false);
  }, []);

  useEffect(() => { alive.current = true; load(); return () => { alive.current = false; }; }, [load]);

  // VÃ­deo ao vivo (HLS): mantÃ©m a cÃ¢mera ativa e espera o servidor gerar a lista de vÃ­deo.
  useEffect(() => {
    setLive(null); setStill(null);
    if (!active) return;
    let stop = false;
    api('/camera/start').catch(() => {});
    const ping = setInterval(() => api('/camera/ping').catch(() => {}), 15000);
    (async () => {
      await new Promise((r) => setTimeout(r, 900));
      for (let i = 0; i < 40 && !stop; i++) {
        if (i > 0) setStill(getApiUrl('/camera/hls/snap.jpg') + '?t=' + Date.now());
        try {
          const r = await fetch(getApiUrl('/camera/live/live.m3u8') + '?t=' + Date.now());
          if (r.ok && (await r.text()).includes('.ts')) { await new Promise((x) => setTimeout(x, 1200)); if (!stop) setLive(getApiUrl('/camera/live/live.m3u8')); return; }
        } catch { /* tenta de novo */ }
        await new Promise((r) => setTimeout(r, 500));
      }
    })();
    return () => { stop = true; clearInterval(ping); };
  }, [active?.id, lens]);

  const select = async (id: string) => {
    Haptics.selectionAsync();
    setLive(null); setLens(0);
    try { const j = await api('/camera/select?id=' + encodeURIComponent(id)); setCams(j.cameras || []); } catch { setErr('NÃ£o foi possÃ­vel trocar de cÃ¢mera.'); }
  };
  const scan = async () => {
    setScanning(true); setFound(null);
    try { const j = await api('/cameras/scan'); setFound(j.found || []); } catch { setErr('A busca falhou.'); }
    setScanning(false);
  };
  const save = async () => {
    if (!form) return;
    try {
      const j = await api('/cameras', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form) });
      setCams(j.cameras || []); setForm(null); setErr('');
      setFound((f) => f && f.map((x) => (x.host === form.host ? { ...x, added: true } : x)));
    } catch (e: any) { Alert.alert('NÃ£o foi possÃ­vel salvar', e.message); }
  };
  const remove = (c: Cam) => Alert.alert('Remover cÃ¢mera', `Remover "${c.name}"?`, [
    { text: 'Cancelar', style: 'cancel' },
    { text: 'Remover', style: 'destructive', onPress: async () => { try { const j = await api('/cameras/' + c.id, { method: 'DELETE' }); setCams(j.cameras || []); } catch { setErr('Falha ao remover.'); } } },
  ]);
  const setLensN = (n: number) => { setLens(n); api('/camera/lens?n=' + n).catch(() => {}); };
  const ptz = async (dir: string) => {
    Haptics.selectionAsync();
    try { const j = await api('/camera/ptz?dir=' + dir + '&ms=350'); if (j.ok === false && lens > 0) setErr('Esta lente Ã© fixa: PTZ sÃ³ funciona na Lente 1.'); else setErr(''); } catch { setErr('PTZ indisponÃ­vel.'); }
  };
  const toTv = () => { const n = !tvOn; setTvOn(n); sendPip({ on: n, lens }); };

  const Btn = ({ children, onPress, on }: { children: React.ReactNode; onPress: () => void; on?: boolean }) => (
    <TouchableOpacity onPress={onPress} className={`${on ? 'bg-primary' : 'bg-muted'} flex-1 p-3 rounded-xl items-center justify-center`}>{children}</TouchableOpacity>
  );
  const txt = (on?: boolean) => `${on ? 'text-black' : 'text-foreground'} font-bold text-xs`;

  return (
    <View className="flex-1 bg-background">
      <Stack.Screen options={{ headerShown: false }} />
      <PageHeader title="Beep Cam" />
      <View className="flex-row items-center justify-end px-4 pb-3 gap-3">
        <TouchableOpacity onPress={scan} className="flex-row items-center gap-1.5 bg-primary px-3 py-2 rounded-xl">
          {scanning ? <ActivityIndicator size="small" color="#000" /> : <Search size={14} color="#000" />}
          <Text className="text-black font-bold text-xs">Procurar</Text>
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 60, gap: 14 }}>
        {!!err && <Text className="text-red-500 text-xs">{err}</Text>}
        {loading && <ActivityIndicator color="#ffcc00" />}

        {active && (
          <View className="bg-card border border-border/50 rounded-2xl p-3 gap-3">
            <View className="w-full rounded-xl overflow-hidden bg-black items-center justify-center" style={{ aspectRatio: 16 / 9 }}>
              {live ? <LiveVideo key={live + lens} url={live} /> : still ? <Image source={{ uri: still }} fadeDuration={0} style={{ width: '100%', height: '100%' }} resizeMode="contain" /> : <ActivityIndicator color="#ffcc00" />}
            </View>
            <Text className="text-foreground font-bold text-sm">{active.name} Â· Lente {lens + 1}</Text>
            <View className="flex-row gap-2">
              {[0, 1, 2].map((n) => <Btn key={n} on={lens === n} onPress={() => setLensN(n)}><Text className={txt(lens === n)}>Lente {n + 1}</Text></Btn>)}
            </View>
            <View className="items-center gap-2">
              <View className="flex-row gap-2">
                <Btn onPress={() => ptz('zoomin')}><ZoomIn size={18} color="#ffcc00" /></Btn>
                <Btn onPress={() => ptz('up')}><ChevronUp size={20} color="#ffcc00" /></Btn>
                <Btn onPress={() => ptz('zoomout')}><ZoomOut size={18} color="#ffcc00" /></Btn>
              </View>
              <View className="flex-row gap-2">
                <Btn onPress={() => ptz('left')}><ChevronLeft size={20} color="#ffcc00" /></Btn>
                <Btn onPress={() => ptz('down')}><ChevronDown size={20} color="#ffcc00" /></Btn>
                <Btn onPress={() => ptz('right')}><ChevronRight size={20} color="#ffcc00" /></Btn>
              </View>
            </View>
            <TouchableOpacity onPress={toTv} className={`${tvOn ? 'bg-primary' : 'bg-muted'} flex-row items-center justify-center gap-2 p-3 rounded-xl`}>
              <Tv size={16} color={tvOn ? '#000' : '#ffcc00'} />
              <Text className={txt(tvOn)}>{tvOn ? 'Mostrando na TV (tocar para parar)' : 'Mostrar na TV'}</Text>
            </TouchableOpacity>
            <Text className="text-muted-foreground text-[11px]">PosiÃ§Ã£o, tamanho e tela preta ficam em Controle TV â€º CÃ¢mera na TV.</Text>
          </View>
        )}

        <Text className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Minhas cÃ¢meras</Text>
        {!loading && cams.length === 0 && <Text className="text-muted-foreground text-sm">Nenhuma cÃ¢mera ainda. Toque em Procurar para achar cÃ¢meras na rede.</Text>}
        {cams.map((c) => (
          <TouchableOpacity key={c.id} onPress={() => select(c.id)} className={`${c.active ? 'border-primary' : 'border-border/50'} bg-card border rounded-2xl p-3 flex-row items-center gap-3`}>
            <Camera size={20} color={c.active ? '#ffcc00' : '#888'} />
            <View className="flex-1">
              <Text className="text-foreground font-bold text-sm">{c.name}</Text>
              <Text className="text-muted-foreground text-xs">{c.host}{c.active ? ' Â· ativa' : ''}</Text>
            </View>
            <TouchableOpacity onPress={() => remove(c)} hitSlop={10}><Trash2 size={18} color="#888" /></TouchableOpacity>
          </TouchableOpacity>
        ))}

        {found && (
          <View className="gap-2">
            <Text className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Encontradas na rede</Text>
            {found.length === 0 && <Text className="text-muted-foreground text-sm">Nenhuma cÃ¢mera XMEye/iCSee encontrada. Confira se ela estÃ¡ ligada e no mesmo Wi-Fi.</Text>}
            {found.map((f) => (
              <View key={f.host} className="bg-card border border-border/50 rounded-2xl p-3 flex-row items-center gap-3">
                <Text className="text-foreground text-sm flex-1">{f.host}</Text>
                {f.added ? <Text className="text-muted-foreground text-xs">jÃ¡ adicionada</Text> : (
                  <TouchableOpacity onPress={() => setForm({ name: '', host: f.host, user: 'admin', pass: '' })} className="flex-row items-center gap-1 bg-primary px-3 py-2 rounded-xl">
                    <Plus size={14} color="#000" /><Text className="text-black font-bold text-xs">Adicionar</Text>
                  </TouchableOpacity>
                )}
              </View>
            ))}
          </View>
        )}

        <TouchableOpacity onPress={() => setForm({ name: '', host: '', user: 'admin', pass: '' })} className="flex-row items-center justify-center gap-2 bg-muted p-3 rounded-xl">
          <Plus size={16} color="#ffcc00" /><Text className="text-foreground font-bold text-xs">Adicionar por IP</Text>
        </TouchableOpacity>

        {form && (
          <View className="bg-card border border-primary rounded-2xl p-3 gap-2">
            {([['name', 'Nome (ex.: Sala)'], ['host', 'IP (ex.: 192.168.15.48)'], ['user', 'UsuÃ¡rio'], ['pass', 'Senha']] as const).map(([k, ph]) => (
              <TextInput
                key={k}
                value={form[k]}
                onChangeText={(v) => setForm({ ...form, [k]: v })}
                placeholder={ph}
                placeholderTextColor="#777"
                secureTextEntry={k === 'pass'}
                autoCapitalize="none"
                keyboardType={k === 'host' ? 'numeric' : 'default'}
                className="bg-muted text-foreground rounded-xl px-3 py-2.5"
              />
            ))}
            <View className="flex-row gap-2">
              <Btn onPress={() => setForm(null)}><Text className={txt()}>Cancelar</Text></Btn>
              <Btn on onPress={save}><Text className={txt(true)}>Salvar</Text></Btn>
            </View>
            <Text className="text-muted-foreground text-[11px]">A senha fica guardada sÃ³ no servidor Beep, nunca no celular.</Text>
          </View>
        )}
      </ScrollView>
    </View>
  );
}
