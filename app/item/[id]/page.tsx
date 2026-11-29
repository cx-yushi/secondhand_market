import Link from "next/link";
import { notFound } from "next/navigation";

import ItemDetailView, {
  type ItemDetail,
} from "@/components/item/ItemDetailView";
import { ITEMS_TABLE, SUPABASE_CONFIG_ERROR, supabase } from "@/lib/supabase";

export const dynamic = "force-dynamic";

type SellerRow = {
  nickname: string;
  is_verified: boolean;
  avatar_url: string | null;
};

type ItemRow = {
  id: number;
  title: string;
  description: string | null;
  price_cents: number;
  images: string[] | null;
  building: string;
  supports_inspection: boolean | null;
  seller_id: string | null;
  status: string | null;
  seller: SellerRow | SellerRow[] | null;
};

type ItemDetailPageProps = {
  params: Promise<{ id: string }>;
};

export default async function ItemDetailPage({
  params,
}: ItemDetailPageProps) {
  const { id } = await params;

  if (!supabase) {
    return (
      <main className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-white px-6 text-center">
        <p className="max-w-[300px] text-[13px] leading-5 text-[#C2554A]">
          {SUPABASE_CONFIG_ERROR}
        </p>
        <Link
          href="/"
          className="rounded-full bg-[#F5F6F3] px-4 py-2 text-[13px] font-medium text-[#1F2937]"
        >
          返回首页
        </Link>
      </main>
    );
  }

  const numericId = Number(id);
  if (!Number.isFinite(numericId)) {
    notFound();
  }

  const baseColumns =
    "id, title, description, price_cents, images, building, supports_inspection, seller_id, status";

  // 优先联表取卖家昵称/认证；关系未建好时退回只查商品本身
  const joined = await supabase
    .from(ITEMS_TABLE)
    .select(
      `${baseColumns}, seller:profiles!Items_seller_id_fkey(nickname, is_verified, avatar_url)`,
    )
    .eq("id", numericId)
    .maybeSingle();

  const fallback = joined.error
    ? await supabase
        .from(ITEMS_TABLE)
        .select(baseColumns)
        .eq("id", numericId)
        .maybeSingle()
    : null;

  const data = joined.error ? fallback?.data : joined.data;

  if (!data) {
    notFound();
  }

  const row = data as ItemRow;
  const seller = Array.isArray(row.seller) ? row.seller[0] : row.seller;

  const product: ItemDetail = {
    id: row.id,
    title: row.title,
    description: row.description ?? "",
    price: row.price_cents / 100,
    images: row.images ?? [],
    building: row.building,
    supportsInspection: Boolean(row.supports_inspection),
    sellerId: row.seller_id,
    status: row.status === "sold" ? "sold" : "on_sale",
    sellerName: seller?.nickname ?? "校园同学",
    sellerAvatarUrl: seller?.avatar_url ?? null,
    sellerVerified: seller ? seller.is_verified : true,
  };

  return <ItemDetailView product={product} />;
}
