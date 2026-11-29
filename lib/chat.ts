import {
  CONVERSATIONS_TABLE,
  MESSAGES_TABLE,
  SUPABASE_CONFIG_ERROR,
  supabase,
} from "@/lib/supabase";

export type ChatMessageRow = {
  id: number;
  conversation_id: number;
  sender_id: string;
  content: string;
  created_at: string;
};

export type ConversationRow = {
  id: number;
  product_id: number;
  buyer_id: string;
  seller_id: string;
  created_at: string;
  product: {
    id: number;
    title: string;
    images: string[] | null;
    price_cents: number;
  } | null;
  buyer: { id: string; nickname: string } | null;
  seller: { id: string; nickname: string } | null;
};

const MESSAGE_COLUMNS = "id, conversation_id, sender_id, content, created_at";

export async function getOrCreateConversation(
  productId: number,
  buyerId: string,
  sellerId: string,
): Promise<number> {
  const client = supabase;
  if (!client) throw new Error(SUPABASE_CONFIG_ERROR);

  const existing = await client
    .from(CONVERSATIONS_TABLE)
    .select("id")
    .eq("product_id", productId)
    .eq("buyer_id", buyerId)
    .maybeSingle();

  if (existing.error) throw new Error(existing.error.message);
  if (existing.data) return existing.data.id as number;

  const inserted = await client
    .from(CONVERSATIONS_TABLE)
    .insert({ product_id: productId, buyer_id: buyerId, seller_id: sellerId })
    .select("id")
    .single();

  if (inserted.error) {
    // 并发下会撞唯一约束，重查一次即可
    if (inserted.error.code === "23505") {
      const again = await client
        .from(CONVERSATIONS_TABLE)
        .select("id")
        .eq("product_id", productId)
        .eq("buyer_id", buyerId)
        .maybeSingle();

      if (again.data) return again.data.id as number;
    }
    throw new Error(inserted.error.message);
  }

  return inserted.data.id as number;
}

export async function fetchMessages(
  conversationId: number,
): Promise<ChatMessageRow[]> {
  const client = supabase;
  if (!client) throw new Error(SUPABASE_CONFIG_ERROR);

  const { data, error } = await client
    .from(MESSAGES_TABLE)
    .select(MESSAGE_COLUMNS)
    .eq("conversation_id", conversationId)
    .order("created_at", { ascending: true });

  if (error) throw new Error(error.message);
  return (data ?? []) as ChatMessageRow[];
}

export async function sendMessage(
  conversationId: number,
  senderId: string,
  content: string,
): Promise<ChatMessageRow> {
  const client = supabase;
  if (!client) throw new Error(SUPABASE_CONFIG_ERROR);

  const { data, error } = await client
    .from(MESSAGES_TABLE)
    .insert({ conversation_id: conversationId, sender_id: senderId, content })
    .select(MESSAGE_COLUMNS)
    .single();

  if (error) throw new Error(error.message);
  return data as ChatMessageRow;
}

export function formatMessageTime(iso: string) {
  const date = new Date(iso);
  const now = new Date();
  const sameDay = date.toDateString() === now.toDateString();

  const hh = String(date.getHours()).padStart(2, "0");
  const mm = String(date.getMinutes()).padStart(2, "0");
  if (sameDay) return `${hh}:${mm}`;

  return `${date.getMonth() + 1}-${date.getDate()}`;
}
