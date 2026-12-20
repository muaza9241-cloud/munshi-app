"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Store } from "lucide-react";
import { useMunshi } from "@/components/MunshiProvider";
import { LANGUAGE_LABELS } from "@/lib/i18n";
import { parsePkrToPaisa } from "@/lib/money";
import { generateId } from "@/lib/offline";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import type { Language, Shop } from "@/types/munshi";

export default function OnboardingPage() {
  const router = useRouter();
  const {
    dict,
    language,
    setLanguage,
    shop,
    userId,
    loading,
    setActiveShop,
  } = useMunshi();

  const [shopName, setShopName] = useState("");
  const [ownerName, setOwnerName] = useState("");
  const [phone, setPhone] = useState("");
  const [city, setCity] = useState("");
  const [defaultLimitRs, setDefaultLimitRs] = useState("5000");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (loading) return;
    if (shop) {
      router.replace("/app");
    } else if (!userId) {
      router.replace("/login");
    }
  }, [loading, shop, userId, router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!shopName.trim() || !userId) return;

    const supabase = getSupabaseBrowserClient();
    const limitPaisa = parsePkrToPaisa(defaultLimitRs || "5000", { allowZero: true }) ?? 500000;
    const now = new Date().toISOString();

    const newShop: Shop = {
      id: generateId(),
      name: shopName.trim(),
      owner_user_id: userId,
      phone: phone.trim() || null,
      city: city.trim() || null,
      currency: "PKR",
      default_language: language,
      default_credit_limit_paisa: limitPaisa,
      created_at: now,
      updated_at: now,
    };

    setSaving(true);
    setError(null);
    try {
      if (supabase) {
        const { data: createdShop, error: shopError } = await supabase
          .from("shops")
          .insert({
            id: newShop.id,
            name: newShop.name,
            owner_user_id: userId,
            phone: newShop.phone,
            city: newShop.city,
            currency: "PKR",
            default_language: language,
            default_credit_limit_paisa: limitPaisa,
          })
          .select()
          .single();

        if (shopError) throw shopError;

        const { error: memberError } = await supabase.from("shop_members").insert({
          shop_id: newShop.id,
          user_id: userId,
          role: "owner",
          display_name: ownerName.trim() || newShop.name,
          phone: newShop.phone,
        });

        if (memberError) throw memberError;

        await setActiveShop(createdShop as Shop, "supabase", userId);
      } else {
        await setActiveShop(newShop, "demo", userId);
      }

      router.replace("/app");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save shop");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-md mx-auto py-4">
      <div className="bg-white rounded-3xl shadow-sm border border-gray-200 p-6 space-y-5">
        <div className="text-center space-y-2">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-blue-100 text-blue-900 flex items-center justify-center">
            <Store className="w-8 h-8" />
          </div>
          <h1 className="text-2xl font-extrabold text-gray-900">
            {dict.onboarding.title}
          </h1>
          <p className="text-sm text-gray-600">{dict.onboarding.subtitle}</p>
        </div>

        {error && (
          <div className="p-3.5 rounded-2xl bg-red-50 border border-red-200 text-red-800 text-sm font-medium">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-1">
              {dict.onboarding.shopNameLabel} *
            </label>
            <input
              type="text"
              required
              value={shopName}
              onChange={(e) => setShopName(e.target.value)}
              placeholder={dict.onboarding.shopNamePlaceholder}
              className="w-full rounded-xl border border-gray-300 px-4 py-3 text-base focus:outline-none focus:ring-2 focus:ring-blue-900"
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-1">
              {dict.onboarding.ownerNameLabel}
            </label>
            <input
              type="text"
              value={ownerName}
              onChange={(e) => setOwnerName(e.target.value)}
              placeholder={dict.onboarding.ownerNamePlaceholder}
              className="w-full rounded-xl border border-gray-300 px-4 py-3 text-base focus:outline-none focus:ring-2 focus:ring-blue-900"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-1">
                {dict.onboarding.phoneLabel}
              </label>
              <input
                type="tel"
                inputMode="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="0300-1234567"
                className="w-full rounded-xl border border-gray-300 px-4 py-3 text-base focus:outline-none focus:ring-2 focus:ring-blue-900"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-1">
                {dict.onboarding.cityLabel}
              </label>
              <input
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder={dict.onboarding.cityPlaceholder}
                className="w-full rounded-xl border border-gray-300 px-4 py-3 text-base focus:outline-none focus:ring-2 focus:ring-blue-900"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-1">
              {dict.onboarding.defaultLimitLabel}
            </label>
            <input
              type="number"
              inputMode="numeric"
              min={0}
              value={defaultLimitRs}
              onChange={(e) => setDefaultLimitRs(e.target.value)}
              className="w-full rounded-xl border border-gray-300 px-4 py-3 text-base focus:outline-none focus:ring-2 focus:ring-blue-900"
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-1.5">
              {dict.onboarding.languageLabel}
            </label>
            <div className="grid grid-cols-3 gap-2">
              {(["roman_ur", "ur", "en"] as Language[]).map((lang) => (
                <button
                  key={lang}
                  type="button"
                  onClick={() => setLanguage(lang)}
                  className={`py-3 rounded-xl border text-sm font-bold transition ${
                    language === lang
                      ? "bg-blue-900 text-white border-blue-900"
                      : "bg-gray-50 text-gray-700 border-gray-200"
                  }`}
                >
                  {LANGUAGE_LABELS[lang].name}
                </button>
              ))}
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full py-4 rounded-2xl bg-blue-900 hover:bg-blue-800 text-white font-bold text-base shadow-sm disabled:opacity-60"
          >
            {saving ? dict.onboarding.saving : dict.onboarding.submitBtn}
          </button>
        </form>
      </div>
    </div>
  );
}
