# Portfólio — Luis Carlos Dutra Junior

Site estático (HTML/CSS/JS) publicado no GitHub Pages: https://dutradev28.github.io/portfolio-dev-rpa/

- Conteúdo: `curriculo.json` (fonte única; a página e o chat usam os mesmos `id`s).
- Chat "Pergunte sobre mim": Cloudflare Worker em `worker/` (Gemini; chave só no Worker).

## Rodar local
```bash
python -m http.server 8000        # site em http://localhost:8000
cd worker && npx wrangler@4.50.0 dev      # Worker em http://localhost:8787 (precisa de worker/.dev.vars)
node --test "tests/*.test.mjs" "worker/*.test.mjs"   # testes
```

## Deploy
- Site: push na `main` → GitHub Actions publica.
- Worker: `cd worker && npx wrangler@4.50.0 secret put GEMINI_API_KEY && npx wrangler@4.50.0 deploy`.
