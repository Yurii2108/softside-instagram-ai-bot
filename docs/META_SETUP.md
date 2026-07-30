# Подключение Instagram через Meta

Интерфейс Meta Developers периодически меняется. Используйте актуальный сценарий **Instagram API with Instagram Login** и сверяйте названия разделов с официальной документацией.

Официальные страницы:

- https://developers.facebook.com/documentation/instagram-platform/instagram-api-with-instagram-login
- https://developers.facebook.com/documentation/instagram-platform/webhooks
- https://developers.facebook.com/documentation/instagram-platform/instagram-api-with-instagram-login/messaging-api

## Требования

- Instagram должен быть профессиональным аккаунтом Business или Creator;
- нужен аккаунт Meta for Developers;
- Worker уже должен быть развёрнут и иметь публичный HTTPS-адрес;
- в Cloudflare должны быть добавлены секреты Meta.

## Общая последовательность

1. Создайте приложение в Meta for Developers.
2. Добавьте сценарий управления сообщениями и контентом Instagram.
3. Подключите профессиональный Instagram-аккаунт.
4. В настройках Webhooks выберите объект Instagram.
5. Укажите Callback URL:

   ```text
   https://<worker>.workers.dev/webhook
   ```

6. В Verify Token укажите ровно ту строку, которую сохранили как `META_VERIFY_TOKEN`.
7. Подпишитесь как минимум на события `messages` и `messaging_postbacks`, если они доступны в выбранной конфигурации.
8. Получите access token и ID профессионального Instagram-аккаунта.
9. Сохраните их как `META_ACCESS_TOKEN` и `META_SENDER_ID` через `wrangler secret put`.
10. Скопируйте App Secret приложения в `META_APP_SECRET`.

## Режим разработки и реальные клиенты

Тестовые события и аккаунты с ролью в приложении могут работать в Development Mode. Для сообщений от обычных покупателей Meta может потребовать:

- перевод приложения в Live;
- App Review;
- расширенный доступ к `instagram_business_manage_messages`;
- базовые разрешения Instagram;
- подтверждение бизнеса и ссылки на политику конфиденциальности/удаление данных.

Это ограничение Meta, его нельзя убрать кодом или GitHub.

URL для форм Meta:

```text
Privacy Policy URL: https://<worker>.workers.dev/privacy
Data Deletion URL:  https://<worker>.workers.dev/data-deletion
```

Перед отправкой приложения на проверку обязательно задайте настоящий `PRIVACY_CONTACT` и проверьте юридический текст под свою ситуацию.

## Тест

1. Отправьте Direct-сообщение с тестового Instagram-аккаунта.
2. Откройте логи:

   ```bash
   npx wrangler tail
   ```

3. Если Meta приняла webhook, но ответа нет, проверьте:

   - срок действия access token;
   - правильность `META_SENDER_ID`;
   - подписку на webhook-поля;
   - доступ приложения к аккаунту;
   - режим Live/App Review;
   - выбранный `META_GRAPH_HOST`.

Проект по умолчанию использует `graph.instagram.com`. Если приложение создано через старый сценарий Facebook Login и Page access token, может понадобиться:

```text
META_GRAPH_HOST=graph.facebook.com
```
