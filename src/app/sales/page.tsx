"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  MessageCircle,
  Minus,
  Plus,
  Printer,
  QrCode,
  Receipt,
  Search,
  ShoppingCart,
  Trash2,
} from "lucide-react";
import { useMunshi } from "@/components/MunshiProvider";
import { BarcodeScannerModal } from "@/components/BarcodeScannerModal";
import { buildSaleWhatsappReceipt } from "@/lib/i18n";
import {
  formatPkr,
  normalizePakistaniPhoneForWa,
  parsePkrToPaisa,
} from "@/lib/money";
import { getOfflineDb, queueSaleRecord } from "@/lib/offline";
import type { Customer, Item, Sale, SaleLine } from "@/types/munshi";

interface CartLine {
  item: Item;
  qty: number;
}

export default function SalesPosPage() {
  const router = useRouter();
  const { dict, language, shop, userId, actorName, loading, triggerSync } =
    useMunshi();

  const [items, setItems] = useState<Item[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [recentSales, setRecentSales] = useState<Sale[]>([]);
  const [search, setSearch] = useState("");
  const [scannerOpen, setScannerOpen] = useState(false);

  const [cart, setCart] = useState<CartLine[]>([]);
  const [discountRs, setDiscountRs] = useState("");
  const [paymentMode, setPaymentMode] = useState<"cash" | "udhaar">("cash");
  const [selectedCustomerId, setSelectedCustomerId] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Completed receipt view
  const [receipt, setReceipt] = useState<{
    sale: Sale;
    lines: SaleLine[];
    customerPhone: string | null;
  } | null>(null);

  const loadPosData = useCallback(async () => {
    if (!shop || typeof window === "undefined") return;
    const db = getOfflineDb();
    const [itemList, custList, salesList] = await Promise.all([
      db.items.where("shop_id").equals(shop.id).filter((i) => i.is_active).toArray(),
      db.customers
        .where("shop_id")
        .equals(shop.id)
        .filter((c) => !c.is_archived)
        .toArray(),
      db.sales.where("shop_id").equals(shop.id).toArray(),
    ]);
    itemList.sort((a, b) => a.name.localeCompare(b.name));
    custList.sort((a, b) => a.name.localeCompare(b.name));
    salesList.sort((a, b) => b.created_at.localeCompare(a.created_at));
    setItems(itemList);
    setCustomers(custList);
    setRecentSales(salesList.slice(0, 10));
  }, [shop]);

  useEffect(() => {
    if (loading) return;
    if (!shop) {
      router.replace(userId ? "/onboarding" : "/login");
      return;
    }
    void loadPosData();
  }, [loading, shop, userId, router, loadPosData]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (i) =>
        i.name.toLowerCase().includes(q) ||
        (i.name_urdu ?? "").toLowerCase().includes(q) ||
        (i.barcode ?? "").toLowerCase().includes(q)
    );
  }, [items, search]);

  const addItemToCart = (item: Item) => {
    setError(null);
    setCart((prev) => {
      const idx = prev.findIndex((c) => c.item.id === item.id);
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = { ...copy[idx], qty: Number((copy[idx].qty + 1).toFixed(3)) };
        return copy;
      }
      return [...prev, { item, qty: 1 }];
    });
  };

  const updateCartQty = (itemId: string, nextQty: number) => {
    if (nextQty <= 0) {
      setCart((prev) => prev.filter((c) => c.item.id !== itemId));
      return;
    }
    setCart((prev) =>
      prev.map((c) => (c.item.id === itemId ? { ...c, qty: nextQty } : c))
    );
  };

  const subtotalPaisa = useMemo(
    () =>
      cart.reduce(
        (sum, line) => sum + Math.round(line.item.sell_price_paisa * line.qty),
        0
      ),
    [cart]
  );

  const discountPaisa = useMemo(() => {
    const parsed = parsePkrToPaisa(discountRs || "0", { allowZero: true }) ?? 0;
    return Math.min(subtotalPaisa, Math.max(0, parsed));
  }, [discountRs, subtotalPaisa]);

  const finalTotalPaisa = Math.max(0, subtotalPaisa - discountPaisa);

  const handleCompleteSale = async () => {
    if (!shop || cart.length === 0) return;

    const selectedCustomer =
      paymentMode === "udhaar"
        ? customers.find((c) => c.id === selectedCustomerId) ?? null
        : null;

    if (paymentMode === "udhaar" && !selectedCustomer) {
      setError(dict.sales.selectCustomer);
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const { sale, saleLines } = await queueSaleRecord({
        shopId: shop.id,
        userId,
        actorName,
        lines: cart,
        discountPaisa,
        paymentMode,
        customer: selectedCustomer,
      });

      setReceipt({
        sale,
        lines: saleLines,
        customerPhone:
          selectedCustomer?.whatsapp_phone || selectedCustomer?.phone || null,
      });
      setCart([]);
      setDiscountRs("");
      setPaymentMode("cash");
      setSelectedCustomerId("");
      await loadPosData();
      void triggerSync();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not complete sale");
    } finally {
      setSubmitting(false);
    }
  };

  const openPastReceipt = async (sale: Sale) => {
    if (!shop) return;
    const db = getOfflineDb();
    const lines = await db.saleLines.where("sale_id").equals(sale.id).toArray();
    const cust = sale.customer_id ? customers.find((c) => c.id === sale.customer_id) : null;
    setReceipt({
      sale,
      lines,
      customerPhone: cust?.whatsapp_phone || cust?.phone || null,
    });
  };

  if (loading || !shop) return null;

  // Receipt View
  if (receipt) {
    const waText = buildSaleWhatsappReceipt({
      lang: language,
      shopName: shop.name,
      customerName: receipt.sale.customer_name ?? null,
      paymentMode: receipt.sale.payment_mode,
      lines: receipt.lines,
      discountPaisa: receipt.sale.discount_paisa,
      totalPaisa: receipt.sale.total_paisa,
    });
    const waDigits = normalizePakistaniPhoneForWa(receipt.customerPhone);
    const waHref = waDigits
      ? `https://wa.me/${waDigits}?text=${encodeURIComponent(waText)}`
      : `https://wa.me/?text=${encodeURIComponent(waText)}`;

    return (
      <div className="max-w-md mx-auto space-y-4">
        <div className="bg-white rounded-3xl border border-gray-200 p-6 shadow-sm space-y-4 print:border-0 print:shadow-none">
          <div className="text-center border-b border-dashed border-gray-300 pb-4">
            <Receipt className="w-8 h-8 text-blue-900 mx-auto mb-1 print:hidden" />
            <h1 className="text-xl font-extrabold text-gray-900">{shop.name}</h1>
            {shop.city && <p className="text-xs text-gray-500">{shop.city}</p>}
            <p className="text-xs font-bold text-blue-900 mt-1">
              {dict.sales.receiptTitle} #{receipt.sale.id.slice(0, 6).toUpperCase()}
            </p>
            <p className="text-[11px] text-gray-500">
              {new Date(receipt.sale.created_at).toLocaleString("en-PK")}
            </p>
            {receipt.sale.created_by_name && (
              <p className="text-[11px] text-gray-500">
                {dict.roles.recordedBy} {receipt.sale.created_by_name}
              </p>
            )}
          </div>

          {receipt.sale.customer_name && (
            <div className="text-sm font-bold text-gray-800 flex justify-between">
              <span>Customer:</span>
              <span>{receipt.sale.customer_name}</span>
            </div>
          )}

          <div className="divide-y divide-gray-100 text-sm">
            {receipt.lines.map((line) => (
              <div key={line.id} className="py-2 flex justify-between gap-2">
                <div>
                  <div className="font-semibold text-gray-900">{line.item_name}</div>
                  <div className="text-xs text-gray-500">
                    {line.qty} x {formatPkr(line.unit_price_paisa)}
                  </div>
                </div>
                <div className="font-bold text-gray-900">
                  {formatPkr(line.line_total_paisa)}
                </div>
              </div>
            ))}
          </div>

          <div className="border-t border-dashed border-gray-300 pt-3 space-y-1.5 text-sm">
            <div className="flex justify-between text-gray-600">
              <span>{dict.sales.subtotal}</span>
              <span>{formatPkr(receipt.sale.subtotal_paisa)}</span>
            </div>
            {receipt.sale.discount_paisa > 0 && (
              <div className="flex justify-between text-amber-700 font-semibold">
                <span>{dict.sales.discountLabel}</span>
                <span>-{formatPkr(receipt.sale.discount_paisa)}</span>
              </div>
            )}
            <div className="flex justify-between text-lg font-extrabold text-gray-900 pt-1">
              <span>{dict.sales.total}</span>
              <span>{formatPkr(receipt.sale.total_paisa)}</span>
            </div>
            <div className="text-xs font-bold text-end uppercase text-blue-900">
              {receipt.sale.payment_mode === "udhaar"
                ? dict.sales.udhaarMode
                : dict.sales.cashMode}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 print:hidden">
          <button
            type="button"
            onClick={() => window.print()}
            className="py-3.5 px-4 rounded-2xl bg-gray-900 text-white font-bold flex items-center justify-center gap-2"
          >
            <Printer className="w-5 h-5" />
            <span>{dict.sales.printBtn}</span>
          </button>
          <a
            href={waHref}
            target="_blank"
            rel="noopener noreferrer"
            className="py-3.5 px-4 rounded-2xl bg-[#25D366] text-gray-950 font-extrabold flex items-center justify-center gap-2"
          >
            <MessageCircle className="w-5 h-5" />
            <span>{dict.sales.whatsappShareBtn}</span>
          </a>
        </div>

        <button
          type="button"
          onClick={() => setReceipt(null)}
          className="w-full py-4 rounded-2xl bg-blue-900 text-white font-extrabold text-base print:hidden"
        >
          {dict.sales.newSaleBtn}
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-extrabold text-gray-900 flex items-center gap-2">
        <ShoppingCart className="w-6 h-6 text-blue-900" />
        <span>{dict.sales.title}</span>
      </h1>

      {/* Cart Box */}
      <section className="bg-white rounded-3xl border border-gray-200 p-4 shadow-sm space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-extrabold text-base text-gray-900">
            {dict.sales.cartTitle} ({cart.length})
          </h2>
          <span className="text-lg font-extrabold text-blue-900">
            {formatPkr(finalTotalPaisa)}
          </span>
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-800 text-sm font-medium">
            {error}
          </div>
        )}

        {cart.length === 0 ? (
          <p className="text-sm text-gray-500 py-3 text-center">
            {dict.sales.emptyCart}
          </p>
        ) : (
          <div className="space-y-2.5">
            {cart.map((line) => (
              <div
                key={line.item.id}
                className="flex items-center justify-between gap-2 bg-gray-50 rounded-2xl p-3"
              >
                <div className="min-w-0 flex-1">
                  <div className="font-bold text-sm text-gray-900 truncate">
                    {line.item.name}
                  </div>
                  <div className="text-xs text-gray-500">
                    {formatPkr(line.item.sell_price_paisa)} / {line.item.unit}
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => updateCartQty(line.item.id, line.qty - 1)}
                    className="w-9 h-9 rounded-xl bg-white border border-gray-300 flex items-center justify-center"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <input
                    type="number"
                    step="0.1"
                    min="0.1"
                    value={line.qty}
                    onChange={(e) =>
                      updateCartQty(line.item.id, Number(e.target.value) || 0)
                    }
                    className="w-14 text-center font-extrabold text-sm rounded-xl border border-gray-300 py-1.5 bg-white"
                  />
                  <button
                    type="button"
                    onClick={() => updateCartQty(line.item.id, line.qty + 1)}
                    className="w-9 h-9 rounded-xl bg-white border border-gray-300 flex items-center justify-center"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => updateCartQty(line.item.id, 0)}
                    className="p-2 text-red-600"
                    aria-label="Remove"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}

            {/* Discount + Payment Mode */}
            <div className="grid grid-cols-2 gap-3 pt-2 border-t border-gray-100">
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1">
                  {dict.sales.discountLabel}
                </label>
                <input
                  type="number"
                  inputMode="numeric"
                  min="0"
                  value={discountRs}
                  onChange={(e) => setDiscountRs(e.target.value)}
                  placeholder="0"
                  className="w-full rounded-xl border border-gray-300 px-3 py-2.5 text-base font-bold"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1">
                  Mode
                </label>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => setPaymentMode("cash")}
                    className={`py-2.5 rounded-xl text-xs font-extrabold border ${
                      paymentMode === "cash"
                        ? "bg-blue-900 text-white border-blue-900"
                        : "bg-white text-gray-700 border-gray-300"
                    }`}
                  >
                    {dict.sales.cashMode}
                  </button>
                  <button
                    type="button"
                    onClick={() => setPaymentMode("udhaar")}
                    className={`py-2.5 rounded-xl text-xs font-extrabold border ${
                      paymentMode === "udhaar"
                        ? "bg-red-600 text-white border-red-600"
                        : "bg-white text-gray-700 border-gray-300"
                    }`}
                  >
                    {dict.sales.udhaarMode}
                  </button>
                </div>
              </div>
            </div>

            {paymentMode === "udhaar" && (
              <div>
                <label className="block text-xs font-bold text-red-700 mb-1">
                  {dict.sales.selectCustomer}
                </label>
                <select
                  value={selectedCustomerId}
                  onChange={(e) => setSelectedCustomerId(e.target.value)}
                  className="w-full rounded-xl border border-red-300 bg-white px-3 py-3 text-base font-semibold"
                >
                  <option value="">{dict.sales.chooseCustomerPrompt}</option>
                  {customers.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <button
              type="button"
              disabled={submitting}
              onClick={handleCompleteSale}
              className="w-full py-4 rounded-2xl bg-blue-900 hover:bg-blue-800 text-white font-extrabold text-base shadow-sm flex items-center justify-center gap-2 disabled:opacity-60"
            >
              <CheckCircle2 className="w-5 h-5" />
              <span>
                {dict.sales.completeSaleBtn} • {formatPkr(finalTotalPaisa)}
              </span>
            </button>
          </div>
        )}
      </section>

      {/* Search + Scan Items */}
      <div className="flex gap-2">
        <div className="relative flex-1">
          <Search className="w-5 h-5 text-gray-400 absolute left-3.5 top-3.5" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={dict.sales.searchOrScan}
            className="w-full rounded-2xl border border-gray-300 bg-white pl-11 pr-4 py-3 text-base shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-900"
          />
        </div>
        <button
          type="button"
          onClick={() => setScannerOpen(true)}
          className="px-4 py-3 rounded-2xl bg-gray-900 text-white font-bold text-sm flex items-center gap-1.5 shrink-0"
        >
          <QrCode className="w-5 h-5" />
          <span>{dict.barcode.scanBtn}</span>
        </button>
      </div>

      {/* Tap-to-Add Items Grid */}
      <section className="grid grid-cols-2 gap-2.5">
        {filteredItems.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => addItemToCart(item)}
            className="text-start bg-white rounded-2xl border border-gray-200 p-3.5 shadow-sm hover:border-blue-900 active:scale-[0.98] transition space-y-1"
          >
            <div className="font-bold text-sm text-gray-900 truncate">
              {item.name}
            </div>
            {item.name_urdu && (
              <div className="text-xs text-gray-500 font-urdu truncate">
                {item.name_urdu}
              </div>
            )}
            <div className="flex items-center justify-between pt-1">
              <span className="font-extrabold text-sm text-blue-900">
                {formatPkr(item.sell_price_paisa)}/{item.unit}
              </span>
              <span
                className={`text-[11px] font-bold ${
                  item.stock_qty <= 0 ? "text-red-600" : "text-gray-500"
                }`}
              >
                {item.stock_qty <= 0
                  ? dict.sales.outOfStock
                  : `${dict.sales.inStock} ${item.stock_qty}`}
              </span>
            </div>
          </button>
        ))}
      </section>

      {/* Recent Sales */}
      {recentSales.length > 0 && (
        <section className="space-y-2 pt-2">
          <h2 className="text-xs font-bold uppercase tracking-wide text-gray-500 px-1">
            {dict.sales.recentSalesTitle}
          </h2>
          <div className="bg-white rounded-2xl border border-gray-200 divide-y divide-gray-100">
            {recentSales.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => void openPastReceipt(s)}
                className="w-full text-start px-4 py-3 flex items-center justify-between gap-2 hover:bg-gray-50"
              >
                <div>
                  <div className="text-sm font-bold text-gray-900">
                    {s.customer_name ?? dict.sales.cashMode}
                  </div>
                  <div className="text-xs text-gray-500">
                    {new Date(s.created_at).toLocaleString("en-PK", {
                      day: "numeric",
                      month: "short",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}{" "}
                    {s.created_by_name ? `• ${s.created_by_name}` : ""}
                  </div>
                </div>
                <div className="text-end">
                  <div className="font-extrabold text-sm text-gray-900">
                    {formatPkr(s.total_paisa)}
                  </div>
                  <div
                    className={`text-[11px] font-bold uppercase ${
                      s.payment_mode === "udhaar" ? "text-red-700" : "text-blue-900"
                    }`}
                  >
                    {s.payment_mode}
                  </div>
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      <BarcodeScannerModal
        open={scannerOpen}
        onClose={() => setScannerOpen(false)}
        onDetected={(code) => {
          const matched = items.find((i) => i.barcode === code);
          if (matched) {
            addItemToCart(matched);
          } else {
            setSearch(code);
          }
        }}
      />
    </div>
  );
}
