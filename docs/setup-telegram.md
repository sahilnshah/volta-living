# Setting Up Telegram Bot Notifications

This guide walks through creating a Telegram bot and configuring it for Product Intelligence notifications (price drops, OOS alerts, backup status).

## 1. Create a Bot via @BotFather

1. Open Telegram and search for **@BotFather** (verified account with blue checkmark).
2. Start a chat and send:

   ```
   /newbot
   ```

3. BotFather will ask for a **display name** (e.g., `Product Intel Bot`).
4. Then it asks for a **username** (must end in `bot`, e.g., `product_intel_alerts_bot`).
5. BotFather responds with your **bot token**:

   ```
   Use this token to access the HTTP API:
   123456789:ABCdefGHIjklMNOpqrsTUVwxyz
   ```

   Save this token -- you will need it for `TELEGRAM_BOT_TOKEN`.

## 2. Get Your Chat ID

You need the chat ID of the conversation where the bot should send messages. This can be a direct message to you or a group chat.

### Option A: Direct Message (recommended for personal use)

1. Open a chat with your new bot in Telegram and send any message (e.g., `/start`).
2. In your terminal, run:

   ```bash
   curl -s "https://api.telegram.org/bot<YOUR_BOT_TOKEN>/getUpdates" | python3 -m json.tool
   ```

3. Look for `"chat": {"id": 123456789, ...}` in the response. That number is your chat ID.

### Option B: Group Chat

1. Add your bot to the group.
2. Send a message in the group.
3. Run the same `getUpdates` curl command above.
4. The group chat ID will be a **negative number** (e.g., `-1001234567890`).

### Option C: Using @userinfobot

1. Forward any message to **@userinfobot** in Telegram.
2. It replies with your user/chat ID.

## 3. Test the Bot

Send a test message to verify everything works:

```bash
export TELEGRAM_BOT_TOKEN="123456789:ABCdefGHIjklMNOpqrsTUVwxyz"
export TELEGRAM_CHAT_ID="123456789"

curl -s -X POST \
  "https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendMessage" \
  -d "chat_id=${TELEGRAM_CHAT_ID}" \
  -d "text=Product Intel test message" \
  -d "parse_mode=Markdown"
```

You should see a JSON response with `"ok": true` and receive the message in Telegram.

### Test with Markdown formatting

```bash
curl -s -X POST \
  "https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendMessage" \
  -d "chat_id=${TELEGRAM_CHAT_ID}" \
  -d "parse_mode=Markdown" \
  -d "text=*Product Intel Alert*
Price drop detected:
- Product: _Test Widget_
- Old price: \$99.99
- New price: *\$79.99* (-20%)"
```

## 4. Set Environment Variables

### For local development (.env file)

Add to your `.env` file:

```bash
TELEGRAM_BOT_TOKEN=123456789:ABCdefGHIjklMNOpqrsTUVwxyz
TELEGRAM_CHAT_ID=123456789
```

### For Kubernetes (secrets.yml)

Base64-encode the values:

```bash
echo -n '123456789:ABCdefGHIjklMNOpqrsTUVwxyz' | base64
# Output: MTIzNDU2Nzg5OkFCQ2RlZkdISWprbE1OT3BxcnNUVVZ3eHl6

echo -n '123456789' | base64
# Output: MTIzNDU2Nzg5
```

Update `k8s/secrets.yml`:

```yaml
TELEGRAM_BOT_TOKEN: MTIzNDU2Nzg5OkFCQ2RlZkdISWprbE1OT3BxcnNUVVZ3eHl6
TELEGRAM_CHAT_ID: MTIzNDU2Nzg5
```

## 5. Troubleshooting

### Bot not responding to getUpdates

- Make sure you sent a message to the bot **after** creating it.
- The `/getUpdates` endpoint only shows recent messages. Send a new message and try again.
- If the bot is in a group, make sure it has permission to read messages (check BotFather `/setprivacy` setting -- set to `Disable` to read all group messages).

### Error: "chat not found"

- Verify the chat ID is correct (no extra spaces or characters).
- For groups, ensure the bot is still a member of the group.
- For direct messages, send `/start` to the bot first.

### Error: "Unauthorized"

- Double-check the bot token. It should look like `123456789:ABCdefGHI...`.
- Tokens can be revoked. If compromised, use `/revoke` with @BotFather to get a new one.

### Rate limits

Telegram allows approximately 30 messages per second to different chats, 1 message per second to the same chat. The Product Intelligence system sends infrequent alerts, so this should not be an issue.
