import { openCardSheet } from "@/features/backlog/CardSheet";

export function openLineCard(cardId: string) {
  const job = cardId.startsWith("job:");
  openCardSheet({ id: cardId, kind: job ? "job" : "item", job_id: job ? cardId.slice("job:".length) : null });
}
