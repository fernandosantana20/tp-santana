# TP SANTANA — Teleprompter Inteligente

Aplicativo mobile profissional multiplataforma (**iOS e Android**) construído com **React Native, TypeScript, Expo Router, Expo Prebuild, EAS Build e SQLite**, com sincronização de roteiro **palavra por palavra** em tempo real via reconhecimento de fala nativo (**Apple Speech Framework** no iOS e **Android SpeechRecognizer** no Android) + **VAD (Voice Activity Detection)** e gravação de vídeo simultânea sem incorporar o texto ao vídeo final.

## Arquitetura Principal

- **Navegação (Expo Router — 12 telas)**:
  1. `app/index.tsx` — Splash Screen
  2. `app/onboarding.tsx` — Introdução e Permissões
  3. `app/(tabs)/index.tsx` — Tela Inicial
  4. `app/(tabs)/scripts.tsx` — Biblioteca de Roteiros
  5. `app/script/new.tsx` — Criar Roteiro
  6. `app/script/[id].tsx` — Editar Roteiro (auto-save)
  7. `app/reading-settings.tsx` — Configurações de Leitura (preview ao vivo)
  8. `app/prompter/[id].tsx` — Teleprompter (tela cheia)
  9. `app/record/[id].tsx` — Gravação de Vídeo + Teleprompter sobreposto
  10. `app/(tabs)/recordings.tsx` — Biblioteca de Gravações
  11. `app/recording/[id].tsx` — Reprodução de Vídeo, Galeria e Compartilhamento
  12. `app/(tabs)/settings.tsx` — Configurações Gerais
- **Motor de Alinhamento (`src/core/alignment/`)**:
  - `normalizer.ts`: normalização PT-BR (acentuação, pontuação, contrações como `pra`/`para`, `pro`/`para o`, `tá`/`está`, `né`/`não é`, fonética PT-BR e distância Damerau-Levenshtein).
  - `tokenizer.ts`: tokenização preservando parágrafos, quebras de linha e contagem/tempo estimado.
  - `WordAligner.ts`: janela deslizante com contexto (bigramas/trigramas), proteção contra saltos em stopwords, tolerância a repetições/omissões/inserções e recuperação automática quando o locutor perde o ponto.
- **Reconhecimento de Fala + VAD (`src/core/speech/`)**:
  - `types.ts`: interface `ISpeechRecognitionEngine` (camada de abstração para trocar o motor sem reescrever o app).
  - `NativeSpeechEngine.ts`: implementação com `expo-speech-recognition` (Apple Speech Framework / Android SpeechRecognizer) configurada com `AVAudioSession` (`playAndRecord` + `mixWithOthers` + `videoRecording`) para coexistência com a câmera.
  - `vad.ts`: detector de atividade vocal com histerese e tolerância configurável de pausas para respiração.
  - `SpeechManager.ts`: renovação contínua de sessões nativas, monitoramento de silêncio e tratamento de erros.
- **Armazenamento Local (`src/db/`)**:
  - SQLite (`expo-sqlite` em modo WAL) para roteiros, gravações e configurações — 100% funcional offline sem conta.
- **Importação Local (`src/core/importers/`)**:
  - Importação local de **TXT**, **DOCX** e **PDF** + área de transferência.
- **Backend Opcional (`src/services/supabase/client.ts`)**:
  - Cliente Supabase opcional via `EXPO_PUBLIC_SUPABASE_URL` e `EXPO_PUBLIC_SUPABASE_ANON_KEY`.

## Como Compilar e Testar (Development Builds)

> Este aplicativo utiliza módulos nativos (`expo-speech-recognition`, `expo-camera`, `expo-sqlite`, `expo-video`). **Não utilize o Expo Go** — utilize Development Builds via **Expo Prebuild** ou **EAS Build**.

### 1. Instalar dependências e validar testes
```bash
npm install
npm run typecheck
npm test
```

### 2. Gerar projetos nativos (Expo Prebuild)
```bash
npx expo prebuild
```

### 3. Executar em dispositivo físico
- **iOS (Mac + Xcode)**:
```bash
npx expo run:ios --device
```
- **Android (USB / ADB)**:
```bash
npx expo run:android --device
```

### 4. Gerar Development Builds na nuvem com EAS Build
```bash
npm run build:dev:ios
npm run build:dev:android
```
Depois de instalar o build no aparelho, inicie o servidor Metro com:
```bash
npm start
```
