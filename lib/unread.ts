import {
  CONVERSATIONS_TABLE,
  CONVERSATION_READS_TABLE,
  MESSAGES_TABLE,
  supabase,
} from "@/lib/supabase";

export type UnreadSummary = {
  total: number;
  byConversation: Record<number, number>;
};

const EMPTY: UnreadSummary = { total: 0, byConversation: {} };

export async function fetchUnread(userId: string): Promise<UnreadSummary> {
  const client = supabase;
  if (!client) return EMPTY;

  const { data: conversations, error: conversationError } = await client
    .from(CONVERSATIONS_TABLE)
    .select("id")
    .or(`buyer_id.eq.${userId},seller_id.eq.${userId}`);

  if (conversationError) return EMPTY;

  const ids = (conversations ?? []).map((row) => row.id as number);
  if (ids.length === 0) return EMPTY;

  const [readsResult, messagesResult] = await Promise.all([
    client
      .from(CONVERSATION_READS_TABLE)
      .select("conversation_id, last_read_at")
      .eq("user_id", userId),
    client
      .from(MESSAGES_TABLE)
      .select("conversation_id, sender_id, created_at")
      .in("conversation_id", ids)
      .neq("sender_id", userId),
  ]);

  if (messagesResult.error) return EMPTY;

  const readAt = new Map<number, string>();
  for (const row of readsResult.data ?? []) {
    readAt.set(row.conversation_id as number, row.last_read_at as string);
  }

  const byConversation: Record<number, number> = {};
  let total = 0;

  for (const message of messagesResult.data ?? []) {
    const conversationId = message.conversation_id as number;
    const lastRead = readAt.get(conversationId);
    const created = new Date(message.created_at as string);

    if (!lastRead || created > new Date(lastRead)) {
      byConversation[conversationId] =
        (byConversation[conversationId] ?? 0) + 1;
      total += 1;
    }
  }

  return { total, byConversation };
}

export const UNREAD_CHANGED_EVENT = "unread:changed";

export async function markConversationRead(
  conversationId: number,
  userId: string,
) {
  const client = supabase;
  if (!client) return;

  await client.from(CONVERSATION_READS_TABLE).upsert(
    {
      conversation_id: conversationId,
      user_id: userId,
      last_read_at: new Date().toISOString(),
    },
    { onConflict: "conversation_id,user_id" },
  );

  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(UNREAD_CHANGED_EVENT));
  }
}
