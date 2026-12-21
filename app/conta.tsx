import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, ActivityIndicator, Alert, ScrollView, KeyboardAvoidingView, Platform, Image } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { beepLogoBase64 } from '../constants/logos';
import { router } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { GoogleSignin, statusCodes } from '@react-native-google-signin/google-signin';
import { getApiUrl } from '../src/config/server';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { saveSession } from '../src/services/auth';

// Cliente Web: o id_token gerado no app precisa ter este ID como audiência (aud).
GoogleSignin.configure({ webClientId: '791725380159-toqha70k5s3e7plup0ebo5fhsaqdh2g1.apps.googleusercontent.com', offlineAccess: false });

// ID de cliente OAuth (Web) do Google, o mesmo usado em gobeep.com.br/app. Não é segredo.
const GOOGLE_WEB_CLIENT_ID = '791725380159-toqha70k5s3e7plup0ebo5fhsaqdh2g1.apps.googleusercontent.com';
// ID de cliente OAuth (Android) criado para o pacote com.beepapp.BeepApp. Não é segredo.
const GOOGLE_ANDROID_CLIENT_ID = '791725380159-r8mmj7drfuh3t1jvvke9sfn4ou6rul8i.apps.googleusercontent.com';

type Mode = 'inicio' | 'entrar' | 'criar' | 'googleTermos';


async function post(path: string, body: any) {
  const r = await fetch(getApiUrl(path), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await r.json().catch(() => ({}));
  return { ok: r.ok, status: r.status, data };
}

export default function ContaScreen() {
  const [mode, setMode] = useState<Mode>('inicio');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [city, setCity] = useState('');
  const [uf, setUf] = useState('');
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  // Conta Google nova: guarda o id_token até o usuário aceitar os termos e informar a cidade.
  const [pendingIdToken, setPendingIdToken] = useState<string | null>(null);
  const insets = useSafeAreaInsets();

  // Sessão salva: ao entrar ou criar a conta, o app abre direto no Feed Social (ver app/index.tsx).
  const finishSession = async (data: any) => {
    await saveSession(data.token, data.user);
    router.replace('/');
  };

  const submitEmail = async () => {
    if (busy) return;
    if (mode === 'criar') {
      if (!consent) return Alert.alert('Termos', 'Aceite os termos para criar a conta.');
      if (password.length < 8) return Alert.alert('Senha', 'A senha precisa ter pelo menos 8 caracteres.');
      if (!city.trim() || uf.trim().length !== 2) return Alert.alert('Local', 'Informe a cidade e a UF (ex.: SP).');
    }
    setBusy(true);
    try {
      const res = mode === 'criar'
        ? await post('/api/account/signup', {
            email: email.trim(), password, consent: true,
            location: { mode: 'manual', city: city.trim(), uf: uf.trim().toUpperCase() },
          })
        : await post('/api/account/login', { email: email.trim(), password });
      if (!res.ok) return Alert.alert('Não foi possível continuar', res.data?.error || 'Tente de novo.');
      await finishSession(res.data);
    } catch {
      Alert.alert('Sem conexão', 'Não foi possível falar com o servidor. Verifique a rede.');
    } finally {
      setBusy(false);
    }
  };

  // Recebe o id_token do Google e troca pelo token da conta Beep.
  const handleGoogle = async (idToken: string, extra?: { consent: boolean; location?: any }) => {
    setBusy(true);
    try {
      const res = await post('/api/account/google', { credential: idToken, ...(extra || {}) });
      if (res.status === 409 && res.data?.needsSignup) {
        // Conta nova: mostra só termos e cidade, sem o formulário de e-mail e senha.
        setPendingIdToken(idToken);
        setMode('googleTermos');
        return;
      }
      if (!res.ok) return Alert.alert('Google', res.data?.error || 'Não foi possível entrar com o Google.');
      await finishSession(res.data);
    } catch {
      Alert.alert('Sem conexão', 'Não foi possível falar com o servidor.');
    } finally {
      setBusy(false);
    }
  };

  // Login Google nativo: o id_token vem do Google Play Services e é conferido pelo servidor.
  const signInWithGoogle = async () => {
    if (busy) return;
    try {
      await GoogleSignin.hasPlayServices();
      // Limpa a conta lembrada para sempre mostrar a escolha de conta.
      try { await GoogleSignin.signOut(); } catch {}
      const res: any = await GoogleSignin.signIn();
      if (res?.type !== 'success') return;
      const idToken = res.data?.idToken;
      if (!idToken) return Alert.alert('Google', 'Não foi possível entrar com o Google.');
      // Guarda o nome da conta Google para pré-preencher o onboarding (o usuário pode editar).
      const googleName = res.data?.user?.name;
      if (googleName) await AsyncStorage.setItem('beep_google_name', googleName);
      await handleGoogle(idToken, { consent: false });
    } catch (e: any) {
      if (e?.code !== statusCodes.SIGN_IN_CANCELLED) Alert.alert('Google', 'Não foi possível entrar com o Google.');
    }
  };

  const submitGoogleTermos = async () => {
    if (busy || !pendingIdToken) return;
    if (!consent) return Alert.alert('Termos', 'Aceite os termos para criar a conta.');
    if (!city.trim() || uf.trim().length !== 2) return Alert.alert('Local', 'Informe a cidade e a UF (ex.: SP).');
    await handleGoogle(pendingIdToken, {
      consent: true,
      location: { mode: 'manual', city: city.trim(), uf: uf.trim().toUpperCase() },
    });
  };

  const voltarDoGoogle = () => {
    setPendingIdToken(null);
    setConsent(false);
    setMode('inicio');
  };

  const Background = () => (
    <>
      <LinearGradient colors={['#15161c', '#0a0a0c']} style={StyleSheet.absoluteFill} />
      <View style={styles.glow} pointerEvents="none" />
    </>
  );

  // Primeiro acesso (estilo da referência 2): título grande, botão de começar e link para entrar.
  if (mode === 'inicio') {
    return (
      <View style={[styles.screen, { paddingBottom: Math.max(insets.bottom, 24) + 24 }]}>
        <Background />
        <View style={styles.brandRow}>
          <Image source={{ uri: beepLogoBase64 }} style={{ width: 40, height: 40 }} resizeMode="contain" />
          <Text style={styles.brandSmall}>beep</Text>
        </View>

        <View style={styles.heroCard}>
          <Text style={styles.heroTitle}>Sua TV,{'\n'}seus pontos,{'\n'}sua rede.</Text>
          <Text style={styles.heroText}>Veja o que seus amigos estão assistindo e ganhe pontos com cada música e programa identificado.</Text>
        </View>

        <View style={styles.bottomBlock}>
          <TouchableOpacity style={styles.gradientBtnWrap} onPress={() => setMode('criar')} activeOpacity={0.85}>
            <LinearGradient colors={['#FFE14D', '#FFB300']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.gradientBtn}>
              <Text style={styles.gradientBtnText}>Começar</Text>
            </LinearGradient>
          </TouchableOpacity>

          <TouchableOpacity style={styles.outlineBtn} disabled={busy} onPress={signInWithGoogle}>
            <Text style={styles.outlineBtnText}>{busy ? 'Aguarde...' : 'Continuar com o Google'}</Text>
          </TouchableOpacity>

          <Text style={styles.footerText}>
            Já tem conta?{' '}
            <Text onPress={() => setMode('entrar')} style={styles.footerLink}>Entrar</Text>
          </Text>
          {busy && <ActivityIndicator color="#FFD700" style={{ marginTop: 16 }} />}
        </View>
      </View>
    );
  }

  if (mode === 'googleTermos') {
    return (
      <ScrollView style={{ backgroundColor: '#0a0a0c' }} contentContainerStyle={styles.container}>
        <Text style={styles.title}>Termos e local</Text>
        <Text style={styles.subtitle}>Para criar sua conta com o Google, aceite os termos e informe sua cidade.</Text>

        <TextInput style={styles.input} placeholder="Cidade" placeholderTextColor="#777"
          value={city} onChangeText={setCity} />
        <TextInput style={styles.input} placeholder="UF (ex.: SP)" placeholderTextColor="#777"
          autoCapitalize="characters" maxLength={2} value={uf} onChangeText={setUf} />
        <TouchableOpacity style={styles.check} onPress={() => setConsent(!consent)}>
          <Text style={styles.checkText}>{consent ? '☑' : '☐'} Aceito os termos de uso</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.gradientBtnWrap} disabled={busy} onPress={submitGoogleTermos}>
          <LinearGradient colors={['#FFE14D', '#FFB300']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.gradientBtn}>
            {busy ? <ActivityIndicator color="#000" /> : <Text style={styles.gradientBtnText}>Criar conta</Text>}
          </LinearGradient>
        </TouchableOpacity>

        <TouchableOpacity onPress={voltarDoGoogle}>
          <Text style={styles.link}>Voltar e escolher outra conta</Text>
        </TouchableOpacity>
      </ScrollView>
    );
  }

  // Entrada (estilo da referência 3): "Bem-vindo de volta!", campos, botão em gradiente, Google e link para criar conta.
  const isCreate = mode === 'criar';
  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: '#0a0a0c' }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <Background />
        <Text style={styles.welcome}>{isCreate ? 'Criar sua conta' : 'Bem-vindo de volta!'}</Text>
        <Text style={styles.subtitle}>{isCreate ? 'Leva menos de um minuto.' : 'Entre para ver o feed da sua TV.'}</Text>

        <Text style={styles.label}>E-mail</Text>
        <TextInput style={styles.input} placeholder="exemplo@gmail.com" placeholderTextColor="#666"
          autoCapitalize="none" keyboardType="email-address" value={email} onChangeText={setEmail} />

        <Text style={styles.label}>Senha</Text>
        <TextInput style={styles.input} placeholder="Mínimo 8 caracteres" placeholderTextColor="#666"
          secureTextEntry value={password} onChangeText={setPassword} />

        {isCreate && (
          <>
            <Text style={styles.label}>Cidade</Text>
            <TextInput style={styles.input} placeholder="Sua cidade" placeholderTextColor="#666"
              value={city} onChangeText={setCity} />
            <Text style={styles.label}>UF</Text>
            <TextInput style={styles.input} placeholder="Ex.: SP" placeholderTextColor="#666"
              autoCapitalize="characters" maxLength={2} value={uf} onChangeText={setUf} />
            <TouchableOpacity style={styles.check} onPress={() => setConsent(!consent)}>
              <Text style={styles.checkText}>{consent ? '☑' : '☐'} Aceito os termos de uso</Text>
            </TouchableOpacity>
          </>
        )}

        <TouchableOpacity style={styles.gradientBtnWrap} disabled={busy} onPress={submitEmail}>
          <LinearGradient colors={['#FFE14D', '#FFB300']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.gradientBtn}>
            {busy ? <ActivityIndicator color="#000" /> : (
              <Text style={styles.gradientBtnText}>{isCreate ? 'Criar conta' : 'Entrar'}</Text>
            )}
          </LinearGradient>
        </TouchableOpacity>

        <View style={styles.dividerRow}>
          <View style={styles.dividerLine} />
          <Text style={styles.dividerText}>Ou</Text>
          <View style={styles.dividerLine} />
        </View>

        <TouchableOpacity style={styles.outlineBtn} disabled={busy} onPress={signInWithGoogle}>
          <Text style={styles.outlineBtnText}>Google</Text>
        </TouchableOpacity>

        <Text style={styles.footerText}>
          {isCreate ? 'Já tem conta? ' : 'Não tem conta? '}
          <Text onPress={() => setMode(isCreate ? 'entrar' : 'criar')} style={styles.footerLink}>
            {isCreate ? 'Entrar' : 'Cadastre-se'}
          </Text>
        </Text>

        <TouchableOpacity onPress={() => setMode('inicio')}>
          <Text style={styles.link}>Voltar</Text>
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#0a0a0c', paddingHorizontal: 24, paddingTop: 64, paddingBottom: 40 },
  container: { flexGrow: 1, backgroundColor: '#0a0a0c', paddingHorizontal: 24, paddingTop: 72, paddingBottom: 40 },
  glow: { position: 'absolute', top: -80, right: -120, width: 320, height: 320, borderRadius: 160, backgroundColor: 'rgba(255,200,0,0.10)' },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  brandSmall: { fontSize: 22, fontWeight: '900', color: '#FFD700', letterSpacing: -0.5 },
  heroCard: { flex: 1, justifyContent: 'center' },
  heroTitle: { fontSize: 44, fontWeight: '800', color: '#fff', lineHeight: 50, letterSpacing: -1 },
  heroText: { fontSize: 15, color: '#9a9aa3', marginTop: 16, lineHeight: 22 },
  bottomBlock: { gap: 12 },
  welcome: { fontSize: 30, fontWeight: '800', color: '#fff', marginTop: 8 },
  title: { fontSize: 26, fontWeight: 'bold', color: '#FFD700', marginBottom: 8 },
  subtitle: { fontSize: 14, color: '#9a9aa3', marginTop: 6, marginBottom: 24 },
  label: { fontSize: 13, color: '#cfcfd6', marginBottom: 6, marginTop: 4 },
  input: { width: '100%', backgroundColor: '#15161c', color: '#fff', borderRadius: 14, borderWidth: 1, borderColor: '#2a2c35', paddingHorizontal: 16, paddingVertical: 14, marginBottom: 14, fontSize: 15 },
  gradientBtnWrap: { width: '100%', marginTop: 8, borderRadius: 999, overflow: 'hidden' },
  gradientBtn: { width: '100%', paddingVertical: 16, alignItems: 'center', justifyContent: 'center', borderRadius: 999 },
  gradientBtnText: { color: '#111', fontWeight: 'bold', fontSize: 16 },
  outlineBtn: { width: '100%', borderWidth: 1, borderColor: '#3a3c46', paddingVertical: 15, borderRadius: 999, alignItems: 'center', marginTop: 4 },
  outlineBtnText: { color: '#fff', fontWeight: '600', fontSize: 15 },
  dividerRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginVertical: 14 },
  dividerLine: { flex: 1, height: 1, backgroundColor: '#2a2c35' },
  dividerText: { color: '#777', fontSize: 12 },
  footerText: { color: '#9a9aa3', fontSize: 14, textAlign: 'center', marginTop: 18 },
  footerLink: { color: '#FFD700', fontWeight: '700' },
  check: { width: '100%', paddingVertical: 8 },
  checkText: { color: '#ddd', fontSize: 14 },
  link: { color: '#9a9aa3', marginTop: 18, textAlign: 'center', textDecorationLine: 'underline' },
});
