# 🐝 BeepApp - Monorepo

Bem-vindo ao repositório do **BeepApp**, um ecossistema completo de interatividade de segunda tela, integrando Smart TVs, aplicativos móveis e servidores de comunicação em tempo real.

---

## 📁 Estrutura do Projeto

Este é um monorepo contendo os seguintes módulos principais:

### 1. 🖥️ [Painel Administrativo (Raiz)](./)
Painel web administrativo construído com **React + Vite + shadcn-ui + Tailwind CSS**.
* **Função:** Gerenciamento de campanhas publicitárias, planejador de vouchers, mapa de calor em tempo real, enquetes e configuração do sistema.
* **Tecnologias:** React, Vite, Tailwind CSS, TypeScript, Lucide Icons, Recharts.

### 2. 📱 [AppMobile](./AppMobile)
Aplicativo móvel multiplataforma construído com **Expo (React Native)**.
* **Função:** Funciona como um controle remoto virtual para a Smart TV, carteira de pontos (Beepix) e de vouchers, participação em enquetes/apostas em tempo real, além de motor local de IA para reconhecimento de áudio.
* **Tecnologias:** Expo (React Native), TypeScript, Socket.io-client, TensorFlow Lite (TFEngine).

### 3. 📺 [AppWeb (TV / webOS)](./AppWeb)
Aplicativo web otimizado para rodar em Smart TVs (como LG webOS).
* **Função:** Player de TV/IPTV via streaming HLS, exibição dinâmica de QR Code para pareamento seguro, enquetes sobrepostas na tela e overlays interativos.
* **Tecnologias:** React, Vite, HLS.js, Socket.io-client, Leaflet (Mapas).

### 4. ⚙️ [Servidor de Comunicação (WebSocket)](./Servidor)
Servidor de comunicação em tempo real construído em **Node.js (Express + Socket.io)**.
* **Função:** Orquestração da comunicação direta e em tempo real entre a Smart TV (AppWeb) e o celular (AppMobile), controle de pareamento, saldo Beepix, reações e sincronização de eventos.
* **Tecnologias:** Node.js, Express, Socket.io.

### 5. 🛠️ [AppServer](./AppServer)
Servidor complementar em Node.js de suporte para testes rápidos de conexões WebSocket.

---

## 🚀 Como Executar os Projetos

Certifique-se de ter o **Node.js** instalado na sua máquina (recomendado v18 ou superior).

### ⚡ Atalho Rápido (Início Automático)
Na pasta raiz do projeto, basta dar um duplo clique ou executar:
```sh
iniciar_tudo.bat
# ou
start_all.bat
```
Isso abrirá automaticamente janelas dedicadas para cada serviço (Servidor Socket, AppWeb TV, AppDash, Painel Admin e AppMobile Expo).

---

### 1. Rodando o Painel Administrativo (Raiz)
Na pasta raiz do projeto:
```sh
npm install
npm run dev
```
Acesse `http://localhost:5173` no seu navegador.

### 2. Rodando o AppMobile (Expo)
Entre na pasta do aplicativo móvel:
```sh
cd AppMobile
npm install
npx expo start
```
Abra o aplicativo **Expo Go** no seu celular ou utilize um emulador Android/iOS.

### 3. Rodando o AppWeb (TV webOS)
Entre na pasta da aplicação de TV:
```sh
cd AppWeb
npm install
npm run dev
```
Para compilar e gerar o pacote de instalação `.ipk` para Smart TVs LG webOS:
```sh
npm run build:webos
```
*(O arquivo gerado será salvo na pasta `AppWeb/webos_build/`)*

### 4. Rodando o Servidor de WebSocket
Entre na pasta do servidor de comunicação:
```sh
cd Servidor
npm install
npm run dev
```
Por padrão, o servidor rodará na porta `3000`.

---

## 🛠️ Tecnologias Utilizadas no Ecossistema

* **Front-end Web & TV:** React, Vite, Tailwind CSS, TypeScript, Leaflet.
* **Mobile:** Expo, React Native, NativeWind, TensorFlow.
* **Back-end:** Node.js, Express, Socket.io.