# EdWise AI – LMS & Assistente de Ensino Inteligente

O **EdWise** é uma plataforma de ensino (LMS) para instituições de ensino, com um assistente de inteligência artificial que responde às dúvidas dos alunos com base no material dos próprios cursos.

O professor envia vídeos e documentos, o sistema processa esse material em segundo plano e o aluno passa a consultar transcrição, resumo, perguntas frequentes, quizzes, flashcards e o assistente. As respostas usam recuperação semântica (RAG – Retrieval-Augmented Generation) e indicam o título do vídeo e o momento em que o assunto aparece.

Projeto Final de Curso de Engenharia de Software da UniEVANGÉLICA.

---

## Funcionalidades

- **Cursos:** criação de cursos, módulos e conteúdos (vídeo, texto, quiz, tarefa, link e arquivo) e gestão de matrículas.
- **Processamento de vídeos com IA:** transcrição, resumo e perguntas frequentes gerados automaticamente, com acompanhamento do status na tela.
- **Assistente de IA (webchat):** responde com base no material do curso e avisa quando não encontra o assunto.
- **Quiz e flashcards com IA:** gerados a partir dos vídeos da aula.
- **Documentos:** envio de PDF, Word e texto, que passam a ser consultados pelo assistente.
- **Área do aluno:** anotações, quizzes, flashcards, histórico de conversas e retomada do vídeo de onde parou.
- **Três perfis de acesso:** Administrador, Professor e Aluno.

### Planejado para as próximas etapas

- Atendimento do assistente pelo WhatsApp (hoje o acesso é somente pelo webchat da plataforma)
- Correções de controle de acesso descritas na seção 25 do Documento de Especificação
- Adequação à LGPD (registro de consentimento e exclusão de dados)
- Geração de quiz e flashcards a partir de documentos
- Painel de Analytics com dados reais

---

## Tecnologias

| Camada | Tecnologias |
|---|---|
| Frontend | React 19, Vite, TypeScript, TailwindCSS |
| Backend | Node.js, Express |
| Fila e Worker | Redis, BullMQ |
| Banco de dados | PostgreSQL 15 com pgvector |
| Armazenamento de arquivos | MinIO (compatível com S3) |
| Inteligência artificial | Google Gemini 3.5 Flash-Lite, Gemini Embeddings, OpenAI Whisper |
| Áudio e vídeo | FFmpeg |
| Testes | node:test (backend), Vitest (frontend) |

---

## Estrutura do repositório

```text
edwise/
├── frontend/              # Aplicação React + Vite + TypeScript
│   ├── components/        # Telas e componentes (inclui forms/ e ui/)
│   ├── contexts/          # Estado global (autenticação, tema, analytics)
│   ├── services/          # Chamadas à API do backend
│   ├── utils/             # Funções auxiliares (tempos, legendas)
│   └── tests/             # Testes unitários (Vitest)
├── backend/               # API Node.js + Express
│   ├── index.js           # Rotas da API REST e middlewares
│   ├── worker.js          # Processo do Worker (BullMQ)
│   ├── services/          # IA, fila, armazenamento e RAG
│   ├── migrations/        # Scripts de banco versionados
│   ├── tests/             # Testes unitários e de integração (node:test)
│   └── init-db.js         # Esquema inicial com pgvector
├── scripts/               # Instalação, inicialização e execução dos testes
├── docs/                  # Documento de especificação, diagramas e guias
├── docker-compose*.yml    # Orquestração dos serviços
└── README.MD
```

---

## Como executar (desenvolvimento)

### Pré-requisitos

O ambiente de desenvolvimento usa Linux ou WSL2, com:

- Node.js 22 ou superior e npm
- Docker com Docker Compose
- Cliente do PostgreSQL (`psql`)
- Python 3, FFmpeg e OpenAI Whisper, para a transcrição dos vídeos
- Uma chave da API do Google Gemini, para os recursos de IA

No Ubuntu/Debian:

```bash
sudo apt install postgresql-client python3-pip ffmpeg
pip3 install openai-whisper
```

Em versões recentes do Ubuntu, pode ser necessário acrescentar `--break-system-packages` ao comando do `pip3`.

> **Atenção:** o script de inicialização encerra qualquer processo que esteja usando as portas 3000 e 3001.

### Passo a passo

1. Clone o repositório:

   ```bash
   git clone https://github.com/Gustaveds/edwise.git
   cd edwise
   ```

2. Crie o arquivo de configuração:

   ```bash
   cp .env.example .env
   ```

3. Abra o `.env`, preencha `GEMINI_API_KEY` e troque o valor de `JWT_SECRET`.

4. Inicie o sistema:

   ```bash
   npm run start:dev
   ```

O script sobe PostgreSQL, MinIO e Redis no Docker, instala as dependências do Node.js, prepara o banco, cria os usuários de teste e inicia backend, Worker e frontend.

| Serviço | Endereço |
|---|---|
| Frontend | http://localhost:3000 |
| Backend | http://localhost:3001 |
| Console do MinIO | http://localhost:9001 |

Para encerrar, use `Ctrl+C`. Os containers continuam ativos; para pará-los, execute `npm run db:down`.

Na primeira transcrição, o Whisper baixa o modelo `medium` (cerca de 1,5 GB). Recomenda-se uma placa de vídeo dedicada, pois a transcrição é a etapa mais demorada.

### Usuários de teste

| Perfil | E-mail |
|---|---|
| Administrador | admin@edwise.ai |
| Professor | professor@edwise.ai |
| Aluno | student@edwise.ai |

As senhas de desenvolvimento estão em `backend/create-test-users.js`. A do administrador pode ser definida pela variável `SEED_ADMIN_PASSWORD`. Não use esses usuários em produção.

---

## Testes

O projeto tem 31 testes automatizados:

| Suíte | Pasta | Testes |
|---|---|---|
| Unitários do backend | `backend/tests/unit/` | 9 |
| Unitários do frontend | `frontend/tests/` | 16 |
| Integração da API | `backend/tests/integration/` | 6 |

```bash
npm run test:unit   # somente os unitários (não precisa do Docker)
npm test            # todos, incluindo os de integração
```

Os testes precisam do arquivo `.env` na raiz (passo 2 acima). Se o sistema ainda não foi iniciado, instale antes as dependências com `npm install` nas pastas `backend/` e `frontend/`. A lista completa e as evidências da execução estão na seção 24 do Documento de Especificação.

---

## Documentação

- [Documento de Especificação e guias](docs/)
- [Diagramas do banco de dados (DER e MER), versões anterior e atual](docs/diagramas/)
