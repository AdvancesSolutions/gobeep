import React, { useState, useEffect, useRef } from 'react';
import { Eye, EyeOff, Mail, Lock, User, Tv, ArrowRight, CheckCircle2, Zap, Star, Shield } from 'lucide-react';
import { normalizeKey } from '../../../lib/tvRemote';
import logoSlogan from '../../../../public/Logo Beep TV.png';

interface TVLoginProps {
  onLogin: (user: { name: string; email: string }) => void;
}

type Mode = 'login' | 'register';
type Field = 'email' | 'password' | 'name' | 'confirmPassword' | 'submit' | 'toggleMode';

const PARTICLES = Array.from({ length: 60 }, (_, i) => ({
  id: i,
  x: Math.random() * 100,
  y: Math.random() * 100,
  size: Math.random() * 3 + 1,
  delay: Math.random() * 8,
  duration: Math.random() * 6 + 4,
  opacity: Math.random() * 0.5 + 0.1,
}));

const FEATURES = [
  { icon: Tv, label: 'TV ao Vivo', desc: 'Canais em tempo real' },
  { icon: Zap, label: 'BeepIx', desc: 'Ganhe pontos assistindo' },
  { icon: Star, label: 'Conteúdo Premium', desc: 'Exclusivo para membros' },
  { icon: Shield, label: '100% Seguro', desc: 'Seus dados protegidos' },
];

export default function TVLogin({ onLogin }: TVLoginProps) {
  const [mode, setMode] = useState<Mode>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);
  const [focusedField, setFocusedField] = useState<Field>('email');
  const [mounted, setMounted] = useState(false);
  const [featureIdx, setFeatureIdx] = useState(0);

  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  const confirmRef = useRef<HTMLInputElement>(null);
  const submitRef = useRef<HTMLButtonElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const t = setTimeout(() => setMounted(true), 50);
    return () => clearTimeout(t);
  }, []);

  // Cycle features
  useEffect(() => {
    const t = setInterval(() => setFeatureIdx(i => (i + 1) % FEATURES.length), 3000);
    return () => clearInterval(t);
  }, []);

  // D-Pad navigation via keyboard (TV remote)
  useEffect(() => {
    const fields: Field[] = mode === 'register'
      ? ['name', 'email', 'password', 'confirmPassword', 'submit', 'toggleMode']
      : ['email', 'password', 'submit', 'toggleMode'];

    const getRef = (f: Field) => {
      if (f === 'email') return emailRef;
      if (f === 'password') return passwordRef;
      if (f === 'name') return nameRef;
      if (f === 'confirmPassword') return confirmRef;
      if (f === 'submit') return submitRef;
      if (f === 'toggleMode') return toggleRef;
      return null;
    };

    const onKey = (e: KeyboardEvent) => {
      // Teclado universal (Samsung/LG/Android TV/teclado comum)
      const key = normalizeKey(e);
      const idx = fields.indexOf(focusedField);
      if (key === 'down' || e.key === 'Tab') {
        e.preventDefault();
        const next = fields[(idx + 1) % fields.length];
        setFocusedField(next);
        getRef(next)?.current?.focus();
      } else if (key === 'up') {
        e.preventDefault();
        const prev = fields[(idx - 1 + fields.length) % fields.length];
        setFocusedField(prev);
        getRef(prev)?.current?.focus();
      } else if (key === 'ok') {
        e.preventDefault();
        // OK em qualquer campo de texto avança; OK nos botões executa a ação
        if (focusedField === 'submit') handleSubmit();
        else if (focusedField === 'toggleMode') toggleMode();
        else {
          const next = fields[(idx + 1) % fields.length];
          setFocusedField(next);
          getRef(next)?.current?.focus();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [focusedField, mode, name, email, password, confirmPassword]);

  const toggleMode = () => {
    setMode(m => (m === 'login' ? 'register' : 'login'));
    setError('');
    setSuccess('');
    setFocusedField(mode === 'login' ? 'name' : 'email');
    setTimeout(() => (mode === 'login' ? nameRef : emailRef).current?.focus(), 100);
  };

  const handleSubmit = async () => {
    setLoading(true);
    await new Promise(r => setTimeout(r, 600));
    setLoading(false);
    setSuccess(mode === 'login' ? 'Entrando... 👋' : 'Conta criada! 🎉');
    setTimeout(() => onLogin({ name: name || email.split('@')[0] || 'Usuário', email: email || 'dev@beepapp.com' }), 500);
  };

  const inputClass = (field: Field) =>
    `w-full bg-white/5 border ${focusedField === field ? 'border-[#ffcc00] shadow-[0_0_0_3px_rgba(255,204,0,0.15)]' : 'border-white/10'} rounded-2xl px-5 py-4 text-white text-lg placeholder:text-white/25 outline-none transition-all duration-300 backdrop-blur-sm`;

  const feat = FEATURES[featureIdx];
  const FeatIcon = feat.icon;

  return (
    <div className="fixed inset-0 bg-[#050507] overflow-hidden flex items-center justify-center" style={{ fontFamily: "'Inter', 'SF Pro Display', sans-serif" }}>

      {/* Animated background gradient orbs */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div
          className="absolute rounded-full blur-[120px] opacity-30"
          style={{
            width: '60vw', height: '60vw',
            background: 'radial-gradient(circle, #ffcc00 0%, #ff6b00 50%, transparent 70%)',
            top: '-20%', left: '-15%',
            animation: 'floatOrb1 18s ease-in-out infinite',
          }}
        />
        <div
          className="absolute rounded-full blur-[100px] opacity-20"
          style={{
            width: '50vw', height: '50vw',
            background: 'radial-gradient(circle, #a855f7 0%, #6366f1 50%, transparent 70%)',
            bottom: '-20%', right: '-10%',
            animation: 'floatOrb2 22s ease-in-out infinite',
          }}
        />
        <div
          className="absolute rounded-full blur-[80px] opacity-15"
          style={{
            width: '30vw', height: '30vw',
            background: 'radial-gradient(circle, #06b6d4 0%, transparent 70%)',
            top: '40%', right: '20%',
            animation: 'floatOrb3 15s ease-in-out infinite',
          }}
        />
      </div>

      {/* Particles */}
      {PARTICLES.map(p => (
        <div
          key={p.id}
          className="absolute rounded-full bg-[#ffcc00] pointer-events-none"
          style={{
            left: `${p.x}%`, top: `${p.y}%`,
            width: `${p.size}px`, height: `${p.size}px`,
            opacity: p.opacity,
            animation: `particleFloat ${p.duration}s ${p.delay}s ease-in-out infinite`,
          }}
        />
      ))}

      {/* Grid overlay */}
      <div
        className="absolute inset-0 pointer-events-none opacity-[0.03]"
        style={{
          backgroundImage: 'linear-gradient(#fff 1px, transparent 1px), linear-gradient(90deg, #fff 1px, transparent 1px)',
          backgroundSize: '80px 80px',
        }}
      />

      {/* Content layout: left panel + right form */}
      <div
        className="relative z-10 flex w-full max-w-[1400px] mx-auto px-16 gap-16 items-center"
        style={{
          opacity: mounted ? 1 : 0,
          transform: mounted ? 'none' : 'translateY(30px)',
          transition: 'opacity 0.8s ease, transform 0.8s ease',
        }}
      >

        {/* LEFT PANEL — Brand & Features */}
        <div className="flex-1 flex flex-col gap-10" style={{ maxWidth: 560 }}>

          {/* Logo */}
          <div style={{ animation: 'fadeSlideIn 0.7s ease both' }}>
            <img src={logoSlogan} alt="Beep" className="h-16 w-auto object-contain" style={{ filter: 'drop-shadow(0 0 30px rgba(255,204,0,0.5))' }} />
          </div>

          {/* Headline */}
          <div style={{ animation: 'fadeSlideIn 0.7s 0.15s ease both' }}>
            <h1 className="text-6xl font-black text-white leading-[1.05] tracking-tight">
              Entretenimento<br />
              <span style={{ background: 'linear-gradient(135deg, #ffcc00, #ff9d00, #ff6b00)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>
                ao seu alcance.
              </span>
            </h1>
            <p className="mt-4 text-white/50 text-xl leading-relaxed font-light">
              TV ao vivo, enquetes interativas e BeepIx — tudo em uma experiência unificada.
            </p>
          </div>

          {/* Rotating feature badge */}
          <div
            key={featureIdx}
            className="flex items-center gap-5 bg-white/5 border border-white/10 rounded-2xl px-6 py-5 backdrop-blur-sm"
            style={{ animation: 'fadeSlideIn 0.5s ease both', boxShadow: '0 8px 40px rgba(0,0,0,0.3)' }}
          >
            <div className="w-14 h-14 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: 'linear-gradient(135deg, #ffcc00, #ff9d00)' }}>
              <FeatIcon size={26} color="#000" />
            </div>
            <div>
              <div className="text-white font-black text-xl">{feat.label}</div>
              <div className="text-white/50 text-base mt-0.5">{feat.desc}</div>
            </div>
          </div>

          {/* Feature dots */}
          <div className="flex gap-2" style={{ animation: 'fadeSlideIn 0.7s 0.4s ease both' }}>
            {FEATURES.map((_, i) => (
              <div
                key={i}
                className="rounded-full transition-all duration-500"
                style={{
                  width: i === featureIdx ? 28 : 8, height: 8,
                  background: i === featureIdx ? '#ffcc00' : 'rgba(255,255,255,0.2)',
                }}
              />
            ))}
          </div>

          {/* Stats row */}
          <div className="flex gap-8" style={{ animation: 'fadeSlideIn 0.7s 0.5s ease both' }}>
            {[['500K+', 'Usuários ativos'], ['150+', 'Canais ao vivo'], ['12M', 'BeepIx distribuídos']].map(([val, label]) => (
              <div key={label}>
                <div className="text-3xl font-black" style={{ background: 'linear-gradient(135deg, #ffcc00, #ff9d00)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>{val}</div>
                <div className="text-white/40 text-sm mt-1">{label}</div>
              </div>
            ))}
          </div>
        </div>

        {/* RIGHT PANEL — Form */}
        <div
          className="flex-shrink-0"
          style={{
            width: 520,
            animation: 'fadeSlideIn 0.7s 0.1s ease both',
          }}
        >
          <div
            className="rounded-3xl p-10 relative overflow-hidden"
            style={{
              background: 'rgba(255,255,255,0.04)',
              border: '1px solid rgba(255,255,255,0.09)',
              backdropFilter: 'blur(40px)',
              boxShadow: '0 40px 120px rgba(0,0,0,0.6), inset 0 1px 0 rgba(255,255,255,0.08)',
            }}
          >
            {/* Inner glow top */}
            <div className="absolute top-0 left-0 right-0 h-px" style={{ background: 'linear-gradient(90deg, transparent, rgba(255,204,0,0.4), transparent)' }} />

            {/* Tab switcher */}
            <div className="flex bg-white/5 rounded-2xl p-1.5 mb-8 border border-white/5">
              {(['login', 'register'] as Mode[]).map(m => (
                <button
                  key={m}
                  onClick={() => { setMode(m); setError(''); setFocusedField(m === 'login' ? 'email' : 'name'); }}
                  className="flex-1 py-3 rounded-xl font-bold text-base transition-all duration-300"
                  style={mode === m ? {
                    background: 'linear-gradient(135deg, #ffcc00, #ff9d00)',
                    color: '#000',
                    boxShadow: '0 4px 20px rgba(255,204,0,0.35)',
                  } : {
                    color: 'rgba(255,255,255,0.4)',
                  }}
                >
                  {m === 'login' ? 'Entrar' : 'Criar conta'}
                </button>
              ))}
            </div>

            {/* Error / Success */}
            {error && (
              <div className="mb-5 flex items-center gap-3 bg-red-500/10 border border-red-500/30 rounded-xl px-4 py-3" style={{ animation: 'fadeSlideIn 0.3s ease both' }}>
                <div className="w-2 h-2 rounded-full bg-red-400 flex-shrink-0" />
                <span className="text-red-300 text-sm font-medium">{error}</span>
              </div>
            )}
            {success && (
              <div className="mb-5 flex items-center gap-3 bg-green-500/10 border border-green-500/30 rounded-xl px-4 py-3" style={{ animation: 'fadeSlideIn 0.3s ease both' }}>
                <CheckCircle2 size={16} className="text-green-400 flex-shrink-0" />
                <span className="text-green-300 text-sm font-medium">{success}</span>
              </div>
            )}

            {/* Fields */}
            <div className="flex flex-col gap-4">

              {mode === 'register' && (
                <div className="relative" style={{ animation: 'fadeSlideIn 0.3s ease both' }}>
                  <User size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-white/30 pointer-events-none" />
                  <input
                    ref={nameRef}
                    value={name}
                    onChange={e => setName(e.target.value)}
                    onFocus={() => setFocusedField('name')}
                    placeholder="Seu nome completo"
                    className={inputClass('name')}
                    style={{ paddingLeft: 48 }}
                  />
                </div>
              )}

              <div className="relative">
                <Mail size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-white/30 pointer-events-none" />
                <input
                  ref={emailRef}
                  type="email"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  onFocus={() => setFocusedField('email')}
                  placeholder="seu@email.com"
                  className={inputClass('email')}
                  style={{ paddingLeft: 48 }}
                />
              </div>

              <div className="relative">
                <Lock size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-white/30 pointer-events-none" />
                <input
                  ref={passwordRef}
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  onFocus={() => setFocusedField('password')}
                  placeholder="Senha"
                  className={inputClass('password')}
                  style={{ paddingLeft: 48, paddingRight: 52 }}
                />
                <button
                  onClick={() => setShowPassword(v => !v)}
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-white/30 hover:text-white/60 transition-colors"
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>

              {mode === 'register' && (
                <div className="relative" style={{ animation: 'fadeSlideIn 0.3s ease both' }}>
                  <Lock size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-white/30 pointer-events-none" />
                  <input
                    ref={confirmRef}
                    type={showConfirm ? 'text' : 'password'}
                    value={confirmPassword}
                    onChange={e => setConfirmPassword(e.target.value)}
                    onFocus={() => setFocusedField('confirmPassword')}
                    placeholder="Confirmar senha"
                    className={inputClass('confirmPassword')}
                    style={{ paddingLeft: 48, paddingRight: 52 }}
                  />
                  <button
                    onClick={() => setShowConfirm(v => !v)}
                    className="absolute right-4 top-1/2 -translate-y-1/2 text-white/30 hover:text-white/60 transition-colors"
                  >
                    {showConfirm ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              )}

              {mode === 'login' && (
                <button
                  ref={toggleRef as any}
                  className="text-right text-sm text-[#ffcc00]/70 hover:text-[#ffcc00] transition-colors font-medium"
                  onClick={() => setFocusedField('toggleMode')}
                  onFocus={() => setFocusedField('toggleMode')}
                >
                  Esqueceu a senha?
                </button>
              )}

              {/* Submit */}
              <button
                ref={submitRef}
                onClick={handleSubmit}
                onFocus={() => setFocusedField('submit')}
                disabled={loading}
                className="relative w-full py-5 rounded-2xl font-black text-lg text-black overflow-hidden transition-all duration-300 active:scale-[0.98] mt-2"
                style={{
                  background: loading
                    ? 'rgba(255,204,0,0.4)'
                    : 'linear-gradient(135deg, #ffcc00 0%, #ff9d00 60%, #ff6b00 100%)',
                  boxShadow: loading ? 'none' : '0 8px 40px rgba(255,153,0,0.45), 0 2px 0 rgba(255,255,255,0.2) inset',
                  outline: focusedField === 'submit' ? '3px solid rgba(255,204,0,0.6)' : 'none',
                  outlineOffset: 3,
                }}
              >
                {loading ? (
                  <span className="flex items-center justify-center gap-3">
                    <svg className="animate-spin w-5 h-5" viewBox="0 0 24 24" fill="none">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
                    </svg>
                    {mode === 'login' ? 'Entrando...' : 'Criando conta...'}
                  </span>
                ) : (
                  <span className="flex items-center justify-center gap-3">
                    {mode === 'login' ? 'Entrar na BeepApp' : 'Criar minha conta'}
                    <ArrowRight size={20} />
                  </span>
                )}
              </button>
            </div>

            {/* Divider */}
            <div className="flex items-center gap-4 my-7">
              <div className="flex-1 h-px bg-white/10" />
              <span className="text-white/25 text-sm">ou acesse com</span>
              <div className="flex-1 h-px bg-white/10" />
            </div>

            {/* Social buttons */}
            <div className="flex gap-3">
              {[{ label: '🍎 Apple', id: 'apple' }, { label: '🔵 Google', id: 'google' }, { label: '📱 QR Code', id: 'qr' }].map(({ label, id }) => (
                <button
                  key={id}
                  className="flex-1 py-3.5 rounded-xl text-sm font-bold text-white/60 hover:text-white hover:bg-white/10 border border-white/8 transition-all duration-200"
                  style={{ background: 'rgba(255,255,255,0.04)' }}
                >
                  {label}
                </button>
              ))}
            </div>

            {/* Bottom link */}
            <div className="text-center mt-6">
              <span className="text-white/35 text-sm">
                {mode === 'login' ? 'Não tem uma conta? ' : 'Já tem uma conta? '}
              </span>
              <button
                ref={mode === 'register' ? toggleRef : undefined}
                onFocus={() => setFocusedField('toggleMode')}
                onClick={toggleMode}
                className="text-[#ffcc00] text-sm font-bold hover:underline"
              >
                {mode === 'login' ? 'Criar conta grátis' : 'Entrar agora'}
              </button>
            </div>

            {/* Bottom glow */}
            <div className="absolute bottom-0 left-0 right-0 h-px" style={{ background: 'linear-gradient(90deg, transparent, rgba(255,204,0,0.2), transparent)' }} />
          </div>

          {/* TV hint */}
          <div className="flex items-center justify-center gap-3 mt-5">
            <div className="flex items-center gap-2 text-white/20 text-sm">
              <span>▲▼</span><span>Navegar</span>
            </div>
            <div className="w-1 h-1 rounded-full bg-white/20" />
            <div className="flex items-center gap-2 text-white/20 text-sm">
              <span>⏎</span><span>Confirmar</span>
            </div>
          </div>
        </div>
      </div>

      <style>{`
        @keyframes floatOrb1 {
          0%, 100% { transform: translate(0, 0) scale(1); }
          33% { transform: translate(5%, 8%) scale(1.05); }
          66% { transform: translate(-3%, 4%) scale(0.97); }
        }
        @keyframes floatOrb2 {
          0%, 100% { transform: translate(0, 0) scale(1); }
          40% { transform: translate(-6%, -5%) scale(1.08); }
          70% { transform: translate(4%, -8%) scale(0.95); }
        }
        @keyframes floatOrb3 {
          0%, 100% { transform: translate(0, 0); }
          50% { transform: translate(-8%, 6%); }
        }
        @keyframes particleFloat {
          0%, 100% { transform: translateY(0) scale(1); opacity: var(--op, 0.2); }
          50% { transform: translateY(-30px) scale(1.2); opacity: 0.5; }
        }
        @keyframes fadeSlideIn {
          from { opacity: 0; transform: translateY(16px); }
          to { opacity: 1; transform: translateY(0); }
        }
      `}</style>
    </div>
  );
}
