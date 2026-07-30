# Instagram AI-бот для sof_tside_ua

Рабочий бот для ответов клиентам в Instagram Direct. Код рассчитан на бесплатный Cloudflare Worker, хранится в GitHub и поддерживает три режима:

- `rules` — ответы по правилам без AI и без платы за модель;
- `openai` — ответы через OpenAI Responses API;
- `gemini` — ответы через Gemini API.

GitHub хранит и проверяет код, но не запускает бота постоянно. Публичный HTTPS-адрес и круглосуточное выполнение даёт Cloudflare Worker.

## Что уже умеет бот

- принимать и проверять подпись webhook от Meta;
- отвечать на украинском или русском языке;
- отвечать без AI на вопросы о доставке, оплате, возврате и менеджере;
- отвечать через GPT или Gemini на свободные вопросы;
- брать товары из JSON либо опубликованной Google-таблицы;
- не подтверждать цену, размер и наличие, которых нет в каталоге;
- хранить короткий контекст диалога в Cloudflare KV;
- удалять историю по команде `видалити мої дані` / `удалить мои данные`;
- передавать диалог менеджеру по слову `менеджер`;
- присылать менеджеру уведомление в Telegram;
- тестировать ответы через защищённый `/simulate`;
- публиковать страницы `/privacy` и `/data-deletion`, необходимые для настройки приложения Meta.

## Быстрый локальный запуск

Требуется Node.js 20 или новее.

```bash
npm install
cp .dev.vars.example .dev.vars
npm run dev
```

В `.dev.vars` нельзя хранить реальные ключи перед отправкой в GitHub. Этот файл исключён через `.gitignore`.

Проверка сценарного ответа:

```bash
curl -X POST http://localhost:8787/simulate \
  -H "Authorization: Bearer ЗНАЧЕНИЕ_SIMULATOR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"message":"Какая у вас доставка?"}'
```

## Выбор режима

В `wrangler.jsonc` или переменных Cloudflare:

```text
AI_PROVIDER=rules
```

Для OpenAI:

```text
AI_PROVIDER=openai
OPENAI_MODEL=gpt-5-mini
```

После этого секрет добавляется только через Cloudflare:

```bash
npx wrangler secret put OPENAI_API_KEY
```

Для Gemini:

```text
AI_PROVIDER=gemini
GEMINI_MODEL=gemini-2.5-flash
```

```bash
npx wrangler secret put GEMINI_API_KEY
```

Подписка ChatGPT Plus или Pro не является API-балансом. При выборе OpenAI запросы API оплачиваются отдельно.

## Обязательные секреты Meta

```bash
npx wrangler secret put META_VERIFY_TOKEN
npx wrangler secret put META_APP_SECRET
npx wrangler secret put META_ACCESS_TOKEN
npx wrangler secret put META_SENDER_ID
npx wrangler secret put SIMULATOR_TOKEN
```

- `META_VERIFY_TOKEN` — придуманная вами длинная случайная строка;
- `META_APP_SECRET` — App Secret из Meta Developers;
- `META_ACCESS_TOKEN` — токен Instagram API;
- `META_SENDER_ID` — ID профессионального Instagram-аккаунта;
- `SIMULATOR_TOKEN` — отдельная случайная строка для тестового URL.

Никогда не отправляйте эти значения в чат и не записывайте их в GitHub.

## Каталог

Для первого теста можно редактировать [`data/catalog.json`](data/catalog.json). Для ежедневной работы удобнее Google Sheets: бот поддерживает публичную CSV-ссылку через `CATALOG_CSV_URL`.

Точные названия колонок и пример описаны в [`docs/CATALOG.md`](docs/CATALOG.md).

## Публикация

1. Развёртывание Worker: [`docs/DEPLOY_CLOUDFLARE.md`](docs/DEPLOY_CLOUDFLARE.md).
2. Подключение Instagram и Meta: [`docs/META_SETUP.md`](docs/META_SETUP.md).
3. Заполнение каталога: [`docs/CATALOG.md`](docs/CATALOG.md).

После развёртывания webhook будет иметь вид:

```text
https://softside-instagram-ai-bot.<ваш-subdomain>.workers.dev/webhook
```

## Проверка проекта

```bash
npm run check
npx wrangler deploy --dry-run
```

## Важные ограничения

- Для настоящих клиентов Meta может потребовать перевод приложения в Live, App Review и расширенный доступ к разрешению управления сообщениями.
- Без Cloudflare KV история и режим менеджера хранятся только в памяти и могут исчезнуть при перезапуске Worker.
- Бот не оформляет заказ окончательно и не принимает платёжные реквизиты.
- Не добавляйте в публичную Google-таблицу закупочные цены, персональные данные или другие секреты.
- Токены Meta имеют срок действия и требуют своевременного обновления.
