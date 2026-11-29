"use client";

import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from "react";
import { useRouter } from "next/navigation";
import { ChevronRight, Plus, X } from "lucide-react";

import BottomNav from "@/components/layout/BottomNav";
import { useAuth } from "@/lib/auth";
import { BUILDINGS, CATEGORIES, type Category } from "@/lib/constants";
import {
  ITEM_IMAGES_BUCKET,
  ITEMS_TABLE,
  SUPABASE_CONFIG_ERROR,
  supabase,
} from "@/lib/supabase";

const MAX_IMAGES = 3;
const MAX_SIZE = 5 * 1024 * 1024;

const TRADE_METHODS = ["支持宿舍楼下自提", "支持校内当面交易"];

type SheetKind = "category" | "building" | "trade" | null;

type PickedImage = {
  id: string;
  url: string;
  file: File;
};

export default function PublishPage() {
  const router = useRouter();
  const { user } = useAuth();
  const [images, setImages] = useState<PickedImage[]>([]);
  const [price, setPrice] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState<Category>(CATEGORIES[0]);
  const [building, setBuilding] = useState(BUILDINGS[0]);
  const [tradeMethod, setTradeMethod] = useState(TRADE_METHODS[0]);
  const [inspection, setInspection] = useState(false);
  const [sheet, setSheet] = useState<SheetKind>(null);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const objectUrlsRef = useRef<string[]>([]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(""), 2400);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    const urls = objectUrlsRef.current;
    return () => {
      urls.forEach((url) => URL.revokeObjectURL(url));
    };
  }, []);

  function handlePickImages(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? []);
    event.target.value = "";
    if (files.length === 0) return;

    if (files.some((file) => file.size > MAX_SIZE)) {
      setError("单张图片不能超过 5MB");
      return;
    }

    const room = MAX_IMAGES - images.length;
    if (room <= 0) {
      setError(`最多上传 ${MAX_IMAGES} 张图片`);
      return;
    }

    const accepted = files.slice(0, room);
    setError(files.length > room ? `最多上传 ${MAX_IMAGES} 张图片` : "");

    const picked = accepted.map((file) => {
      const url = URL.createObjectURL(file);
      objectUrlsRef.current.push(url);
      return {
        id: `${file.name}-${file.size}-${Math.random().toString(36).slice(2, 8)}`,
        url,
        file,
      };
    });

    setImages((prev) => [...prev, ...picked]);
  }

  function handleRemoveImage(id: string) {
    setImages((prev) => {
      const target = prev.find((image) => image.id === id);
      if (target) {
        URL.revokeObjectURL(target.url);
        objectUrlsRef.current = objectUrlsRef.current.filter(
          (url) => url !== target.url,
        );
      }
      return prev.filter((image) => image.id !== id);
    });
    setError("");
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;

    if (images.length === 0) {
      setError("至少上传一张实拍图");
      return;
    }
    if (!price || Number(price) <= 0) {
      setError("请输入正确的价格");
      return;
    }
    if (!title.trim()) {
      setError("给闲置写个标题吧");
      return;
    }
    if (!supabase) {
      setError(SUPABASE_CONFIG_ERROR);
      return;
    }
    if (!user) {
      setError("登录还没完成，请刷新页面重试");
      return;
    }

    setError("");
    setSubmitting(true);

    try {
      const imageUrls: string[] = [];

      for (const [index, image] of images.entries()) {
        const extension =
          image.file.name.split(".").pop()?.toLowerCase() || "jpg";
        const path = `${Date.now()}-${index}-${Math.random()
          .toString(36)
          .slice(2, 8)}.${extension}`;

        const { error: uploadError } = await supabase.storage
          .from(ITEM_IMAGES_BUCKET)
          .upload(path, image.file, {
            cacheControl: "3600",
            upsert: false,
            contentType: image.file.type,
          });

        if (uploadError) {
          throw new Error(`图片上传失败：${uploadError.message}`);
        }

        const { data } = supabase.storage
          .from(ITEM_IMAGES_BUCKET)
          .getPublicUrl(path);

        imageUrls.push(data.publicUrl);
      }

      const { error: insertError } = await supabase.from(ITEMS_TABLE).insert({
        seller_id: user.id,
        title: title.trim(),
        description: description.trim(),
        price_cents: Math.round(Number(price) * 100),
        images: imageUrls,
        building,
        category,
        supports_inspection: inspection,
        trade_method: tradeMethod,
      });

      if (insertError) {
        throw new Error(`发布失败：${insertError.message}`);
      }

      router.push("/");
      router.refresh();
    } catch (submitError) {
      setError(
        submitError instanceof Error
          ? submitError.message
          : "发布失败，请稍后重试",
      );
    } finally {
      setSubmitting(false);
    }
  }

  const sheetOptions: string[] =
    sheet === "building"
      ? BUILDINGS
      : sheet === "trade"
        ? TRADE_METHODS
        : CATEGORIES;

  const sheetValue: string =
    sheet === "building"
      ? building
      : sheet === "trade"
        ? tradeMethod
        : category;

  return (
    <main className="relative flex min-h-dvh flex-col bg-white pb-[calc(84px+env(safe-area-inset-bottom))]">
      <header className="bg-[linear-gradient(180deg,#D9F5A6_0%,#FFFFFF_100%)] px-5 pb-4 pt-6">
        <h1 className="text-[24px] font-bold tracking-[-0.01em] text-[#17251A]">
          发布闲置
        </h1>
      </header>

      <form className="flex flex-1 flex-col px-5" onSubmit={handleSubmit}>
        <div>
          {images.length === 0 ? (
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex h-[190px] w-full flex-col items-center justify-center rounded-2xl border-[1.5px] border-dashed border-[#C9D2C9] bg-[#F8FBF4]"
            >
              <Plus size={34} strokeWidth={1.6} className="text-[#9AA39A]" aria-hidden="true" />
              <span className="mt-3 text-[14px] text-[#6B756B]">
                添加实拍图（最少一张）
              </span>
            </button>
          ) : (
            <div className="grid grid-cols-3 gap-2">
              {images.map((image, index) => (
                <div
                  key={image.id}
                  className="relative aspect-square overflow-hidden rounded-xl bg-[#F2F5EF]"
                >
                  <img
                    src={image.url}
                    alt={`已选商品图 ${index + 1}`}
                    className="h-full w-full object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => handleRemoveImage(image.id)}
                    aria-label={`删除第 ${index + 1} 张图片`}
                    className="absolute right-1 top-1 flex h-6 w-6 items-center justify-center rounded-full bg-black/45 text-white"
                  >
                    <X size={13} strokeWidth={2.4} aria-hidden="true" />
                  </button>
                </div>
              ))}

              {images.length < MAX_IMAGES ? (
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  aria-label="继续添加图片"
                  className="flex aspect-square flex-col items-center justify-center rounded-xl border-[1.5px] border-dashed border-[#C9D2C9] bg-[#F8FBF4] text-[#9AA39A]"
                >
                  <Plus size={26} strokeWidth={1.6} aria-hidden="true" />
                  <span className="mt-1.5 text-[12px]">
                    {images.length}/{MAX_IMAGES}
                  </span>
                </button>
              ) : null}
            </div>
          )}

          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            multiple
            hidden
            onChange={handlePickImages}
          />
        </div>

        <div className="mt-1 flex items-center gap-3 border-b border-[#EEF0EC] py-4">
          <span className="text-[22px] font-semibold leading-none text-price">
            ¥
          </span>
          <span className="h-5 w-px bg-[#E6EAE3]" aria-hidden="true" />
          <input
            value={price}
            onChange={(event) => setPrice(event.target.value)}
            inputMode="decimal"
            placeholder="输入价格"
            aria-label="价格"
            className="min-w-0 flex-1 bg-transparent text-[16px] text-[#1F2937] outline-none placeholder:text-[#A3AAA3]"
          />
        </div>

        <div className="border-b border-[#EEF0EC]">
          <input
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            maxLength={40}
            placeholder="写个吸引人的标题吧"
            aria-label="标题"
            className="w-full bg-transparent py-4 text-[16px] text-[#1F2937] outline-none placeholder:text-[#A3AAA3]"
          />
        </div>

        <div className="border-b border-[#EEF0EC]">
          <textarea
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            maxLength={300}
            rows={3}
            placeholder="描述一下闲置的成色、入手渠道或转手原因..."
            aria-label="描述"
            className="w-full resize-none bg-transparent py-4 text-[16px] leading-6 text-[#1F2937] outline-none placeholder:text-[#A3AAA3]"
          />
        </div>

        <div className="flex items-center justify-between border-b border-[#EEF0EC] py-4">
          <span className="text-[16px] text-[#1F2937]">商品类型</span>
          <button
            type="button"
            onClick={() => setSheet("category")}
            className="flex items-center gap-1 text-[15px] text-[#9AA39A]"
          >
            {category}
            <ChevronRight size={18} className="text-[#C3CAC0]" aria-hidden="true" />
          </button>
        </div>

        <div className="flex items-center justify-between border-b border-[#EEF0EC] py-4">
          <span className="text-[16px] text-[#1F2937]">所在楼栋</span>
          <button
            type="button"
            onClick={() => setSheet("building")}
            className="flex items-center gap-1 text-[15px] text-[#9AA39A]"
          >
            {building}
            <ChevronRight size={18} className="text-[#C3CAC0]" aria-hidden="true" />
          </button>
        </div>

        <div className="flex items-center justify-between border-b border-[#EEF0EC] py-4">
          <span className="text-[16px] text-[#1F2937]">交易方式</span>
          <button
            type="button"
            onClick={() => setSheet("trade")}
            className="flex items-center gap-1 text-[15px] text-[#9AA39A]"
          >
            {tradeMethod}
            <ChevronRight size={18} className="text-[#C3CAC0]" aria-hidden="true" />
          </button>
        </div>

        <div className="flex items-center justify-between border-b border-[#EEF0EC] py-4">
          <span className="text-[16px] text-[#1F2937]">支持当面验货</span>
          <button
            type="button"
            role="switch"
            aria-checked={inspection}
            aria-label="支持当面验货"
            onClick={() => setInspection((value) => !value)}
            className={`relative h-[28px] w-[54px] rounded-full transition-colors ${
              inspection ? "bg-[#3DCF7E]" : "bg-[#E3E7E0]"
            }`}
          >
            <span
              className={`absolute top-[3px] h-[22px] w-[22px] rounded-full bg-white shadow-[0_1px_3px_rgba(31,41,55,0.2)] transition-all ${
                inspection ? "left-[29px]" : "left-[3px]"
              }`}
            />
          </button>
        </div>

        <div className="mt-auto pt-8">
          {error ? (
            <p className="mb-3 text-[13px] text-price" role="alert">
              {error}
            </p>
          ) : null}

          <button
            type="submit"
            disabled={submitting}
            className="h-12 w-full rounded-[14px] bg-[#3DCF7E] text-[16px] font-semibold text-white active:opacity-90 disabled:opacity-60"
          >
            {submitting ? "发布中…" : "确认发布"}
          </button>
        </div>
      </form>

      {toast ? (
        <div
          role="status"
          className="fixed bottom-[86px] left-1/2 z-50 -translate-x-1/2 rounded-full bg-black/75 px-4 py-2 text-[13px] text-white"
        >
          {toast}
        </div>
      ) : null}

      {sheet ? (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/30"
          onClick={() => setSheet(null)}
        >
          <div
            className="w-full max-w-[430px] rounded-t-2xl bg-white p-4 pb-[calc(16px+env(safe-area-inset-bottom))]"
            onClick={(event) => event.stopPropagation()}
          >
            <p className="mb-3 text-center text-[15px] font-semibold text-[#1F2937]">
              {sheet === "building"
                ? "选择所在楼栋"
                : sheet === "trade"
                  ? "选择交易方式"
                  : "选择商品类型"}
            </p>
            <div className="max-h-[50vh] space-y-1 overflow-y-auto">
              {sheetOptions.map((item) => {
                const selected = sheetValue === item;

                return (
                  <button
                    key={item}
                    type="button"
                    onClick={() => {
                      if (sheet === "building") setBuilding(item);
                      else if (sheet === "trade") setTradeMethod(item);
                      else setCategory(item as Category);
                      setSheet(null);
                    }}
                    aria-pressed={selected}
                    className={`block w-full rounded-xl px-3 py-3 text-left text-[15px] ${
                      selected
                        ? "bg-[#F1F9E8] font-semibold text-[#2F6B34]"
                        : "text-[#4B5563]"
                    }`}
                  >
                    {item}
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              onClick={() => setSheet(null)}
              className="mt-3 h-11 w-full rounded-xl bg-[#F5F6F3] text-[15px] font-medium text-[#4B5563]"
            >
              取消
            </button>
          </div>
        </div>
      ) : null}

      <BottomNav active="publish" />
    </main>
  );
}
