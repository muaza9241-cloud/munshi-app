"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowDownUp,
  Edit3,
  Package,
  Plus,
  QrCode,
  Search,
  X,
} from "lucide-react";
import { useMunshi } from "@/components/MunshiProvider";
import { BarcodeScannerModal } from "@/components/BarcodeScannerModal";
import { formatPkr, parsePkrToPaisa } from "@/lib/money";
import {
  getOfflineDb,
  queueItemUpsert,
  queueStockAdjustment,
} from "@/lib/offline";
import { canViewBuyPrices } from "@/lib/permissions";
import type { Item, ItemUnit, StockMovement } from "@/types/munshi";

const UNITS: ItemUnit[] = ["piece", "kg", "litre", "dozen"];

export default function StockPage() {
  const router = useRouter();
  const { dict, shop, userId, actorName, activeRole, loading, triggerSync } =
    useMunshi();

  const [items, setItems] = useState<Item[]>([]);
  const [movements, setMovements] = useState<StockMovement[]>([]);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<string>("__all__");
  const [scannerOpen, setScannerOpen] = useState(false);
  const [scannerTarget, setScannerTarget] = useState<"search" | "form">("search");

  // Add/Edit item modal
  const [itemModalOpen, setItemModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<Item | null>(null);
  const [formName, setFormName] = useState("");
  const [formNameUrdu, setFormNameUrdu] = useState("");
  const [formCategory, setFormCategory] = useState("Rashan");
  const [formBarcode, setFormBarcode] = useState("");
  const [formUnit, setFormUnit] = useState<ItemUnit>("piece");
  const [formBuyRs, setFormBuyRs] = useState("");
  const [formSellRs, setFormSellRs] = useState("");
  const [formQty, setFormQty] = useState("0");
  const [formReorder, setFormReorder] = useState("5");
  const [savingItem, setSavingItem] = useState(false);

  // Stock add/adjust modal
  const [adjustTarget, setAdjustTarget] = useState<Item | null>(null);
  const [adjustMode, setAdjustMode] = useState<"add" | "set">("add");
  const [adjustQty, setAdjustQty] = useState("");
  const [adjustNote, setAdjustNote] = useState("");
  const [savingAdjust, setSavingAdjust] = useState(false);

  const showBuyPrices = canViewBuyPrices(activeRole);

  const loadData = useCallback(async () => {
    if (!shop || typeof window === "undefined") return;
    const db = getOfflineDb();
    const [itemList, moveList] = await Promise.all([
      db.items.where("shop_id").equals(shop.id).filter((i) => i.is_active).toArray(),
      db.stockMovements.where("shop_id").equals(shop.id).toArray(),
    ]);
    itemList.sort((a, b) => a.name.localeCompare(b.name));
    moveList.sort((a, b) => b.created_at.localeCompare(a.created_at));
    setItems(itemList);
    setMovements(moveList.slice(0, 15));
  }, [shop]);

  useEffect(() => {
    if (loading) return;
    if (!shop) {
      router.replace(userId ? "/onboarding" : "/login");
      return;
    }
    void loadData();
  }, [loading, shop, userId, router, loadData]);

  const categories = useMemo(() => {
    const set = new Set<string>();
    for (const item of items) {
      if (item.category) set.add(item.category);
    }
    return Array.from(set).sort();
  }, [items]);

  const lowStockItems = useMemo(
    () => items.filter((i) => i.stock_qty <= i.reorder_level),
    [items]
  );

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((i) => {
      if (categoryFilter !== "__all__" && i.category !== categoryFilter) {
        return false;
      }
      if (!q) return true;
      return (
        i.name.toLowerCase().includes(q) ||
        (i.name_urdu ?? "").toLowerCase().includes(q) ||
        (i.barcode ?? "").toLowerCase().includes(q)
      );
    });
  }, [items, categoryFilter, search]);

  const itemNameMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const i of items) map.set(i.id, i.name);
    return map;
  }, [items]);

  const openNewItemModal = () => {
    setEditingItem(null);
    setFormName("");
    setFormNameUrdu("");
    setFormCategory("Rashan");
    setFormBarcode("");
    setFormUnit("piece");
    setFormBuyRs("");
    setFormSellRs("");
    setFormQty("0");
    setFormReorder("5");
    setItemModalOpen(true);
  };

  const openEditItemModal = (item: Item) => {
    setEditingItem(item);
    setFormName(item.name);
    setFormNameUrdu(item.name_urdu ?? "");
    setFormCategory(item.category || "General");
    setFormBarcode(item.barcode ?? "");
    setFormUnit(item.unit);
    setFormBuyRs(String(item.buy_price_paisa / 100));
    setFormSellRs(String(item.sell_price_paisa / 100));
    setFormQty(String(item.stock_qty));
    setFormReorder(String(item.reorder_level));
    setItemModalOpen(true);
  };

  const handleSaveItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!shop || !formName.trim()) return;

    const buyPaisa = showBuyPrices
      ? parsePkrToPaisa(formBuyRs || "0", { allowZero: true }) ?? 0
      : editingItem?.buy_price_paisa ?? 0;
    const sellPaisa = parsePkrToPaisa(formSellRs || "0", { allowZero: true }) ?? 0;

    setSavingItem(true);
    try {
      await queueItemUpsert({
        shopId: shop.id,
        userId,
        actorName,
        existingId: editingItem?.id,
        name: formName,
        nameUrdu: formNameUrdu,
        barcode: formBarcode,
        unit: formUnit,
        buyPricePaisa: buyPaisa,
        sellPricePaisa: sellPaisa,
        stockQty: Number(formQty) || 0,
        reorderLevel: Number(formReorder) || 0,
        category: formCategory || "General",
      });
      setItemModalOpen(false);
      await loadData();
      void triggerSync();
    } finally {
      setSavingItem(false);
    }
  };

  const handleSaveAdjust = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!shop || !adjustTarget) return;
    const val = Number(adjustQty);
    if (!Number.isFinite(val) || val < 0) return;

    setSavingAdjust(true);
    try {
      await queueStockAdjustment({
        shopId: shop.id,
        itemId: adjustTarget.id,
        userId,
        actorName,
        mode: adjustMode,
        qtyValue: val,
        note: adjustNote,
      });
      setAdjustTarget(null);
      setAdjustQty("");
      setAdjustNote("");
      await loadData();
      void triggerSync();
    } finally {
      setSavingAdjust(false);
    }
  };

  if (loading || !shop) return null;

  return (
    <div className="space-y-4">
      {/* Header + Add Item */}
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-xl font-extrabold text-gray-900 flex items-center gap-2">
          <Package className="w-6 h-6 text-blue-900" />
          <span>{dict.stock.title}</span>
        </h1>
        <button
          type="button"
          onClick={openNewItemModal}
          className="px-4 py-3 rounded-2xl bg-blue-900 hover:bg-blue-800 text-white font-bold text-sm flex items-center gap-1.5 shadow-sm"
        >
          <Plus className="w-4 h-4" />
          <span>{dict.stock.addItemBtn}</span>
        </button>
      </div>

      {!showBuyPrices && (
        <div className="p-3 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-semibold">
          {dict.roles.helperRestricted}
        </div>
      )}

      {/* Low Stock Alert Strip */}
      {lowStockItems.length > 0 && (
        <section className="bg-amber-50 border border-amber-200 rounded-2xl p-4 space-y-2">
          <div className="flex items-center gap-2 text-amber-900 font-extrabold text-sm">
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
            <span>
              {dict.stock.lowStockTitle} ({lowStockItems.length} {dict.stock.lowStockCount})
            </span>
          </div>
          <div className="flex gap-2 overflow-x-auto pb-1">
            {lowStockItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setAdjustTarget(item);
                  setAdjustMode("add");
                  setAdjustQty("10");
                  setAdjustNote("");
                }}
                className="shrink-0 text-start bg-white border border-amber-200 rounded-xl px-3 py-2 shadow-sm"
              >
                <div className="text-xs font-bold text-gray-900">{item.name}</div>
                <div className="text-xs font-extrabold text-red-700">
                  {item.stock_qty} {item.unit}
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Search + Scan + Category Chips */}
      <section className="space-y-2.5">
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Search className="w-5 h-5 text-gray-400 absolute left-3.5 top-3.5" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={dict.stock.searchPlaceholder}
              className="w-full rounded-2xl border border-gray-300 bg-white pl-11 pr-4 py-3 text-base shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-900"
            />
          </div>
          <button
            type="button"
            onClick={() => {
              setScannerTarget("search");
              setScannerOpen(true);
            }}
            className="px-4 py-3 rounded-2xl bg-gray-900 text-white font-bold text-sm flex items-center gap-1.5 shrink-0"
          >
            <QrCode className="w-5 h-5" />
            <span className="hidden sm:inline">{dict.barcode.scanBtn}</span>
          </button>
        </div>

        <div className="flex gap-2 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setCategoryFilter("__all__")}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap border ${
              categoryFilter === "__all__"
                ? "bg-blue-900 text-white border-blue-900"
                : "bg-white text-gray-700 border-gray-200"
            }`}
          >
            {dict.stock.allCategories}
          </button>
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap border ${
                categoryFilter === cat
                  ? "bg-blue-900 text-white border-blue-900"
                  : "bg-white text-gray-700 border-gray-200"
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </section>

      {/* Items List */}
      <section className="space-y-2.5">
        {filteredItems.length === 0 ? (
          <div className="bg-white rounded-2xl border border-dashed border-gray-300 p-8 text-center text-gray-500">
            {dict.stock.noItems}
          </div>
        ) : (
          filteredItems.map((item) => {
            const isLow = item.stock_qty <= item.reorder_level;
            return (
              <div
                key={item.id}
                className="bg-white rounded-2xl border border-gray-200 p-4 shadow-sm space-y-2.5"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <h2 className="font-bold text-base text-gray-900">{item.name}</h2>
                      {item.name_urdu && (
                        <span className="text-sm text-gray-600 font-urdu">
                          ({item.name_urdu})
                        </span>
                      )}
                      {isLow && (
                        <span className="px-2 py-0.5 rounded-full bg-red-100 text-red-800 text-[11px] font-bold">
                          {dict.stock.lowBadge}
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-gray-500 mt-0.5 flex flex-wrap gap-2">
                      <span>{item.category}</span>
                      {item.barcode && <span dir="ltr">• #{item.barcode}</span>}
                    </div>
                  </div>

                  <div className="text-end shrink-0">
                    <div className="text-lg font-extrabold text-blue-900">
                      {formatPkr(item.sell_price_paisa)}
                      <span className="text-xs text-gray-500 font-normal">
                        /{item.unit}
                      </span>
                    </div>
                    <div className="text-xs text-gray-500">
                      {showBuyPrices
                        ? `${dict.stock.buyPriceLabel}: ${formatPkr(item.buy_price_paisa)}`
                        : dict.stock.buyPriceHidden}
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-gray-100">
                  <div
                    className={`text-sm font-extrabold ${
                      isLow ? "text-red-700" : "text-gray-800"
                    }`}
                  >
                    {dict.stock.stockQtyLabel}: {item.stock_qty} {item.unit}
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setAdjustTarget(item);
                        setAdjustMode("add");
                        setAdjustQty("");
                        setAdjustNote("");
                      }}
                      className="px-3 py-2 rounded-xl bg-blue-50 text-blue-900 font-bold text-xs flex items-center gap-1 border border-blue-200"
                    >
                      <ArrowDownUp className="w-3.5 h-3.5" />
                      <span>{dict.stock.adjustBtn}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => openEditItemModal(item)}
                      className="px-3 py-2 rounded-xl bg-gray-100 text-gray-800 font-bold text-xs flex items-center gap-1"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>Edit</span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </section>

      {/* Recent Stock Movements */}
      {movements.length > 0 && (
        <section className="space-y-2 pt-2">
          <h2 className="text-xs font-bold uppercase tracking-wide text-gray-500 px-1">
            {dict.stock.recentMovements}
          </h2>
          <div className="bg-white rounded-2xl border border-gray-200 divide-y divide-gray-100">
            {movements.map((mv) => (
              <div key={mv.id} className="px-4 py-3 flex items-center justify-between gap-2 text-xs">
                <div>
                  <div className="font-bold text-gray-900">
                    {itemNameMap.get(mv.item_id) ?? "Item"}
                  </div>
                  <div className="text-gray-500">
                    {mv.note} {mv.created_by_name ? `• ${mv.created_by_name}` : ""}
                  </div>
                </div>
                <div
                  className={`font-extrabold text-sm ${
                    mv.qty_delta >= 0 ? "text-blue-900" : "text-red-700"
                  }`}
                >
                  {mv.qty_delta >= 0 ? `+${mv.qty_delta}` : mv.qty_delta}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Add/Edit Item Modal */}
      {itemModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-white w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl shadow-2xl max-h-[92vh] overflow-y-auto">
            <div className="sticky top-0 bg-white border-b border-gray-100 px-5 py-4 flex items-center justify-between">
              <h2 className="text-lg font-extrabold text-gray-900">
                {editingItem ? dict.stock.editItemTitle : dict.stock.addItemBtn}
              </h2>
              <button
                type="button"
                onClick={() => setItemModalOpen(false)}
                className="p-2 rounded-xl bg-gray-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveItem} className="p-5 space-y-3.5">
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-1">
                  {dict.stock.nameLabel}
                </label>
                <input
                  type="text"
                  required
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  className="w-full rounded-xl border border-gray-300 px-4 py-3 text-base"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-1">
                    {dict.stock.nameUrduLabel}
                  </label>
                  <input
                    type="text"
                    value={formNameUrdu}
                    onChange={(e) => setFormNameUrdu(e.target.value)}
                    dir="rtl"
                    className="w-full rounded-xl border border-gray-300 px-3 py-3 text-base"
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-1">
                    {dict.stock.categoryLabel}
                  </label>
                  <input
                    type="text"
                    value={formCategory}
                    onChange={(e) => setFormCategory(e.target.value)}
                    className="w-full rounded-xl border border-gray-300 px-3 py-3 text-base"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 items-end">
                <div className="col-span-2">
                  <label className="block text-sm font-semibold text-gray-700 mb-1">
                    {dict.stock.barcodeLabel}
                  </label>
                  <input
                    type="text"
                    value={formBarcode}
                    onChange={(e) => setFormBarcode(e.target.value)}
                    className="w-full rounded-xl border border-gray-300 px-3 py-3 text-base"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setScannerTarget("form");
                    setScannerOpen(true);
                  }}
                  className="py-3 px-3 rounded-xl bg-gray-900 text-white text-xs font-bold flex items-center justify-center gap-1"
                >
                  <QrCode className="w-4 h-4" />
                  <span>Scan</span>
                </button>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-1">
                    {dict.stock.unitLabel}
                  </label>
                  <select
                    value={formUnit}
                    onChange={(e) => setFormUnit(e.target.value as ItemUnit)}
                    className="w-full rounded-xl border border-gray-300 px-3 py-3 text-base bg-white"
                  >
                    {UNITS.map((u) => (
                      <option key={u} value={u}>
                        {u}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-1">
                    {dict.stock.sellPriceLabel}
                  </label>
                  <input
                    type="number"
                    inputMode="decimal"
                    step="0.01"
                    min="0"
                    required
                    value={formSellRs}
                    onChange={(e) => setFormSellRs(e.target.value)}
                    className="w-full rounded-xl border border-gray-300 px-3 py-3 text-base"
                  />
                </div>
              </div>

              {showBuyPrices && (
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-1">
                    {dict.stock.buyPriceLabel}
                  </label>
                  <input
                    type="number"
                    inputMode="decimal"
                    step="0.01"
                    min="0"
                    value={formBuyRs}
                    onChange={(e) => setFormBuyRs(e.target.value)}
                    className="w-full rounded-xl border border-gray-300 px-3 py-3 text-base"
                  />
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-1">
                    {dict.stock.stockQtyLabel}
                  </label>
                  <input
                    type="number"
                    inputMode="decimal"
                    step="0.01"
                    min="0"
                    value={formQty}
                    onChange={(e) => setFormQty(e.target.value)}
                    className="w-full rounded-xl border border-gray-300 px-3 py-3 text-base"
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-1">
                    {dict.stock.reorderLabel}
                  </label>
                  <input
                    type="number"
                    inputMode="decimal"
                    step="0.01"
                    min="0"
                    value={formReorder}
                    onChange={(e) => setFormReorder(e.target.value)}
                    className="w-full rounded-xl border border-gray-300 px-3 py-3 text-base"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={savingItem}
                className="w-full py-4 rounded-2xl bg-blue-900 text-white font-extrabold text-base"
              >
                {dict.stock.saveItemBtn}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Stock Add / Adjust Modal */}
      {adjustTarget && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-white w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl shadow-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-extrabold text-gray-900">
                {dict.stock.adjustTitle}: {adjustTarget.name}
              </h3>
              <button
                type="button"
                onClick={() => setAdjustTarget(null)}
                className="p-2 rounded-xl bg-gray-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setAdjustMode("add")}
                className={`py-2.5 rounded-xl font-bold text-xs border ${
                  adjustMode === "add"
                    ? "bg-blue-900 text-white border-blue-900"
                    : "bg-gray-50 text-gray-700 border-gray-200"
                }`}
              >
                {dict.stock.addStockOption}
              </button>
              <button
                type="button"
                onClick={() => {
                  setAdjustMode("set");
                  setAdjustQty(String(adjustTarget.stock_qty));
                }}
                className={`py-2.5 rounded-xl font-bold text-xs border ${
                  adjustMode === "set"
                    ? "bg-blue-900 text-white border-blue-900"
                    : "bg-gray-50 text-gray-700 border-gray-200"
                }`}
              >
                {dict.stock.adjustStockOption}
              </button>
            </div>

            <form onSubmit={handleSaveAdjust} className="space-y-3">
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-1">
                  {dict.stock.qtyLabel} ({adjustTarget.unit})
                </label>
                <input
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  min="0"
                  required
                  autoFocus
                  value={adjustQty}
                  onChange={(e) => setAdjustQty(e.target.value)}
                  className="w-full rounded-xl border border-gray-300 px-4 py-3 text-xl font-extrabold"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-1">
                  {dict.stock.reasonLabel}
                </label>
                <input
                  type="text"
                  value={adjustNote}
                  onChange={(e) => setAdjustNote(e.target.value)}
                  className="w-full rounded-xl border border-gray-300 px-4 py-3 text-base"
                />
              </div>

              <button
                type="submit"
                disabled={savingAdjust}
                className="w-full py-4 rounded-2xl bg-blue-900 text-white font-extrabold text-base"
              >
                {dict.stock.saveAdjustBtn}
              </button>
            </form>
          </div>
        </div>
      )}

      <BarcodeScannerModal
        open={scannerOpen}
        onClose={() => setScannerOpen(false)}
        onDetected={(code) => {
          if (scannerTarget === "form") {
            setFormBarcode(code);
          } else {
            setSearch(code);
          }
        }}
      />
    </div>
  );
}
