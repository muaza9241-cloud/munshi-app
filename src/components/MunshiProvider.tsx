"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import type { Language, Shop, ShopMember, ShopRole } from "@/types/munshi";
import { getDictionary, LANGUAGE_LABELS, type Dictionary } from "@/lib/i18n";
import { getSupabaseBrowserClient, isSupabaseConfigured } from "@/lib/supabase/client";
import {
  DEMO_SHOP_ID,
  getOfflineDb,
  seedLocalDemoData,
  syncWithSupabase,
} from "@/lib/offline";

const LANG_STORAGE_KEY = "munshi_language";
const MODE_STORAGE_KEY = "munshi_mode";
const SHOP_STORAGE_KEY = "munshi_active_shop_id";
const DEMO_ROLE_KEY = "munshi_demo_role";

interface MunshiContextValue {
  language: Language;
  setLanguage: (lang: Language) => void;
  dict: Dictionary;
  dir: "ltr" | "rtl";
  shop: Shop | null;
  userId: string | null;
  activeRole: ShopRole;
  actorName: string;
  setDemoRole: (role: ShopRole) => Promise<void>;
  isDemoMode: boolean;
  isOnline: boolean;
  isSyncing: boolean;
  pendingCount: number;
  loading: boolean;
  supabaseAvailable: boolean;
  refreshState: () => Promise<void>;
  triggerSync: () => Promise<void>;
  enterDemoMode: () => Promise<void>;
  setActiveShop: (shop: Shop, mode: "demo" | "supabase", userId: string | null) => Promise<void>;
  signOut: () => Promise<void>;
}

const MunshiContext = createContext<MunshiContextValue | null>(null);

const DEMO_ACTOR_NAMES: Record<ShopRole, string> = {
  owner: "Ustad Rashid (Owner)",
  manager: "Salman (Manager)",
  helper: "Usman (Helper)",
};

export function MunshiProvider({ children }: { children: React.ReactNode }) {
  const [language, setLanguageState] = useState<Language>("roman_ur");
  const [shop, setShop] = useState<Shop | null>(null);
  const [userId, setUserId] = useState<string | null>(null);
  const [activeRole, setActiveRole] = useState<ShopRole>("owner");
  const [actorName, setActorName] = useState<string>(DEMO_ACTOR_NAMES.owner);
  const [isDemoMode, setIsDemoMode] = useState(false);
  const [isOnline, setIsOnline] = useState(true);
  const [isSyncing, setIsSyncing] = useState(false);
  const [pendingCount, setPendingCount] = useState(0);
  const [loading, setLoading] = useState(true);

  const supabaseAvailable = isSupabaseConfigured();

  const setLanguage = useCallback((lang: Language) => {
    setLanguageState(lang);
    if (typeof window !== "undefined") {
      window.localStorage.setItem(LANG_STORAGE_KEY, lang);
    }
  }, []);

  useEffect(() => {
    if (typeof document === "undefined") return;
    const meta = LANGUAGE_LABELS[language];
    document.documentElement.dir = meta.dir;
    document.documentElement.lang =
      language === "ur" ? "ur" : language === "en" ? "en" : "ur-Latn";
  }, [language]);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const savedLang = window.localStorage.getItem(LANG_STORAGE_KEY) as Language | null;
    if (savedLang && LANGUAGE_LABELS[savedLang]) {
      setLanguageState(savedLang);
    }

    setIsOnline(navigator.onLine);
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => undefined);
    }

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  const refreshPendingCount = useCallback(async (shopId: string | null) => {
    if (!shopId || typeof window === "undefined") {
      setPendingCount(0);
      return;
    }
    const db = getOfflineDb();
    const count = await db.pendingActions
      .where("shop_id")
      .equals(shopId)
      .filter((a) => a.status === "pending" || a.status === "failed")
      .count();
    setPendingCount(count);
  }, []);

  const resolveRoleFromLocalMembers = useCallback(
    async (targetShopId: string, preferredRole?: ShopRole) => {
      const db = getOfflineDb();
      const members = await db.shopMembers
        .where("shop_id")
        .equals(targetShopId)
        .filter((m) => m.is_active)
        .toArray();

      if (preferredRole) {
        const match = members.find((m) => m.role === preferredRole);
        setActiveRole(preferredRole);
        setActorName(match?.display_name ?? DEMO_ACTOR_NAMES[preferredRole]);
        return;
      }

      const owner = members.find((m) => m.role === "owner");
      if (owner) {
        setActiveRole("owner");
        setActorName(owner.display_name);
      }
    },
    []
  );

  const triggerSyncForShop = useCallback(
    async (targetShopId: string, demo: boolean) => {
      if (demo) {
        await refreshPendingCount(targetShopId);
        return;
      }
      const supabase = getSupabaseBrowserClient();
      if (!supabase || (typeof navigator !== "undefined" && !navigator.onLine)) {
        await refreshPendingCount(targetShopId);
        return;
      }
      setIsSyncing(true);
      try {
        await syncWithSupabase({ supabase, shopId: targetShopId });
      } finally {
        setIsSyncing(false);
        await refreshPendingCount(targetShopId);
      }
    },
    [refreshPendingCount]
  );

  const refreshState = useCallback(async () => {
    if (typeof window === "undefined") return;
    setLoading(true);
    try {
      const db = getOfflineDb();
      const savedMode = window.localStorage.getItem(MODE_STORAGE_KEY);
      const savedShopId = window.localStorage.getItem(SHOP_STORAGE_KEY);
      const savedDemoRole = (window.localStorage.getItem(DEMO_ROLE_KEY) as ShopRole | null) ?? "owner";

      if (savedMode === "demo") {
        const demoShop =
          (await db.shops.get(DEMO_SHOP_ID)) ?? (await seedLocalDemoData(language));
        setShop(demoShop);
        setUserId(demoShop.owner_user_id);
        setIsDemoMode(true);
        await resolveRoleFromLocalMembers(demoShop.id, savedDemoRole);
        await refreshPendingCount(demoShop.id);
        return;
      }

      const supabase = getSupabaseBrowserClient();
      if (supabase) {
        const {
          data: { session },
        } = await supabase.auth.getSession();

        if (session?.user) {
          setUserId(session.user.id);
          setIsDemoMode(false);

          let activeShop: Shop | null = null;
          if (navigator.onLine) {
            const { data: shopsData } = await supabase
              .from("shops")
              .select("*")
              .order("created_at", { ascending: true })
              .limit(1);

            if (shopsData && shopsData.length > 0) {
              activeShop = shopsData[0] as Shop;
              await db.shops.put(activeShop);
              window.localStorage.setItem(SHOP_STORAGE_KEY, activeShop.id);
              window.localStorage.setItem(MODE_STORAGE_KEY, "supabase");

              const { data: memberData } = await supabase
                .from("shop_members")
                .select("*")
                .eq("shop_id", activeShop.id)
                .eq("user_id", session.user.id)
                .maybeSingle();

              if (memberData) {
                const m = memberData as ShopMember;
                await db.shopMembers.put(m);
                setActiveRole(m.role);
                setActorName(m.display_name || session.user.email || activeShop.name);
              } else {
                setActiveRole("owner");
                setActorName(session.user.email || activeShop.name);
              }
            }
          }

          if (!activeShop && savedShopId) {
            activeShop = (await db.shops.get(savedShopId)) ?? null;
          }

          setShop(activeShop);
          if (activeShop) {
            await triggerSyncForShop(activeShop.id, false);
          } else {
            setPendingCount(0);
          }
          return;
        }
      }

      if (!navigator.onLine && savedShopId && savedMode === "supabase") {
        const cachedShop = await db.shops.get(savedShopId);
        if (cachedShop) {
          setShop(cachedShop);
          setUserId(cachedShop.owner_user_id);
          setIsDemoMode(false);
          await refreshPendingCount(cachedShop.id);
          return;
        }
      }

      setShop(null);
      setUserId(null);
      setIsDemoMode(false);
      setPendingCount(0);
    } finally {
      setLoading(false);
    }
  }, [language, refreshPendingCount, resolveRoleFromLocalMembers, triggerSyncForShop]);

  useEffect(() => {
    refreshState();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (isOnline && shop && !isDemoMode) {
      triggerSyncForShop(shop.id, false);
    }
  }, [isOnline, shop, isDemoMode, triggerSyncForShop]);

  const setDemoRole = useCallback(
    async (role: ShopRole) => {
      if (typeof window !== "undefined") {
        window.localStorage.setItem(DEMO_ROLE_KEY, role);
      }
      if (shop) {
        await resolveRoleFromLocalMembers(shop.id, role);
      } else {
        setActiveRole(role);
        setActorName(DEMO_ACTOR_NAMES[role]);
      }
    },
    [shop, resolveRoleFromLocalMembers]
  );

  const enterDemoMode = useCallback(async () => {
    const demoShop = await seedLocalDemoData(language);
    if (typeof window !== "undefined") {
      window.localStorage.setItem(MODE_STORAGE_KEY, "demo");
      window.localStorage.setItem(SHOP_STORAGE_KEY, demoShop.id);
      if (!window.localStorage.getItem(DEMO_ROLE_KEY)) {
        window.localStorage.setItem(DEMO_ROLE_KEY, "owner");
      }
    }
    const savedRole =
      (typeof window !== "undefined"
        ? (window.localStorage.getItem(DEMO_ROLE_KEY) as ShopRole | null)
        : null) ?? "owner";
    setShop(demoShop);
    setUserId(demoShop.owner_user_id);
    setIsDemoMode(true);
    await resolveRoleFromLocalMembers(demoShop.id, savedRole);
    await refreshPendingCount(demoShop.id);
  }, [language, refreshPendingCount, resolveRoleFromLocalMembers]);

  const setActiveShop = useCallback(
    async (nextShop: Shop, mode: "demo" | "supabase", nextUserId: string | null) => {
      const db = getOfflineDb();
      await db.shops.put(nextShop);
      if (typeof window !== "undefined") {
        window.localStorage.setItem(MODE_STORAGE_KEY, mode);
        window.localStorage.setItem(SHOP_STORAGE_KEY, nextShop.id);
      }
      setShop(nextShop);
      setUserId(nextUserId);
      setIsDemoMode(mode === "demo");
      setActiveRole("owner");
      setActorName(nextShop.name);
      await refreshPendingCount(nextShop.id);
    },
    [refreshPendingCount]
  );

  const signOut = useCallback(async () => {
    const supabase = getSupabaseBrowserClient();
    if (supabase && !isDemoMode) {
      await supabase.auth.signOut().catch(() => undefined);
    }
    if (typeof window !== "undefined") {
      window.localStorage.removeItem(MODE_STORAGE_KEY);
      window.localStorage.removeItem(SHOP_STORAGE_KEY);
    }
    setShop(null);
    setUserId(null);
    setIsDemoMode(false);
    setPendingCount(0);
  }, [isDemoMode]);

  const triggerSync = useCallback(async () => {
    if (!shop) return;
    await triggerSyncForShop(shop.id, isDemoMode);
  }, [shop, isDemoMode, triggerSyncForShop]);

  const value = useMemo<MunshiContextValue>(() => {
    const dict = getDictionary(language);
    const dir = LANGUAGE_LABELS[language].dir;
    return {
      language,
      setLanguage,
      dict,
      dir,
      shop,
      userId,
      activeRole,
      actorName,
      setDemoRole,
      isDemoMode,
      isOnline,
      isSyncing,
      pendingCount,
      loading,
      supabaseAvailable,
      refreshState,
      triggerSync,
      enterDemoMode,
      setActiveShop,
      signOut,
    };
  }, [
    language,
    setLanguage,
    shop,
    userId,
    activeRole,
    actorName,
    setDemoRole,
    isDemoMode,
    isOnline,
    isSyncing,
    pendingCount,
    loading,
    supabaseAvailable,
    refreshState,
    triggerSync,
    enterDemoMode,
    setActiveShop,
    signOut,
  ]);

  return <MunshiContext.Provider value={value}>{children}</MunshiContext.Provider>;
}

export function useMunshi(): MunshiContextValue {
  const ctx = useContext(MunshiContext);
  if (!ctx) {
    throw new Error("useMunshi must be used within a MunshiProvider");
  }
  return ctx;
}
