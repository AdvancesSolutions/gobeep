# Changelog — BeepApp

Registro de melhorias por sessão. Builds validados com `tsc --noEmit` (0 erros nos arquivos alterados) + `vite build` (OK) + features confirmadas no bundle.

## 2026-10-20 — Publicação (Samsung / LG / Backend)

| Destino | Status | Artefato |
|---|---|---|
| **Samsung Tizen** | ✅ **Instalado e lançado** em `UN43DU7700GXZD` (`192.168.15.29:26101`), app `BeepTV0001.BeepTV`, pid 947 | `AppTV/dist/tizen/BeepTV-1.0.0-tizen.wgt` |
| **LG webOS** | ⚠️ Pacote **pronto** (reempacotado com `disableBackHistoryAPI: true`), mas a TV `192.168.15.10` (MAC `58:96:0A` = LG) está com **todas as portas fechadas** → Developer Mode desligado. Sem porta 22/9922 aberta, `ares-install` não tem como entrar. | `AppTV/dist/webos/BeepTV-1.0.0-webos.ipk` |
| **Backend `api.gobeep.com.br`** | ❌ **Nada a publicar** (ver abaixo) | — |

### Por que NÃO publicar os canais no backend
- Nenhum código do backend mudou nesta sessão (as mudanças são todas em `AppWeb/src`). O `/admin/config` de produção é **idêntico** ao `defaultConfig` local → mesmo `server.js`.
- Diferença de dados: local `285` canais (276 ativos) vs produção `276` (276 ativos). Por **nome** (URL tem token que rotaciona, comparação por URL gera falso positivo): a produção tem **0 canais que não existem no local** — a lista local é superconjunto exato; os 9 extras estão todos `active=false`.
- Teste de vida das 60 URLs divergentes: **51 vivas nas duas versões, 0 vivas só no local, 1 viva só na produção (`TV Natal`), 8 mortas nas duas**.
- Conclusão: publicar a lista local **não conserta nenhum canal** e **quebraria o `TV Natal`**. Decisão: manter a produção como está.

### Correções de documentação feitas nesta sessão
- `disableBackHistoryAPI` é **webOS-only**; no Tizen vale só o `preventDefault()` do JS (o `.wgt` não contém `appinfo.json`).
- A "build 720p para Samsung" **não surte efeito na Samsung** (ver item 3 abaixo) e está orfã do pipeline `AppTV`.
- Bug real corrigido: `AppTV/platforms/webos/appinfo.json` estava com `disableBackHistoryAPI: false` — o fix nunca tinha entrado no `.ipk` da LG.

## 2026-10-20 — Sessão Samsung (fluidez + autoplay + controle remoto universal)

### 1. CORRIGIDO — "Pressione OK para iniciar o vídeo. O autoplay foi bloqueado pela TV"
- **`TVPlayer.tsx` reescrito.** Antes: `play()` com som era a única tentativa → Samsung/LG bloqueiam, e a tela preta de "Pressione OK" aparecia em todo canal.
- **Agora em 3 estágios:** (1) tenta tocar **com som**; (2) se recusar, toca **MUDO** (sempre permitido pelo engine) e mostra um aviso discreto "🔇 Pressione qualquer tecla para ativar o som"; (3) o **1º gesto real do controle** (qualquer tecla) desmuta e continua. A tela cheia de "Pressione OK" só aparece se até o play mudo for recusado.
- O gesto de desbloqueio roda em **capture phase no `window`** e faz `stopPropagation()`, então a tecla que libera o vídeo **não** dispara zap/menu por engano.
- `<video>` ganhou `preload="auto"` e `disablePictureInPicture`.

### 2. CONTROLE REMOTO 100% FUNCIONAL em Samsung, LG, Android TV e navegador
- **Novo módulo `src/lib/tvRemote.ts`**: `normalizeKey()` traduz tudo para um vocabulário único (`up/down/left/right/ok/back/exit/play/pause/playPause/stop/volumeUp/volumeDown/mute/channelUp/channelDown/red/green/yellow/blue/digit0-9`).
  - **Samsung (Tizen)**: `Return` 10009, `Enter` 10181, `Exit` 10182, pause 19, play 415, play/pause 10252, volume 447/448/449, canal 427/428.
  - **LG (webOS)**: `GoBack` 461, play 415, stop 413, volume 447/448/449, teclas coloridas 403-406.
  - **Android TV**: `Back` 4, DPAD 19-22, center 23, volume 24/25, mute 164, play/pause 85.
  - **`registerTVRemoteKeys()`** (`main.tsx`): registra as teclas coloridas via `tizen.tvinputdevice` — sem isso a Samsung **nunca** entrega Red/Green/Yellow/Blue ao app.
- **`TVClient.tsx`**: o bloqueio de saída agora cobre todas as marcas (antes só keyCode 461 = LG; Samsung retornava do app no meio do vídeo). O bloqueio é **JS puro** (`preventDefault` no `keydown` de `10009`/`461`), que é o que vale nas duas marcas.
- **`disableBackHistoryAPI: true`** — propriedade **exclusiva do `appinfo.json` da webOS (LG)**, que faz o `history.back()` ser ignorado e entrega o evento ao JS. **Não existe no Tizen**: o Samsung usa `config.xml`, e o wgt nem sequer embute `appinfo.json`. Na Samsung quem segura a tecla Return é só o `preventDefault()` do JS — por isso `TVClient.tsx` é a peça que realmente resolve o bug nas duas marcas.
  - **Bug encontrado e corrigido nesta sessão**: `AppTV/platforms/webos/appinfo.json` (o manifest que o `package-webos.ps1` sobrepõe ao do core) estava com `"disableBackHistoryAPI": false` — o fix nunca tinha entrado no `.ipk` da LG. Agora é `true` e o pacote foi reempacotado.
- **Novos atalhos no player**: `Vol+`/`Vol-`/`Mute` com feedback na tela, `Play/Pause/Stop`, `Channel +/-` para trocar de canal.
- **Busca da TV corrigida**: os handlers engoliam as letras digitadas (`preventDefault()` cego + throttle de 85ms). Agora `isTypingTarget()` preserva a digitação e o throttle só vale para o D-Pad.
- **Salto direto por número**: digite os dígitos do controle na Home → badge "12 — OK para abrir o canal".
- `TVLogin.tsx`: navegação por setas/OK normalizada (funciona no Magic Remote, no remoto Samsung e no D-Pad do celular).

### 3. PERFORMANCE — Samsung/LG sem travas
- **Canais carregam em paralelo** (`TVApp.loadChannels`): antes testava 4 URLs **em sequência** com timeout de 3.5s (até 14s de tela travada se a primeira falhasse). Agora `Promise.all` + vence a primeira resposta. Playlists fallback também em paralelo.
- **Cache-buster removido** do carregamento normal (`?t=Date.now()` forçava refetch completo a cada boot); aplicado só quando o servidor avisa `channels_updated`.
- **Socket em WebSocket primeiro** (`['websocket','polling']`): o handshake em polling custava 1-3s extras por conexão na TV. Heartbeat 5s → 15s.
- **HLS**: `capLevelToPlayerSize: true` (não baixa 4K/1080p para um player de 320x180), `lowLatencyMode` só no modo Turbo, buffers enxutos, retries mais curtos. Web Worker mantido (alivia a CPU da TV).
- **Anti-travamento em 2 níveis**: 1º `hls.startLoad()` + play; se travar de novo em <30s, destrói e recarrega o stream do zero. Recuperação de erro de mídia também passou a recarregar após 2 falhas.
- **EPG com janela de renderização**: o Mini EPG desenhava **todos** os canais (centenas de `<img>`) a cada tecla. Agora só os 36 próximos do foco, com `loading="lazy"` e scroll-into-view do item focado.
- **Canvas dos efeitos FX** (Matrix/Confetti): renderiza a 60% da resolução e ~30fps — antes era 1920x1080 @60fps, impossível de sustentar nas TVs de 2015-2019.
- **Cursor do Magic Mouse**: removido o `animate-ping` que continuava rodando em GPU mesmo com o cursor invisível; removido o `cursorRef` duplicado que quebrava o ponteiro.
- **Overlay vermelho de crash removido** (`main.tsx`): qualquer warning de promise/socket pintava a tela inteira de vermelho e parecia travamento. Erros agora vão só para o `console.error`; erros fatais continuam sendo capturados pelo `ErrorBoundary` do player (que tem botão de reload).
- **`<img>` de logos**: `loading="lazy"` + `decoding="async"` nos cards do carrossel/busca.
- **Build 720p (`npm run build:tizen` → `scripts/make-tizen-build.mjs` → `dist_hd_720p`)**: gera um `appinfo.json` com `resolution: 1280x720`. **Limitação esclarecida nesta sessão:** `resolution` é propriedade **só da webOS (LG)** — no Tizen o manifesto é o `config.xml` e o `.wgt` **não embute `appinfo.json`** (verificado abrindo o pacote), então esse valor é ignorado na Samsung. Além disso a Samsung fixa o canvas do app em **1920x1080** nos modelos UHD/FHD (`<feature name="...screen.size.all.1080.1920"/>`), sem API para baixar. **O pipeline real (`AppTV`) usa `core/www` de um `npm run build` comum — nem `dist_hd_720p` é usado nos pacotes `.ipk`/`.wgt`.** Ou seja: a build 720p hoje só seria útil na LG, e está orfã. A fluidez da Samsung vem das otimizações acima (EPG janelado, canvas FX, `capLevelToPlayerSize`, paralelismo), não de resolução.
- **`vite.config.ts`**: `target` inclui `chrome58` para transpilar para os engines Chromium 45-63 das Smart TVs antigas.

## 2026-08-12 — Sessão de evolução (AppWeb + AppMobile)

### AppWeb (React/Vite — TV LG webOS)
- **Fallback de playlist**: `TVHome.tsx` exporta `FALLBACK_PLAYLIST` (Canais Abertos BR, M3U público). `TVApp.loadChannels()` usa o fallback quando `localStorage` está vazio — Home nunca quebra no 1º acesso.
- **Player HLS robusto** (`TVPlayer.tsx` + `TVPlayerView.tsx`): `hls.js` v1.7.0 com fallback nativo; autoplay `muted`; `recoverMediaError()`; overlay "Canal indisponível" em `onError`.
- **TV #2 — Autoplay "Pressione OK"** (`TVPlayer.tsx`): estado `awaitingGesture`; overlay "Pressione OK para iniciar" quando a política de autoplay bloqueia.
- **TV #4 — Empty-state acionável** (`TVApp.tsx` + `TVHome.tsx`): `channelsState` distingue `loading | ready | failed`; botão "➕ Adicionar Lista M3U / Xtream" abre o `PlaylistManager`.
- **TV #6 — Filtro por grupo/categoria** (`TVHome.tsx`): chips de grupos (extraídos de `Channel.group`); `filteredChannels`; navegação por setas; destaque por grupo.
- **Saldo Beepix dinâmico** (`beepixService.ts` + `TVHome`/`TVProfile`): `fetchBeepixBalance()` tenta `GET /saldo` (timeout 4s) com fallback `localStorage`; `formatBeepix()` formata pt-BR. (Backend do endpoint ainda a implementar.)
- **#2 Continue assistindo** (`TVApp` + `TVHome`): último canal salvo em `localStorage['@beepapp_last_channel']`; card "▶️ Continue assistindo" retomável na Home.
- **#5 +X Beepix ao vivo** (`TVApp` + `TVPlayerView` + `TVHome` + `TVProfile`): saldo elevado para estado compartilhado no `TVApp`; evento `tv_score` incrementa + persiste (`storeBalance`); popup "+X Beepix ⚡"; sidebar/perfil mostram saldo em tempo real.
- **#9 Busca funcional** (`TVHome`): botão "Busca" da sidebar abre overlay; filtra canais por nome (case-insensitive); setas navegam, OK assiste, Esc fecha.
- **#8 Skeleton de loading** (`TVHome`): `<ChannelCardSkeleton/>` (card com formato de canal + `animate-pulse`) no carrossel em estado de carregamento.
- **#10 Modo Evento ao vivo** (`TVHome`): `isLiveEvent()` detecta futebol/jogo/show/ao vivo/etc.; badge "🔴 AO VIVO" pulsante + fundo tintado no card; rótulo "🔴 Ao Vivo •" no destaque.
- **#3 Reações com contador** (`TVPlayerView`): emojis iguais nos últimos 4s acumulam em "🔥 x12" no topo; limpa sozinho após inatividade.
- **BUG CRÍTICO CORRIGIDO — tela azul na TV (2026-08-13, pós-deploy)**: `TVApp.tsx` declarava `handleSelect`/`handleMinimize`/`handleMaximize`/`handleClose` como `const` APÓS o `useEffect` de socket que as referenciava na dependência → `ReferenceError: Cannot access 'handleSelect' before initialization` (TDZ) no mount, deixando a tela da TV vazia/azul. Movidas as funções para ANTES do `useEffect`. Validado carregando o bundle no browser com `window.PalmSystem` forjado (reproduz o caminho webOS): antes estourava o erro, depois renderiza a Home normalmente.
- **Correções de TV (sessão 2026-08-13)**: `TVHome.tsx` reescrito — (1) performance com `React.memo` em `ChannelCard`/`SidebarButton` + `useMemo` no filtro de canais; (3) botão "Vincular Mobile" na sidebar com QR Code (API pública `api.qrserver.com`) + PIN 6 dígitos; (5) padding extra no carrossel (`px-20`) para a borda amarela do foco (`scale-105`) não ser cortada. `TVPlayerView.tsx`: barra de controles em `z-50` + `pointer-events-auto` + navegação D-Pad (setas/OK) pelos botões Compartilhar/Momentos/Pontos/Votação/Chat/Minimizar. `TVApp.tsx`: vídeo permanece montado ao minimizar (PiP) + escuta `tv_channel_changed` do celular para trocar de canal + responde `request_channels` com a lista da TV.
- **Chat ao vivo compartilhado (sessão 2026-08-13)** (`TVPlayerView` + `Servidor`): painel de chat no canto direito da TV (abre pelo botão "Chat" na barra / D-Pad index 5) com histórico das últimas 50 mensagens e input para a TV enviar; evento `chat_message` roteia bidirecional TV↔celular no servidor.
- **Controle remoto do vídeo (sessão 2026-08-13)** (`TVPlayerView` + `TVPlayer` + `Servidor`): `TVPlayer` exporta o `<video>` via `videoRefExport`; `TVPlayerView` escuta `tv_control` e aplica play/pause/volume(±0.1)/mute; servidor roteia `tv_control` do celular para a TV. Celular tem botões Play/Pause/Vol+/Vol-/Mute/Unmute.
- **Votações em tempo real (sessão 2026-08-13)** (`TVPlayerView` + `Servidor`): TV abre enquete (pergunta + opções por vírgula) via painel `showVote`; servidor guarda o `poll` por usuário, roteia `vote_start`/`vote_results`/`vote_close` para celular e TV; contagem com barras de porcentagem ao vivo no painel da TV.
- **D-Pad virtual (sessão 2026-08-13)** (`TVPlayerView` + `TVHome` + `Servidor`): celular tem D-Pad visual (setas + OK + Back); servidor roteia `tv_keypress` para a TV; TVPlayerView dispara `KeyboardEvent` sintético (reaproveita o handler de navegação do Magic Remote) e TVHome navega grupos/carrossel e seleciona canal pelo D-Pad.
- **Continue assistindo cruzado (sessão 2026-08-13)** (`TVApp` + `Servidor`): TV emite `now_watching` ao trocar de canal; servidor guarda por usuário e roteia para o celular; celular mostra card "Assistindo agora" com botões "Continuar na TV" (troca canal) e "Sincronizar"; TV também escuta `now_watching` do celular para retomar.
- **Feed de reações no celular (sessão 2026-08-13)** (`SocketContext` + `TVRemote` + `Servidor`): `sendReaction` (celular) e `tv_reaction` (TV) agora atualizam um feed agregado no servidor (`users[pin].reactions`) que é emitido como `reaction_feed` para ambos; celular mostra contagem por emoji + lista recente. Antes o `sendReaction` do celular não era escutado pelo servidor (corrigido).
- **Companion de estatísticas (sessão 2026-08-13)** (`SocketContext` + `TVRemote` + `Servidor`): servidor mantém `users[pin].stats` (reações, canais distintos, tempo de sessão); evento `get_stats` responde `stats` (reactionCount, channelsWatched, watchSeconds, beepix); celular mostra card com reações/canais/minutos/Beepix e botão atualizar. Puxa stats ao parear.
- **Notificação TV online/offline (sessão 2026-08-13)** (`SocketContext` + `TVRemote` + `Servidor`): servidor marca `tvOnline` em `ping_tv` e emite `tv_status` {online} para o celular; no disconnect da TV emite `tv_status` {online:false}. Celular escuta `tv_status`, re-pede canais quando a TV volta e mostra toast "📺 TV Online!" / "📴 TV Offline".
- **Perfil único Beepix (sessão 2026-08-13)** (`SocketContext` + `TVRemote` + `Servidor`): servidor é fonte de verdade do saldo (`users[pin].beepix`); `beepix_get` retorna o saldo persistido e `tv_score` incrementa no servidor e emite `beepix_sync` {beepix} para celular+TV. Celular mostra card "Perfil Beepix" com saldo e botão "Sincronizar"; puxa ao parear.
- **Auto-vínculo por rede (sessão 2026-08-13)** (`SocketContext` + `PairingContainer` + `Servidor`): servidor captura o IP de TV e celular; evento `auto_pair` do celular verifica mesma sub-rede e pareia automaticamente (sem PIN), reusando o PIN da TV se já existir. Botão "⚡ Auto-vincular na mesma rede" na tela de pareamento. Validado com `test_autopair.cjs`.
- **Deep link compartilhar (`beepapp://watch?channel=ID`) (sessão 2026-08-13)** (`SocketContext` + `TVRemote`): `SocketContext` escuta `Linking` (deep link) e, ao receber `beepapp://watch?channel=ID`, troca o canal na TV via `changeChannelById` (se já pareado; senão guarda e aplica ao parear). `TVRemote` adiciona botão "📤" em cada canal que gera o link e usa `Share.share`. **OBS:** o `App.tsx` raiz do AppMobile é apenas tela de OTA e NÃO monta o `SocketContext`/`TVRemote`; o provider real do app deve montar `SocketContext` para o deep link funcionar.
- **1 celular controla várias TVs (sessão 2026-08-13)** (`SocketContext` + `TVRemote` + `TVApp` + `Servidor`): servidor mantém `tvByPin` (pin→socketId da TV) e roteia comandos do celular pela TV alvo (`data.pin`); TV emite `register_tv` com seu PIN ao gerar o pareamento; celular mantém `pairedTVs[]` e `activePin`, envia `pin` em todos os comandos e tem seletor de TV no `TVRemote`. `mobile_pair` aceita string ou objeto. Teste `test_multitv.cjs` isolou 2 TVs (6/6). **Todos os testes passaram.**

### AppMobile (Expo/EAS)
- **Pareamento robusto** (`SocketContext` + `PairingContainer`): validação `^\d{6}$`; ack/timeout 8s; `pairStatus`/`pairError`; QR tolerante (`beep://pair?pin=` ou PIN puro); re-scan; torch. Removidos `PairingScreen.tsx` e `CameraScanner.tsx` (código morto).
- **Heartbeat TV↔celular** (`SocketContext` + `TVRemote`): ping 5s / timeout 3s; indicador 🟢/🔴 "TV Online".
- **Persistência de pareamento** (`SocketContext`): `AsyncStorage` salva `pin`/`room`; re-pareia no `connect`; limpa no `resetPair`.
- **EAS Update sob demanda** (`app/diagnostics.tsx`): botão "Verificar e instalar atualização" (`checkForUpdateAsync` + `fetchUpdateAsync` + `reloadAsync`).
- **Controle remoto: troca de canal pela TV (sessão 2026-08-13)** (`SocketContext` + `TVRemote`): `TVRemote` lista os canais reais da TV (via `requestChannels`/`channels_list`) e troca o canal ativo por toque (`changeChannelById` → `tv_channel_changed`); reage ao `tv_channel_changed` vindo da TV. `SocketContext` adiciona `requestChannels`, `channels`, `changeChannelById` e pede a lista ao ficar online.

### Deploy
- `deploy_tv.sh` / `deploy_tv.ps1`: build + `ares-package --no-minify` + `ares-install` + `ares-launch`.
- `eas_update.sh` / `eas_update.ps1`: `eas update --channel preview`.
- **Nota CIFS**: share `//192.168.15.3/D$` montado em `/mnt/d_trabalho_pdcase` (requer `LocalAccountTokenFilterPolicy=1` no Windows + senha de conta local definida + NOPASSWD p/ `mount.cifs` no Linux).
- **Pendente**: `ares-install` na TV exige chave SSH (`ares-novacom --device tv --getkey`) — só disponível no Windows do usuário.

### Backend de referência (Servidor/)
- Servidor Node + socket.io (`BeepApp/Projeto/Servidor`) fechando o ciclo de pareamento + saldo + reações/heartbeat esperado por AppWeb e AppMobile.
- `GET /saldo` (consumido por `beepixService`), `pong_tv` (responde `ping_tv`), `pair_lost` na desconexão de qualquer lado, `tv_reaction`/`tv_score` broadcast.
- Validado com cliente socket.io real (`test_client.js`): ping→pong, pairTV (PIN 6 dígitos), reação celular→TV, `/saldo` numérico, pair_lost ao desconectar TV. **Todos os testes passaram.**
- **Roteamento bidirecional de `tv_channel_changed`** (sessão 2026-08-13): celular troca canal na TV e a TV avisa o celular; novos eventos `request_channels` (celular pede) / `channels_list` (TV responde) para o controle listar canais reais. Validado com `test_channel.js` (parear + lista + troca celular→TV). **Todos os testes passaram.**
- **Chat ao vivo (`chat_message`)** (sessão 2026-08-13): TV e celular trocam mensagens roteadas bidirecionalmente; o servidor deduz o papel (tv/mobile) pelo estado de pareamento (sem exigir `register_tv`/`register_mobile` explícitos). Validado com `test_chat.cjs` (celular→TV e TV→celular). **Todos os testes passaram.**
- **Controle remoto do vídeo (`tv_control`)** (sessão 2026-08-13): evento do celular roteado para a TV quando online; ações play/pause/volup/voldown/mute/unmute.
- **D-Pad virtual (`tv_keypress`)** (sessão 2026-08-13): evento do celular roteado para a TV quando online; teclas ArrowLeft/Right/Up/Down/Enter/Backspace. Validado com `test_dpad.cjs` (celular→TV). **Todos os testes passaram.**
- **Continue assistindo cruzado (`now_watching`)** (sessão 2026-08-13): TV emite ao trocar de canal; servidor guarda `users[pin].nowWatching` e roteia para o outro lado; celular pode pedir para continuar (TV troca de volta). Validado com `test_now.cjs` (TV→celular e celular→TV). **Todos os testes passaram.**
- **Feed de reações (`sendReaction`/`tv_reaction` -> `reaction_feed`)** (sessão 2026-08-13): celular e TV emitem reações; servidor agrega em `users[pin].reactions` (últimas 50) e emite `reaction_feed` para ambos. Corrige bug onde `sendReaction` do celular não era escutado. Validado com `test_react.cjs` (celular→servidor→celular+TV). **Todos os testes passaram.**
- **Companion de estatísticas (`get_stats` -> `stats`)** (sessão 2026-08-13): servidor mantém `users[pin].stats` (reactionCount, channels distintos, watchStart) e responde snapshot com reações/canais/tempo/Beepix. Validado com `test_stats.cjs` (reação+2 canais→stats corretos). **Todos os testes passaram.**
- Estado persistido em `data.json`. README documenta o contrato de eventos.
