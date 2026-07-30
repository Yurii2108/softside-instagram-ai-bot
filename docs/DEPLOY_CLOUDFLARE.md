# Развёртывание Cloudflare Worker

## 1. Создайте аккаунт

Зарегистрируйтесь в Cloudflare и откройте раздел Workers & Pages.

## 2. Авторизуйте Wrangler

На компьютере в папке проекта:

```bash
npm install
npx wrangler login
```

## 3. Добавьте секреты

```bash
npx wrangler secret put META_VERIFY_TOKEN
npx wrangler secret put META_APP_SECRET
npx wrangler secret put META_ACCESS_TOKEN
npx wrangler secret put META_SENDER_ID
npx wrangler secret put SIMULATOR_TOKEN
npx wrangler secret put PRIVACY_CONTACT
```

Для OpenAI:

```bash
npx wrangler secret put OPENAI_API_KEY
```

Для Gemini:

```bash
npx wrangler secret put GEMINI_API_KEY
```

## 4. Включите постоянную историю

Создайте KV:

```bash
npx wrangler kv namespace create BOT_KV
```

Команда вернёт ID. Добавьте его в `wrangler.jsonc` на верхнем уровне:

```json
"kv_namespaces": [
  {
    "binding": "BOT_KV",
    "id": "ID_ИЗ_КОМАНДЫ"
  }
]
```

Без этого шага бот работает, но история диалогов и режим передачи менеджеру могут пропадать после перезапуска.

## 5. Разверните

```bash
npm run check
npm run deploy
```

Проверьте:

```text
https://<worker>.workers.dev/health
https://<worker>.workers.dev/privacy
https://<worker>.workers.dev/data-deletion
```

## 6. Автопубликация из GitHub

В GitHub Repository Settings → Secrets and variables → Actions добавьте:

Secrets:

- `CLOUDFLARE_API_TOKEN`;
- `CLOUDFLARE_ACCOUNT_ID`.

Variable:

- `ENABLE_CLOUDFLARE_DEPLOY=true`.

После этого push в ветку `main` сначала запустит тесты, затем развернёт Worker. До добавления переменной deploy-задача намеренно пропускается.

Не выдавайте API-токену Cloudflare больше прав, чем требуется для редактирования конкретного Worker.
