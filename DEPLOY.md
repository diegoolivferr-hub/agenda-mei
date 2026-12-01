# Guia de Implantação — Agenda-MEI (Render + Vercel)

Este documento descreve como publicar o **Agenda-MEI** em produção utilizando:
- **PostgreSQL** gerenciado no **Render**
- **Backend (API Express/TypeScript)** no **Render** (Web Service)
- **Frontend (Vite/React)** na **Vercel**

---

## 1. Banco de Dados (PostgreSQL no Render)

1. No painel do Render, crie um novo serviço **PostgreSQL**.
2. Escolha a região (preferencialmente a mesma do Web Service) e o plano desejado.
   > **Atenção:** Bancos no plano gratuito do Render expiram após 30 dias. Faça backups regulares se utilizar o plano gratuito.
3. Após a criação, anote duas URLs na aba **Connections**:
   - **Internal Database URL**: usada pelo Web Service do backend dentro da rede do Render.
   - **External Database URL**: usada temporariamente pela sua máquina local para inicializar as tabelas.

### Inicialização do Schema (Idempotente)

O projeto possui o script `server/src/db/initDb.ts`, que lê `server/src/db/schema.sql` e cria apenas extensões, tabelas e índices que ainda não existem (`CREATE TABLE IF NOT EXISTS`, `CREATE INDEX IF NOT EXISTS`), preservando quaisquer dados existentes.

Para inicializar o banco de produção a partir da sua máquina local (usando a **External Database URL** do Render):

**Windows (PowerShell):**
```powershell
cd server
$env:DATABASE_URL="SUA_EXTERNAL_DATABASE_URL_DO_RENDER"
$env:DB_SSL="true"
npm run db:init
```

**Linux / macOS (Bash):**
```bash
cd server
DATABASE_URL="SUA_EXTERNAL_DATABASE_URL_DO_RENDER" DB_SSL=true npm run db:init
```

Saída esperada:
```text
[initDb] 🔌 Conectando ao banco de dados...
[initDb] ✅ Conectado.
[initDb] 🗄️  Executando schema.sql...
[initDb] ✅ Schema inicializado com sucesso. Nenhum dado existente foi alterado.
[initDb] 🏁 Concluído.
```

---

## 2. Backend (Web Service no Render)

1. No painel do Render, clique em **New + → Web Service** e conecte o repositório GitHub.
2. Configure o serviço:
   - **Root Directory:** `server`
   - **Runtime:** `Node`
   - **Build Command:**
     ```bash
     npm install --include=dev && npm run build
     ```
     *(O `--include=dev` garante a instalação de `typescript` e `@types/*` para compilar `dist/` mesmo se `NODE_ENV=production` estiver definido.)*
   - **Start Command:**
     ```bash
     npm start
     ```
   - **Health Check Path:** `/api/health`

3. Configure as **Environment Variables** no Render:

| Variável | Valor / Observação |
|---|---|
| `NODE_ENV` | `production` |
| `DATABASE_URL` | **Internal Database URL** do PostgreSQL criado no passo 1 |
| `DB_SSL` | `true` |
| `JWT_SECRET` | Chave secreta longa e aleatória (mín. 32 caracteres). Gere com: `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"` |
| `JWT_EXPIRES_IN` | `7d` (ou outro prazo desejado) |
| `SALT_ROUNDS` | `10` |
| `CORS_ORIGIN` | URL pública do frontend na Vercel (ex: `https://agenda-mei.vercel.app`). Aceita múltiplas origens separadas por vírgula. |

> **Nota:** Não é necessário definir `PORT`; o Render injeta a porta automaticamente e o servidor escuta em `0.0.0.0`.

4. Após o deploy, acesse `https://SEU-SERVICO.onrender.com/api/health`. O retorno esperado é HTTP `200` com `"status": "ok"` e `"database": "connected"`.

---

## 3. Frontend (Vercel)

1. No painel da Vercel, clique em **Add New → Project** e importe o repositório GitHub.
2. Configure o projeto:
   - **Root Directory:** `.` (raiz do repositório)
   - **Framework Preset:** `Vite`
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
3. Adicione a variável de ambiente na Vercel:
   - **Name:** `VITE_API_URL`
   - **Value:** `https://SEU-SERVICO.onrender.com/api` *(substitua pela URL real do seu Web Service no Render, terminando em `/api`)*
4. Faça o deploy.
5. Após obter a URL definitiva da Vercel (ex: `https://agenda-mei.vercel.app`), confirme que ela está configurada na variável `CORS_ORIGIN` do backend no Render (sem barra no final, embora o backend também normalize barras finais automaticamente).

---

## 4. Status de Implantação em Produção

**Endereços publicados:**
- **Frontend (Vercel):** https://agenda-mei-pi.vercel.app/
- **Backend (Render):** https://agenda-mei.onrender.com
- **Banco de Dados:** PostgreSQL no Render conectado e inicializado com `schema.sql`

### Checklist de Implantação
- [x] Código atualizado enviado ao GitHub (sem arquivos `.env` reais).
- [x] Banco PostgreSQL criado no Render, conectado e inicializado com `schema.sql` (`npm run db:init`).
- [x] Variáveis de ambiente configuradas no Render (`NODE_ENV`, `DATABASE_URL`, `DB_SSL`, `JWT_SECRET`, `CORS_ORIGIN`).
- [x] Backend publicado no Render com comunicação CORS liberada para `https://agenda-mei-pi.vercel.app`.
- [x] Frontend publicado na Vercel com `VITE_API_URL` apontando para `https://agenda-mei.onrender.com/api`.
- [x] Testado em produção: Cadastro, Login, Clientes, Serviços e Agenda.
- [ ] Validar em produção: tela de Perfil (`GET/PUT /api/users/profile`).
- [ ] Pendências de evolução do MVP: integração com API/banco para **Alertas de Prazos** (atualmente em `localStorage`) e **Relatórios** (atualmente com dados simulados).
