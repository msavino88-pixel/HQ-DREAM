import { config } from "./config.js";

type Json = Record<string, unknown>;

export interface InlineButton {
  text: string;
  callback_data: string;
}

export interface Update {
  update_id: number;
  message?: { chat: { id: number }; text?: string; from?: { first_name?: string } };
  callback_query?: { id: string; data?: string; message?: { chat: { id: number }; message_id: number } };
}

export const telegramEnabled = () => Boolean(config.telegram.token);

async function call<T>(method: string, body: Json): Promise<T> {
  const res = await fetch(`${process.env.TELEGRAM_API_URL || "https://api.telegram.org"}/bot${config.telegram.token}/${method}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  const json = (await res.json()) as { ok: boolean; result: T; description?: string };
  if (!json.ok) throw new Error(`Telegram ${method}: ${json.description}`);
  return json.result;
}

export function sendMessage(text: string, buttons?: InlineButton[][], chatId = config.telegram.chatId) {
  return call("sendMessage", {
    chat_id: chatId,
    text,
    parse_mode: "HTML",
    disable_web_page_preview: true,
    ...(buttons ? { reply_markup: { inline_keyboard: buttons } } : {}),
  });
}

export function answerCallback(id: string, text: string) {
  return call("answerCallbackQuery", { callback_query_id: id, text: text.slice(0, 190) });
}

export function clearButtons(chatId: number, messageId: number) {
  return call("editMessageReplyMarkup", { chat_id: chatId, message_id: messageId, reply_markup: { inline_keyboard: [] } });
}

export function getUpdates(offset: number): Promise<Update[]> {
  return call<Update[]>("getUpdates", { offset, timeout: 50, allowed_updates: ["message", "callback_query"] });
}
