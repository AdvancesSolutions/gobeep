# Changelog — BeepApp (AppMobile / Expo·EAS)

Registro de melhorias por sessão. Validação: `tsc --noEmit` (0 erros nos arquivos alterados) + `expo export` (OK, bundle gerado).

## 2026-12-14 — v1.0.12 (mobile): revisão das telas principais

### `app/(tabs)/index.tsx` (Início)
- Acentos e pontuação corrigidos nos textos visíveis (Sessões, Missões, Baú, Notificações, comentário, "atrás", "Usuário").
- Saudação por horário: Bom dia / Boa tarde / Boa noite (antes era sempre "Boa tarde").
- Baú de missões paga em "pts", igual ao contador do topo (antes dizia "Bips").
- Botões só com ícone (sino, chat, perfil, voltar ao topo) ganharam rótulo de acessibilidade.

### `app/(tabs)/profile.tsx`
- Local "São Paulo" com acento nos dispositivos conectados.
- Botão de trocar foto com rótulo de acessibilidade.

### Outras telas (acessibilidade)
- `social.tsx`: curtir, comentar e compartilhar com rótulo.
- `wallet.tsx` e `bets.tsx`: botões de fechar (X) com rótulo "Fechar".
- `index.tsx`: botões de extrato e transferir do cartão com rótulo.
- `chat/[stationId].tsx`: botão de buzz com rótulo.
- `stationprofile.tsx`: botão de abrir link com rótulo.
- `ranking.tsx`: botão de voltar com rótulo; "Bips acumulados" virou "pts acumulados".
- `recognition/audio.tsx`: fechar a conquista com rótulo.
- `audio-director.tsx`: menu "Mais opções" com rótulo.
- `chat/[stationId].tsx`, `tv-chat.tsx`: enviar mensagem com rótulo.
- `index.tsx` (login): seta "Continuar" e "Adicionar interesse" com rótulo.

### Validação
- `tsc --noEmit`: 0 erros.
- Build release e instalação: ver a conversa do dia.

## 2026-10-20 (2) — Banners + painel AppAdmin ligados ao backend central

### `GET /banners/active` (fecha o 404 que a TV ignorava)
- **`AppServer/server.js`**: rota pública usada por `TVHome.fetchActiveBanners`
  lê `banners.json` (fallback `Servidor/banners.json`), filtra `active !== false`,
  `imageUrl` presente e a janela `startDate`/`endDate`.
- CRUD do painel: `GET|POST /admin/banners` (upsert por `id`),
  `PATCH /admin/banners/:id/toggle`, `DELETE /admin/banners/:id` — toda mutação
  emite `banners_updated` (TV filtra ativos, AppAdmin guarda a lista).

### Painel AppAdmin completo no AppServer
- `GET|POST /admin/config` persiste em `admin_config.json` e emite
  `tv_config_update` para as TVs.
- `GET|DELETE /admin/logs` (log em memória) + relay de `tv_error_reported`
  vindo da TV.
- `POST /admin/command {action, payload, pin?}` → `tv_remote_command`
  (`toast_message`, `reload_tv`, `force_channel`, `reaction_storm`); a ação
  `add_beepix_pin` credita saldo direto e emite `beepix_sync` na sala.
- Rotas de canais do painel: `GET|POST /admin/channels`,
  `/admin/channels/toggle`, `/admin/channels/set-all`,
  `/admin/channels/test-streams` (lotes de 25, `autoFilter` desativa os que
  falham) — gravam `channels.json` e emitem `channels_updated`.
- `GET /admin/users` · `GET /admin/layouts` → `[]`.

### Validação desta sessão
- `node AppServer/test_integration.cjs` → **69/69 OK** (bloco [14] novo cobre
  banners CRUD, config, comando remoto recebido pela TV e `add_beepix_pin`;
  `BANNERS_FILE`/`CONFIG_FILE` isolados em `/tmp` nos testes).
- Smoke E2E no navegador (TV em `localhost:5174` + AppServer 3002): modal
  "Vincular Mobile" aberto, PIN `453282`, celular simulado pareou
  (`pair_success` + `paired`), **TV mostrou "Celular conectado!" e
  "Celular Vinculado!"**; depois `POST /admin/command add_beepix_pin`
  apareceu ao vivo na TV (SALDO BEEPIX 250).
- Pacotes: `.wgt` **assinado** reempacotado com o core atual (a CLI Tizen
  existe em `D:\tizen-studio`, só não estava no PATH), `.ipk` webOS e
  `.aab`/`.apk` Android TV regenerados.

## 2026-10-20 — Integração total app ↔ TVs (Tizen/webOS/Android TV)

### Heartbeat corrigido (bug que travava o indicador de TV online)
- **`SocketContext.tsx`** (`sendPing`): o loop de heartbeat capturava o `pairStatus`
  do primeiro render (`'idle'`) e **nunca enviava `ping_tv`** — o status online só
  mudava se algum evento externo chegasse. Agora usa `pairStatusRef` e continua
  pingando enquanto houver PIN pendente, permitindo auto-recuperação quando a TV
  volta (o `tv_status {online:true}` restaura o estado `paired`).
- **`pairTV`/`autoPair`**: limpam timeout/ack da tentativa anterior (o timer antigo
  derrubava a tentativa nova com "Tempo esgotado").

### QR Code da TV → deep link funciona de verdade
- **`app.json`**: scheme `appmobile` → **`beepapp`** (o QR da TV gera
  `beepapp://sync?pin=…` e o deep link de canal `beepapp://watch` — antes nenhum
  abria o app).
- **`AndroidManifest.xml`**: intent-filter com os dois schemes (`beepapp` +
  `appmobile`, compatibilidade).
- **`app/sync.tsx`** (novo): rota do deep link `beepapp://sync` — escaneou o QR
  pela câmera do sistema, o app abre e **pareia sozinho**, indo para a home já
  vinculado.
- **`app/watch.tsx`** (novo): rota `beepapp://watch?channel=ID` — troca o canal
  na TV pareada e volta ao fluxo.

### Multi-TV e reconexão
- **`SocketContext.tsx`**: persistência de **todas as TVs pareadas**
  (`pins: []`, compatível com o formato antigo) — na reconexão re-pareia cada PIN;
  `selectTV` move o heartbeat para a TV ativa.
- **`chat/[stationId].tsx`**: filtro por `stationId` (mensagens de estação não
  entram no chat da TV) e `off('chat_message', handler)` nominado — antes um
  `off()` geral **matava o listener do chat da TV** do SocketContext.

### Backend (contrato completo)
- **`AppServer/server.js`** implementado de ponta a ponta (salas por PIN,
  pareamento com espera, heartbeat, chat/estações, favoritos, enquetes, Beepix,
  stats, FX, anúncios, dashboards, `/qr.png`, `/saldo`). Ver
  `AppServer/README.md`. Teste: `node AppServer/test_integration.cjs` (69/69) +
  `Servidor/test_client.js` + `AppMobile/test_multitv.cjs` passando.

## 2026-08-12 — Sessão de evolução (pareamento + atualizações)

### Pareamento robusto
- **`PairingContainer.tsx`**: tela única de pareamento. QR tolerante (`beep://pair?pin=` ou PIN puro); re-scan automático; controle de torch (lanterna); feedback de status ("Pareado! ✓ TV Online").
- **`SocketContext.tsx`** (`pairTV`): validação do PIN com regex `^\d{6}$`; ack/timeout de 8s (evita "pareado falso" se o servidor não emitir confirmação); estados `pairStatus` / `pairError`.

### Heartbeat TV ↔ celular
- **`SocketContext.tsx`**: loop de `ping_tv` a cada 5s com timeout de 3s; escuta `pong_tv` e `pair_lost`; expõe `tvOnline` para a UI.
- **`TVRemote.tsx`**: indicador 🟢/🔴 "TV Online" baseado em `tvOnline`.

### Persistência de pareamento
- **`SocketContext.tsx`**: `AsyncStorage` salva `pin`/`room` no `pair_success`; re-pareia automaticamente no `connect`; limpa ao `resetPair`. O celular continua pareado após reinício do app.

### EAS Update sob demanda
- **`app/diagnostics.tsx`**: tela de diagnóstico com botão "Verificar e instalar atualização" usando `checkForUpdateAsync` + `fetchUpdateAsync` + `reloadAsync` (canal `preview`).

### Controle remoto: troca de canal pela TV (sessão 2026-08-13)
- **`SocketContext.tsx`**: adiciona `requestChannels`, `channels` e `changeChannelById`; pede a lista de canais à TV (`request_channels`) automaticamente quando o `pong_tv` indica que a TV ficou online; emite `tv_channel_changed` com `channelId` ao trocar.
- **`TVRemote.tsx`**: substitui o botão fixo "Enviar Ao Vivo" por uma lista real dos canais da TV (responde ao `channels_list`), rolável, com toque para trocar o canal ativo na TV.

### Chat ao vivo compartilhado (sessão 2026-08-13)
- **`SocketContext.tsx`**: adiciona `sendChat` e `chatMessages`; escuta `chat_message` e mantém as últimas 50 mensagens.
- **`TVRemote.tsx`**: seção "Chat ao Vivo" com lista de balões (Eu/TV) e campo de texto para enviar mensagens à TV em tempo real.

### Controle remoto do vídeo (sessão 2026-08-13)
- **`SocketContext.tsx`**: adiciona `sendControl`; emite `tv_control` com ações play/pause/volup/voldown/mute/unmute.
- **`TVRemote.tsx`**: seção "Controle do Vídeo" com botões Play/Pause/Vol+/Vol-/Mute/Unmute.

### Votações em tempo real (sessão 2026-08-13)
- **`SocketContext.tsx`**: adiciona `votePoll` e `castVote`; escuta `vote_start`/`vote_results` da TV.
- **`TVRemote.tsx`**: seção "Votação" que aparece quando a TV abre enquete; mostra opções com barras de porcentagem ao vivo e permite votar por toque (desabilita após encerrar).

### D-Pad virtual (sessão 2026-08-13)
- **`SocketContext.tsx`**: adiciona `sendKey`; emite `tv_keypress` com a tecla (ArrowLeft/Right/Up/Down/Enter/Backspace).
- **`TVRemote.tsx`**: seção "D-Pad (espelha na TV)" com grade visual de setas + OK + Back que envia `tv_keypress`.

### Continue assistindo cruzado (sessão 2026-08-13)
- **`SocketContext.tsx`**: adiciona `nowWatching` e `setNowWatching`; escuta `now_watching` (TV↔celular) e emite para sincronizar o canal atual.
- **`TVRemote.tsx`**: card "Assistindo agora" no topo quando a TV está com um canal; botões "Continuar na TV" (troca canal via `changeChannelById`) e "Sincronizar" (reenvia `now_watching`).

### Feed de reações no celular (sessão 2026-08-13)
- **`SocketContext.tsx`**: adiciona `reactionFeed`; escuta `reaction_feed` (agregado TV+celular do servidor). `sendReaction` agora é escutado pelo servidor (antes era perdido).
- **`TVRemote.tsx`**: seção "Feed de Reações" com contagem por emoji (chips) e lista das 12 mais recentes; o grid de emojis abaixo continua enviando reações.

### Companion de estatísticas (sessão 2026-08-13)
- **`SocketContext.tsx`**: adiciona `stats` e `getStats`; escuta `stats` (do servidor) e emite `get_stats` ao parear e no botão atualizar.
- **`TVRemote.tsx`**: seção "Estatísticas" com cards de Reações / Canais / Minutos assistidos, saldo Beepix e botão "Atualizar".

### Notificação TV online/offline (sessão 2026-08-13)
- **`SocketContext.tsx`**: escuta `tv_status` {online}; atualiza `tvOnline`, re-pede canais (`request_channels`) quando a TV volta e limpa erro de pareamento.
- **`TVRemote.tsx`**: toast temporário "📺 TV Online!" (verde) / "📴 TV Offline" (vermelho) ao detectar mudança de status da TV.

### Perfil único Beepix (sessão 2026-08-13)
- **`SocketContext.tsx`**: adiciona `beepix` e `getBeepix`; escuta `beepix_sync` (saldo absoluto do servidor) e emite `beepix_get` ao parear.
- **`TVRemote.tsx`**: card "Perfil Beepix" com saldo (formatado pt-BR) e botão "Sincronizar".

### Auto-vínculo por rede (sessão 2026-08-13)
- **`SocketContext.tsx`**: adiciona `autoPair`; emite `auto_pair` e resolve no ack/timeout.
- **`PairingContainer.tsx`**: botão "⚡ Auto-vincular na mesma rede (sem PIN)" que dispara `autoPair`.

### Deep link compartilhar (sessão 2026-08-13)
- **`SocketContext.tsx`**: importa `Linking`; listener captura `beepapp://watch?channel=ID` e chama `changeChannelById` (ou guarda em `pendingDeepLinkRef` se não pareado ainda).
- **`TVRemote.tsx`**: botão "📤" em cada canal que gera o link e usa `Share.share`.

### 1 celular várias TVs (sessão 2026-08-13)
- **`SocketContext.tsx`**: `pairedTVs`/`activePin`/`selectTV`; todas as funções de comando anexam `pin: activePin`; listener `paired` registra a TV.
- **`TVRemote.tsx`**: seletor horizontal de TVs pareadas (chips).
- **`TVApp.tsx`**: em `handlePairingRequest` emite `register_tv` com `{ pin }`.
- Removidos `PairingScreen.tsx` e `CameraScanner.tsx` (telas duplicadas/órfãs, sem referências). `PairingContainer` é a tela única.

### Correções de UI / Onboarding (sessão 2026-08-14)
- **`global.css`**: `--primary` (light) padronizado para `45 100% 50%` (exatamente `#ffcc00`), igual ao FAB e ao amarelo dos cards. Removeu tom laranjado divergente (`40 90% 38%`).
- **`components/CustomTabBar.tsx`**: botão "TV — Imagem" do FAB corrigido de `#d99b00` → `#ffcc00` (amarelo único). FAB central ocultado durante o Onboarding (lê `beep_onboarded`).
- **`app/_layout.tsx`**: `useColorScheme` agora vem do `nativewind` (aplica classe `dark` no root); `ThemeProvider` (react-navigation) alterna Dark/Light dinamicamente; lê `beep_theme` salvo no onboarding e sincroniza; adicionada `Stack.Screen name="chat"` (corrige botão de Chat do header que não navegava).
- **`app/index.tsx` (Onboarding)**: indicador de steps reforçado (segmento ativo em `#ffcc00` com glow); animação de pulso (`stepPulse`) no indicador 3/3 para sinalizar conclusão.
- **`app/(tabs)/wallet.tsx`**: corrigido `width` indefinido (ReferenceError que impedia abrir a tela) — agora extraído de `Dimensions.get('window')`.
- **`app/(tabs)/social.tsx`**: feed com 8 posts fake (mock) para testar rolagem; cards com `bg-card border-2 shadow-lg` para contraste.

### Deploy
- `eas_update.sh` / `eas_update.ps1`: valida `tsc` e roda `eas update --channel preview --platform android --auto`. Requer `eas login` no ambiente do usuário ( indisponível no Linux do agente).
- **Pendente**: `eas login` + execução dos scripts no Windows/ambiente com credencial EAS.

## Notas de ambiente
- Build do AppMobile no Linux exigiu `npm install lightningcss-linux-x64-gnu --no-save` (binding win32 não roda em Linux).
- Compartilhamento CIFS `//192.168.15.3/D$` montado em `/mnt/d_trabalho_pdcase` (requer `LocalAccountTokenFilterPolicy=1` no Windows + senha de conta local + NOPASSWD p/ `mount.cifs` no Linux).
