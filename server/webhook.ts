import { createHmac, randomUUID } from "node:crypto";

export interface NoteImportedEvent {
  noteId: number;
  companyId: number;
  chave: string;
  numero: string;
  status: string;
  totalCents: number;
}

/** Assinatura HMAC-SHA256 de `${timestamp}.${corpo}`, no mesmo formato lido pelo receptor. */
export function signWebhook(secret: string, timestamp: string, body: string): string {
  return createHmac("sha256", secret).update(`${timestamp}.${body}`).digest("hex");
}

/**
 * Evento `nfe.imported` para quem quiser reagir à nota importada (cobrança, contabilidade).
 * Só dispara com DANVO_WEBHOOK_URL e DANVO_WEBHOOK_SECRET definidos; falha de entrega não
 * derruba a importação e é registrada no log do servidor. Idempotência pelo cabeçalho `Danvo-Event-Id`.
 */
export function notifyNoteImported(data: NoteImportedEvent): void {
  const url = process.env.DANVO_WEBHOOK_URL;
  const secret = process.env.DANVO_WEBHOOK_SECRET;
  if (!url || !secret) return;
  const id = randomUUID();
  const body = JSON.stringify({ id, type: "nfe.imported", version: 1, createdAt: new Date().toISOString(), data });
  const timestamp = String(Math.floor(Date.now() / 1000));
  const send = async (attempt: number): Promise<void> => {
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json", "Danvo-Event-Id": id,
          "Danvo-Timestamp": timestamp, "Danvo-Signature": `v1=${signWebhook(secret, timestamp, body)}`,
        },
        body,
        signal: AbortSignal.timeout(5000),
      });
      if (!res.ok) throw new Error(`status ${res.status}`);
    } catch (err) {
      if (attempt < 3) setTimeout(() => { void send(attempt + 1); }, attempt * 2000);
      else process.stderr.write(`webhook ${id} não entregue: ${err instanceof Error ? err.message : String(err)}\n`);
    }
  };
  void send(1);
}
