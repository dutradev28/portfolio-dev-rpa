# Redesign do portfólio — design

Data: 2026-12-16 · Status: aprovado pelo Luis

## Objetivo
Portfólio de uma página, em português, para recrutadores brasileiros. Posiciona o Luis como
**Desenvolvedor Python · Automação, RPA e Sistemas · IA aplicada**, com domínio fiscal como fio condutor.
Mostra a trajetória completa (sistemas, backend, RPA), com IA como a camada mais recente — não só IA.

Sucesso = recrutador entende em 10 s quem ele é e vê prova concreta (números, estudos de caso, chat funcionando).

## Decisões
| Tema | Decisão |
|---|---|
| Stack do site | HTML/CSS/JS estático, sem build. Substitui o Next.js. |
| Visual | `taste-skill:design-taste-frontend` (tipo "software/tech"); layout, paleta e fontes sorteados e validados por ela. Claro/escuro mantido se a skill permitir. |
| Hospedagem | GitHub Pages, mesmo repo e URL (`dutradev28.github.io/portfolio-dev-rpa`). |
| Chat | Refeito com backend: Cloudflare Worker + Gemini Flash, currículo inteiro no prompt, citação por seção validada em código. |
| Imagens | Diagramas SVG próprios para projetos das empresas (sem dado de cliente); prints reais só do GoldFlow. |

## 1. Estrutura da página
1. **Hero** — nome, título acima, frase de valor ("Transformo regra fiscal em sistema que roda sozinho — do robô ao agente de IA"), CTAs: Ver projetos · Baixar currículo · LinkedIn.
2. **Números** — ~3 mil CNPJs/dia · até 300 mil arquivos/dia · 3.300+ testes (GoldFlow) · equipe de 8 liderada.
3. **Estudos de caso** (formato fixo: problema → o que construí → stack → resultado):
   - `case-ecac`: RPA e-CAC v1/v2 + processamento em escala (Celery/Redis/RabbitMQ, filas por prioridade). Diagrama das filas.
   - `case-receitanet`: ReceitaNet BX, de RPA visual (PyAutoGUI/OpenCV/Tesseract) a protocolo binário com mTLS e CMS/PKCS7; API de SPED. Diagrama antes/depois.
   - `case-ia`: RAG de PER/DCOMP (Pydantic AI, SQL read-only, Qdrant híbrido, citação de documento/página, parser determinístico + Gemini de reserva) + solver multimodal de hCaptcha. Diagrama do agente.
   - `case-goldflow`: GoldFlow (FastAPI, Postgres, Celery, Nuxt 4; NF-e/NFC-e/NFS-e, IBS/CBS; 3.300+ testes) com prints reais + RPAs NFS-e MEI e DAS da OpenCON.
4. **Linha do tempo** — Astracon Contabilidade, fiscal como MEI (2014–2018) → Jesus Assessoria Contábil (2018–2022) → Tahto Operações de TI (2023) → Tahto Analista I (2024) → OpenCON Dev Python (2024) → OpenCON Gerente, equipe de 8 (2025) → Tributo Justo Dev Python Pleno (2025–atual) → GoldFlow (fundador). 1–2 linhas cada.
5. **Competências** — grupos: Automação/RPA · Backend e sistemas · IA aplicada · Domínio fiscal. Texto/tags, sem parede de logos.
6. **Pergunte sobre mim** — chat (seção 2).
7. **Contato** — e-mail, LinkedIn `linkedin.com/in/luis-carlos-dutra-junior-58a1a51b6`, GitHub `dutradev28`, telefone/WhatsApp.

Removido: idade, título "Desenvolvedor RPA", logos de tecnologias fora do dia a dia, PDF antigo.

### Fonte única de conteúdo
`curriculo.json` na raiz: cada item tem `id` estável (`exp-tributo-justo`, `case-ecac`, `skill-rpa`… (só [a-z0-9-])) igual ao `id` do elemento HTML. A página é escrita à mão em HTML (fiel ao JSON); o Worker usa o JSON como contexto. Quando o currículo mudar, os dois são atualizados juntos.

## 2. Chat "Pergunte sobre mim"
**Front (`assets/chat.js`)**
- Input + 3 perguntas sugeridas: "Que experiência ele tem com RPA?", "Já colocou IA em produção?", "Conhece SPED e reforma tributária?".
- Resposta em streaming. Citações `[id]` viram links que rolam até `#id` e destacam a seção.
- Erro, timeout ou 429 → mensagem: "O chat está indisponível agora — tudo está nesta página e no meu LinkedIn." Nada quebra.
- URL do Worker numa constante no JS (pública por design).

**Worker (`worker/index.js`, `POST /chat`)**
- Entrada `{ message }`; rejeita (400) se ausente ou > 500 caracteres.
- CORS só para `https://dutradev28.github.io`; outra `Origin` → 403.
- Rate limit nativo do Cloudflare: ~10 req/min por IP → 429.
- Prompt de sistema: responder só com base no currículo; citar `[id]` de cada afirmação; se não estiver no currículo, dizer "não consta no currículo"; recusar assuntos fora do tema; resposta curta em PT.
- Modelo: Gemini Flash (plano gratuito), chave em `wrangler secret put GEMINI_API_KEY`.
- Validação: citações cujo `id` não existe no `curriculo.json` são removidas antes de chegar ao cliente. Para isso o Worker valida a resposta completa antes de enviar (streaming do Worker para o browser é opcional; se complicar a validação, entrega a resposta inteira).
- Logs sem conteúdo da pergunta nem dado pessoal.

**Teste (`worker/test.mjs`, `node --test`)**: citação inválida removida; mensagem > 500 → 400; origem errada → 403; prompt montado contém o currículo. Chamada real ao Gemini fica fora do teste automatizado (verificada manualmente após o deploy).

## 3. Repositório e deploy
```
index.html
assets/            css, js (site + chat), imagens, diagramas SVG, prints GoldFlow
curriculo.json
Curriculo_Luis_Carlos_Dutra_Junior.pdf
worker/            index.js, wrangler.toml, test.mjs
.github/workflows/deploy.yml   ← publica os estáticos no Pages, sem build e sem secrets
```
Removidos: `app/`, `package.json`, `package-lock.json`, `next.config.*`, `postcss.config.mjs`, `jsconfig.json`, `public/` antigo (logos genéricos, PDF antigo). Histórico preservado no git.

Deploy do Worker: manual pelo Luis (`wrangler login`, `wrangler secret put GEMINI_API_KEY`, `wrangler deploy`). CI do Worker fica fora do escopo.

## Segurança (obrigatório antes do primeiro push)
- Revogar a chave da OpenRouter (ficou exposta no JS publicado via `NEXT_PUBLIC_OPENROUTER_API_KEY`).
- Apagar o secret `OPENROUTER_API_KEY` do repositório no GitHub.
- Nenhuma chave no repo nem no workflow novo.

## Entradas do Luis
- Prints do GoldFlow: tirar da postagem do Luis sobre o GoldFlow no LinkedIn (imagens dele mesmo), baixadas pelo Chrome logado na implementação. Escolher 3–4 telas (PDV, emissão de nota, um painel). Se não der para baixar, o Luis envia os arquivos.
- Datas confirmadas pelo Luis: RAG de PER/DCOMP e GoldFlow começaram em set/2026.
- PDF do currículo: usar `Curriculo_Luis_Carlos_Dutra_Junior_IA_2026-11.pdf` atual (copiado do `vagas-bot`). Gerar PDF novo está fora deste escopo.

## Verificação
- Finish gate da Taste Skill passando (sem FAIL corrigível).
- `node --test worker/` passando.
- Após publicar: abrir o site real, checar links, PDF, claro/escuro, mobile, e uma pergunta no chat retornando citação válida.

## Fora do escopo
RAG com embeddings/vector DB, CI do Worker, inglês, blog, domínio próprio, novo PDF de currículo.
