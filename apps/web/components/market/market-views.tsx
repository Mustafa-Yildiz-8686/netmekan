"use client";

import { useCallback, useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Button, Input } from "@netmekan/ui";
import type { ListingDetail, ListingList, ListingSummary } from "@netmekan/contracts";
import { Link, useRouter } from "@/i18n/navigation";
import { apiGet, apiPost } from "@/lib/auth-client";

export function MarketIndex() {
  const t = useTranslations("Market");
  const locale = useLocale();
  const [items, setItems] = useState<ListingSummary[]>([]);
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [categorySlug, setCategory] = useState("elektronik");
  const [price, setPrice] = useState("");
  const [city, setCity] = useState("");
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const result = await apiGet<ListingList>(`/market/listings?q=${encodeURIComponent(q)}`);
    if (result.ok) setItems(result.data.items);
  }, [q]);

  useEffect(() => {
    void load();
  }, [load]);

  async function create(event: React.FormEvent) {
    event.preventDefault();
    const result = await apiPost<ListingSummary>(
      "/market/listings",
      {
        title,
        description,
        categorySlug,
        kind: "sell",
        priceMinor: price ? Math.round(Number(price) * 100) : undefined,
        condition: "good",
        city: city || undefined,
      },
      true,
    );
    if (!result.ok) {
      setError(result.error.status === 401 ? t("login") : result.error.message);
      return;
    }
    setOpen(false);
    setTitle("");
    setDescription("");
    await load();
  }

  const formatter = new Intl.NumberFormat(locale === "tr" ? "tr-TR" : "en-US", {
    style: "currency",
    currency: "TRY",
  });

  return (
    <div className="mx-auto max-w-5xl py-8">
      <header className="border-b border-[var(--border)] pb-5">
        <h1 className="text-3xl font-black tracking-tight">{t("title")}</h1>
        <p className="mt-2 text-sm text-[var(--text-muted)]">{t("description")}</p>
        <div className="mt-3 flex flex-wrap items-end gap-2">
          <div className="w-64">
            <Input
              label={t("search")}
              name="market-q"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </div>
          <Button size="sm" onClick={() => setOpen((value) => !value)}>
            {t("newListing")}
          </Button>
          <Link href="/wallet" className="text-sm text-[var(--link)] hover:underline">
            {t("wallet")}
          </Link>
        </div>
      </header>
      {open ? (
        <form
          onSubmit={create}
          className="mt-4 space-y-3 rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-4"
        >
          <Input
            label={t("titleLabel")}
            name="listing-title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
          />
          <label className="block text-sm font-medium">
            {t("descriptionLabel")}
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={4}
              required
              className="mt-1 block w-full rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm"
            />
          </label>
          <label className="block text-sm font-medium">
            {t("category")}
            <select
              value={categorySlug}
              onChange={(e) => setCategory(e.target.value)}
              className="mt-1 block h-10 w-full rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)] px-3 text-sm"
            >
              <option value="elektronik">Elektronik</option>
              <option value="kitap-ders">Kitap & Ders Notu</option>
              <option value="ev-yasam">Ev & Yaşam</option>
              <option value="hobi-koleksiyon">Hobi & Koleksiyon</option>
              <option value="hizmetler">Hizmetler (onay gerekir)</option>
            </select>
          </label>
          <Input
            label={t("price")}
            name="listing-price"
            type="number"
            min={0}
            step="0.01"
            value={price}
            onChange={(e) => setPrice(e.target.value)}
          />
          <Input
            label={t("city")}
            name="listing-city"
            value={city}
            onChange={(e) => setCity(e.target.value)}
          />
          {error ? <p className="text-xs text-[var(--danger)]">{error}</p> : null}
          <Button type="submit">{t("create")}</Button>
        </form>
      ) : null}
      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((listing) => (
          <article
            key={listing.id}
            className="rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-4"
          >
            <p className="text-xs text-[var(--text-muted)]">
              {listing.category.name} · {listing.city}
            </p>
            <h2 className="mt-1 font-semibold">
              <Link href={`/market/${listing.publicId}`} className="hover:text-[var(--primary)]">
                {listing.title}
              </Link>
            </h2>
            <p className="mt-1 text-sm font-bold">
              {listing.priceMinor === 0
                ? t("free")
                : listing.priceMinor
                  ? formatter.format(listing.priceMinor / 100)
                  : t("offer")}
            </p>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              @{listing.seller.username} · {t(`condition_${listing.condition}`)}
            </p>
          </article>
        ))}
        {items.length === 0 ? (
          <p className="text-sm text-[var(--text-muted)]">{t("empty")}</p>
        ) : null}
      </div>
    </div>
  );
}

export function ListingPage({ publicId }: { publicId: string }) {
  const t = useTranslations("Market");
  const locale = useLocale();
  const router = useRouter();
  const [detail, setDetail] = useState<ListingDetail | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiGet<ListingDetail>(`/market/listings/${publicId}`).then((result) => {
      if (result.ok) setDetail(result.data);
      else setError(result.error.message);
    });
  }, [publicId]);

  async function contact() {
    const result = await apiPost<{ conversationId: string }>(
      `/market/listings/${publicId}/contact`,
      {},
      true,
    );
    if (result.ok) router.push(`/chat?c=${result.data.conversationId}`);
    else setError(result.error.status === 401 ? t("login") : result.error.message);
  }

  async function favorite() {
    const result = await apiPost(`/market/listings/${publicId}/favorite`, {}, true);
    if (result.ok) {
      setDetail((current) =>
        current
          ? { ...current, listing: { ...current.listing, isFavorite: !current.listing.isFavorite } }
          : current,
      );
    }
  }

  if (!detail)
    return <p className="py-10 text-sm text-[var(--text-muted)]">{error ?? t("loading")}</p>;
  const { listing } = detail;
  const formatter = new Intl.NumberFormat(locale === "tr" ? "tr-TR" : "en-US", {
    style: "currency",
    currency: "TRY",
  });

  return (
    <div className="mx-auto max-w-3xl py-8">
      <Link href="/market" className="text-sm text-[var(--link)] hover:underline">
        ← {t("title")}
      </Link>
      <h1 className="mt-3 text-3xl font-black tracking-tight">{listing.title}</h1>
      <p className="mt-1 text-sm text-[var(--text-muted)]">
        {listing.category.name} · {listing.city} · @{listing.seller.username}
      </p>
      <p className="mt-2 text-xl font-bold">
        {listing.priceMinor === 0
          ? t("free")
          : listing.priceMinor
            ? formatter.format(listing.priceMinor / 100)
            : t("offer")}
      </p>
      {listing.imageUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={listing.imageUrl}
          alt=""
          className="mt-4 max-h-80 rounded-[var(--radius-lg)] object-cover"
        />
      ) : null}
      <div
        className="prose-netmekan mt-4 text-sm"
        dangerouslySetInnerHTML={{ __html: detail.descriptionHtml }}
      />
      <div className="mt-4 flex gap-2">
        {detail.canContact ? <Button onClick={contact}>{t("contact")}</Button> : null}
        <Button variant="secondary" onClick={favorite}>
          {listing.isFavorite ? `★ ${t("favorited")}` : `☆ ${t("favorite")}`}
        </Button>
      </div>
      <p className="mt-4 rounded-[var(--radius-md)] bg-[var(--surface-2)] p-3 text-xs text-[var(--text-muted)]">
        {t("safety")}
      </p>
      {error ? <p className="mt-2 text-xs text-[var(--danger)]">{error}</p> : null}
    </div>
  );
}

export function WalletView() {
  const t = useTranslations("Market");
  const [balance, setBalance] = useState(0);
  const [items, setItems] = useState<Array<{ key: string; nameTr: string; price: number }>>([]);
  const [orders, setOrders] = useState<
    Array<{ publicId: string; productKey: string; status: string; amountMinor: number }>
  >([]);
  const [message, setMessage] = useState<string | null>(null);

  const load = useCallback(async () => {
    const [points, shop, orderList] = await Promise.all([
      apiGet<{ balance: number }>("/me/points"),
      apiGet<Array<{ key: string; nameTr: string; price: number }>>("/shop/items"),
      apiGet<Array<{ publicId: string; productKey: string; status: string; amountMinor: number }>>(
        "/me/orders",
      ),
    ]);
    if (points.ok) setBalance(points.data.balance);
    if (shop.ok) setItems(shop.data);
    if (orderList.ok) setOrders(orderList.data);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function buy(key: string) {
    const result = await apiPost(
      `/shop/items/${key}/buy`,
      { idempotencyKey: `shop-${key}-${Date.now()}` },
      true,
    );
    setMessage(result.ok ? t("bought") : result.error.message);
    await load();
  }

  async function checkout(productKey: string) {
    const result = await apiPost<{ publicId: string }>(
      "/payments/checkout",
      { productKey, idempotencyKey: `order-${productKey}-${Date.now()}` },
      true,
    );
    if (!result.ok) {
      setMessage(result.error.status === 401 ? t("login") : result.error.message);
      return;
    }
    const paid = await apiPost(`/payments/fakepay/${result.data.publicId}/pay`, {}, true);
    setMessage(paid.ok ? t("testPaid") : paid.error.message);
    await load();
  }

  return (
    <div className="mx-auto max-w-3xl py-8">
      <h1 className="text-3xl font-black tracking-tight">{t("wallet")}</h1>
      <p className="mt-2 text-lg font-bold">{balance} NP</p>
      <p className="mt-1 text-xs text-[var(--text-muted)]">{t("testMode")}</p>
      {message ? <p className="mt-2 text-sm text-[var(--primary)]">{message}</p> : null}

      <h2 className="mt-6 text-lg font-bold">{t("shop")}</h2>
      <ul className="mt-2 divide-y divide-[var(--border)] rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)]">
        {items.map((item) => (
          <li key={item.key} className="flex items-center gap-3 p-3">
            <span className="flex-1 text-sm">{item.nameTr}</span>
            <span className="text-sm">{item.price} NP</span>
            <Button size="sm" variant="secondary" onClick={() => buy(item.key)}>
              {t("buy")}
            </Button>
          </li>
        ))}
      </ul>

      <h2 className="mt-6 text-lg font-bold">{t("supporter")}</h2>
      <div className="mt-2 flex flex-wrap gap-2">
        <Button onClick={() => checkout("supporter_month")}>{t("supporterMonth")}</Button>
        <Button variant="secondary" onClick={() => checkout("np_100")}>
          {t("npPack")}
        </Button>
      </div>

      <h2 className="mt-6 text-lg font-bold">{t("orders")}</h2>
      <ul className="mt-2 divide-y divide-[var(--border)] rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)]">
        {orders.map((order) => (
          <li key={order.publicId} className="flex justify-between p-3 text-sm">
            <span>{order.productKey}</span>
            <span className="text-[var(--text-muted)]">
              {order.status} · {(order.amountMinor / 100).toFixed(2)} TRY
            </span>
          </li>
        ))}
        {orders.length === 0 ? (
          <li className="p-3 text-sm text-[var(--text-muted)]">{t("noOrders")}</li>
        ) : null}
      </ul>
    </div>
  );
}
