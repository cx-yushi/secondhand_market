"use client";

import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from "react";
import { useRouter } from "next/navigation";
import { ChevronRight, ImagePlus, Plus, X } from "lucide-react";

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
  file: File | null;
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
  const [imageError, setImageError] = useState("");
  const [priceError, setPriceError] = useState("");
  const [titleError, setTitleError] = useState("");
  const [submitError, setSubmitError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [loadingItem, setLoadingItem] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const objectUrlsRef = useRef<string[]>([]);

  useEffect(() => {
    const urls = objectUrlsRef.current;
    return () => {
      urls.forEach((url) => URL.revokeObjectURL(url));
    };
  }, []);

  // 带 ?edit=<id> 进入时，读取自己的商品并预填表单
  useEffect(() => {
    const client = supabase;
    if (!client || !user) return;

    const params = new URLSearchParams(window.location.search);
    const editId = Number(params.get("edit"));
    if (!Number.isFinite(editId) || editId <= 0) return;

    let active = true;

    async function loadItem() {
      setLoadingItem(true);

      const { data, error: loadError } = await client!
        .from(ITEMS_TABLE)
        .select(
          "id, seller_id, title, description, price_cents, images, category, building, trade_method, supports_inspection",
        )
        .eq("id", editId)
        .maybeSingle();

      if (!active) return;

      if (loadError || !data) {
        setSubmitError("商品不存在或已被删除");
        setLoadingItem(false);
        return;
      }
      if (data.seller_id !== user!.id) {
        setSubmitError("只能编辑自己发布的商品");
        setLoadingItem(false);
        return;
      }

      setEditingId(data.id as number);
      setTitle((data.title as string) ?? "");
      setDescription((data.description as string) ?? "");
      setPrice(
        typeof data.price_cents === "number"
          ? String(data.price_cents / 100)
          : "",
      );
      setImages(
        ((data.images as string[] | null) ?? []).slice(0, MAX_IMAGES).map(
          (url, index) => ({
            id: `existing-${index}-${url}`,
            url,
            file: null,
          }),
        ),
      );
      if (
        typeof data.category === "string" &&
        (CATEGORIES as string[]).includes(data.category)
      ) {
        setCategory(data.category as Category);
      }
      if (typeof data.building === "string" && data.building) {
        setBuilding(data.building);
      }
      if (
        typeof data.trade_method === "string" &&
        TRADE_METHODS.includes(data.trade_method)
      ) {
        setTradeMethod(data.trade_method);
      }
      setInspection(Boolean(data.supports_inspection));
      setLoadingItem(false);
    }

    void loadItem();

    return () => {
      active = false;
    };
  }, [user]);

  function handlePickImages(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? []);
    event.target.value = "";
    if (files.length === 0) return;

    if (files.some((file) => file.size > MAX_SIZE)) {
      setImageError("单张图片不能超过 5MB，请压缩后再上传");
      return;
    }

    const room = MAX_IMAGES - images.length;
    if (room <= 0) {
      setImageError(`最多上传 ${MAX_IMAGES} 张图片`);
      return;
    }

    const accepted = files.slice(0, room);
    setImageError(files.length > room ? `最多上传 ${MAX_IMAGES} 张图片` : "");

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
      if (target?.file) {
        URL.revokeObjectURL(target.url);
        objectUrlsRef.current = objectUrlsRef.current.filter(
          (url) => url !== target.url,
        );
      }
      return prev.filter((image) => image.id !== id);
    });
    setImageError("");
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;

    const nextImageError = images.length === 0 ? "至少上传一张实拍图" : "";
    const nextPriceError =
      !price || Number(price) <= 0 ? "请输入正确的价格" : "";
    const nextTitleError = !title.trim() ? "给闲置写个标题吧" : "";

    setImageError(nextImageError);
    setPriceError(nextPriceError);
    setTitleError(nextTitleError);

    if (nextImageError || nextPriceError || nextTitleError) return;

    if (!supabase) {
      setSubmitError(SUPABASE_CONFIG_ERROR);
      return;
    }
    if (!user) {
      setSubmitError("登录还没完成，请刷新页面重试");
      return;
    }

    setSubmitError("");
    setSubmitting(true);

    try {
      const keptUrls = images
        .filter((image) => !image.file)
        .map((image) => image.url);
      const uploadedUrls: string[] = [];

      for (const [index, image] of images.entries()) {
        if (!image.file) continue;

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

        uploadedUrls.push(data.publicUrl);
      }

      const imageUrls = [...keptUrls, ...uploadedUrls].slice(0, MAX_IMAGES);

      const payload = {
        title: title.trim(),
        description: description.trim(),
        price_cents: Math.round(Number(price) * 100),
        images: imageUrls,
        building,
        category,
        supports_inspection: inspection,
        trade_method: tradeMethod,
      };

      if (editingId) {
        const { data: updated, error: updateError } = await supabase
          .from(ITEMS_TABLE)
          .update(payload)
          .eq("id", editingId)
          .select("id");

        if (updateError || !updated || updated.length === 0) {
          throw new Error(
            updateError
              ? `保存失败：${updateError.message}`
              : "保存失败：没有权限修改这条商品",
          );
        }

        router.push(`/item/${editingId}`);
        router.refresh();
        return;
      }

      const { error: insertError } = await supabase
        .from(ITEMS_TABLE)
        .insert({ seller_id: user.id, ...payload });

      if (insertError) {
        throw new Error(`发布失败：${insertError.message}`);
      }

      router.push("/");
      router.refresh();
    } catch (submitFailure) {
      setSubmitError(
        submitFailure instanceof Error
          ? submitFailure.message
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
    <main className="relative min-h-dvh bg-[#F4F5F1] pb-[calc(84px+env(safe-area-inset-bottom))]">
      <header className="sticky top-0 z-30 bg-[linear-gradient(180deg,#D9F5A6_0%,#F4F5F1_100%)] px-5 pb-4 pt-6">
        <h1 className="text-[24px] font-bold tracking-[-0.01em] text-[#17251A]">
          {editingId ? "编辑闲置" : "发布闲置"}
        </h1>
        <p className="mt-1 text-[13px] text-[#5B6573]">
          {loadingItem
            ? "正在加载商品信息…"
            : editingId
              ? "修改后会立即同步到商品页"
              : "拍几张实拍图，同校同学更容易下单"}
        </p>
      </header>

      <form className="px-4" onSubmit={handleSubmit}>
        {/* 图片 */}
        <section className="rounded-2xl bg-white p-4 shadow-[0_2px_10px_rgba(31,41,55,0.04)]">
          <div className="flex items-center justify-between">
            <span className="text-[14px] font-medium text-[#1F2937]">
              实拍图
            </span>
            <span className="text-[12px] text-[#A6AEA6]">
              {images.length}/{MAX_IMAGES}
            </span>
          </div>
          <p
            className={`mt-1 text-[12px] leading-5 ${
              imageError ? "text-[#FF3B30]" : "text-[#A6AEA6]"
            }`}
            role={imageError ? "alert" : undefined}
          >
            {imageError ||
              `单张不超过 5MB，最多 ${MAX_IMAGES} 张，支持 JPG / PNG / WebP`}
          </p>

          <div className="mt-3">
            {images.length === 0 ? (
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex h-[168px] w-full flex-col items-center justify-center rounded-xl border border-dashed border-[#CBD4C8] bg-[#F8FBF4]"
              >
                <span className="flex h-11 w-11 items-center justify-center rounded-full bg-white text-[#4CAF50] shadow-[0_2px_8px_rgba(76,175,80,0.16)]">
                  <ImagePlus size={22} strokeWidth={1.8} aria-hidden="true" />
                </span>
                <span className="mt-3 text-[14px] font-medium text-[#3F4653]">
                  添加实拍图
                </span>
                <span className="mt-1 text-[12px] text-[#A6AEA6]">
                  至少一张，第一张作封面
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
                    {index === 0 ? (
                      <span className="absolute bottom-1 left-1 rounded-full bg-black/45 px-1.5 py-0.5 text-[10px] text-white">
                        封面
                      </span>
                    ) : null}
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
                    className="flex aspect-square flex-col items-center justify-center rounded-xl border border-dashed border-[#CBD4C8] bg-[#F8FBF4] text-[#9AA39A]"
                  >
                    <Plus size={24} strokeWidth={1.8} aria-hidden="true" />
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
        </section>

        {/* 价格与描述 */}
        <section className="mt-3 rounded-2xl bg-white px-4 shadow-[0_2px_10px_rgba(31,41,55,0.04)]">
          <div className="border-b border-[#F0F2EE] py-3.5">
            <div className="flex items-center gap-3">
              <span className="text-[22px] font-bold leading-none text-price">
                ¥
              </span>
              <input
                value={price}
                onChange={(event) => {
                  setPrice(event.target.value);
                  setPriceError("");
                }}
                inputMode="decimal"
                placeholder={priceError ? "请输入正确的价格" : "输入价格"}
                aria-label="价格"
                aria-invalid={Boolean(priceError)}
                className={`min-w-0 flex-1 bg-transparent text-[22px] font-bold tracking-tight text-[#17251A] outline-none placeholder:text-[17px] placeholder:font-normal ${
                  priceError
                    ? "placeholder:text-[#FF3B30]"
                    : "placeholder:text-[#A3AAA3]"
                }`}
              />
            </div>
          </div>

          <div className="border-b border-[#F0F2EE] py-3.5">
            <input
              value={title}
              onChange={(event) => {
                setTitle(event.target.value);
                setTitleError("");
              }}
              maxLength={40}
              placeholder={titleError ? "给闲置写个标题吧" : "写个吸引人的标题吧"}
              aria-label="标题"
              aria-invalid={Boolean(titleError)}
              className={`w-full bg-transparent text-[16px] text-[#1F2937] outline-none ${
                titleError
                  ? "placeholder:text-[#FF3B30]"
                  : "placeholder:text-[#A3AAA3]"
              }`}
            />
          </div>

          <div className="py-3.5">
            <textarea
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              maxLength={300}
              rows={3}
              placeholder="描述一下闲置的成色、入手渠道或转手原因…"
              aria-label="描述"
              className="w-full resize-none bg-transparent text-[15px] leading-6 text-[#1F2937] outline-none placeholder:text-[#A3AAA3]"
            />
            <p className="text-right text-[11px] text-[#C3CAC0]">
              {description.length}/300
            </p>
          </div>
        </section>

        {/* 分类 / 楼栋 / 交易方式 / 验货 */}
        <section className="mt-3 rounded-2xl bg-white px-4 shadow-[0_2px_10px_rgba(31,41,55,0.04)]">
          {[
            { label: "商品类型", value: category, onClick: () => setSheet("category") },
            { label: "所在楼栋", value: building, onClick: () => setSheet("building") },
            { label: "交易方式", value: tradeMethod, onClick: () => setSheet("trade") },
          ].map((row) => (
            <button
              key={row.label}
              type="button"
              onClick={row.onClick}
              className="flex w-full items-center justify-between border-b border-[#F0F2EE] py-4 text-left"
            >
              <span className="text-[15px] text-[#1F2937]">{row.label}</span>
              <span className="flex items-center gap-1 text-[14px] text-[#8A928A]">
                {row.value}
                <ChevronRight
                  size={17}
                  className="text-[#C3CAC0]"
                  aria-hidden="true"
                />
              </span>
            </button>
          ))}

          <div className="flex items-center justify-between py-4">
            <div>
              <p className="text-[15px] text-[#1F2937]">支持当面验货</p>
              <p className="mt-0.5 text-[12px] text-[#A6AEA6]">
                线下当面确认成色更放心
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={inspection}
              aria-label="支持当面验货"
              onClick={() => setInspection((value) => !value)}
              className={`relative h-[28px] w-[54px] shrink-0 rounded-full transition-colors ${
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
        </section>

        {submitError ? (
          <p
            className="mt-4 rounded-xl bg-[#FFF1F0] px-3 py-2.5 text-[13px] leading-5 text-[#C2554A]"
            role="alert"
          >
            {submitError}
          </p>
        ) : null}

        <button
          type="submit"
          disabled={submitting}
          className="mt-5 h-12 w-full rounded-full bg-[#3DCF7E] text-[16px] font-semibold text-white shadow-[0_6px_16px_rgba(61,207,126,0.28)] active:opacity-90 disabled:opacity-60"
        >
          {submitting
            ? editingId
              ? "保存中…"
              : "发布中…"
            : editingId
              ? "保存修改"
              : "确认发布"}
        </button>
      </form>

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
