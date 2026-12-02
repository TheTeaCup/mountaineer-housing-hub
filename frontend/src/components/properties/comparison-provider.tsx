import {
  createContext,
  useContext,
  useSyncExternalStore,
  type ReactNode,
} from "react";

const STORAGE_KEY = "housing-comparison";
export const EMPTY_COMPARISON = ["", "", ""];

function normalizeSelection(value: unknown): string[] {
  if (!Array.isArray(value)) return [...EMPTY_COMPARISON];
  const seen = new Set<string>();
  return [...value, ...EMPTY_COMPARISON].slice(0, 3).map((slug) => {
    if (typeof slug !== "string" || !slug || seen.has(slug)) return "";
    seen.add(slug);
    return slug;
  });
}

const ComparisonContext = createContext<{
  slugs: string[];
  ready: boolean;
  setSlugs: (slugs: string[]) => void;
}>({ slugs: EMPTY_COMPARISON, ready: false, setSlugs: () => {} });

let snapshot: string[] | undefined;
const listeners = new Set<() => void>();

function getSnapshot() {
  if (!snapshot) {
    try {
      snapshot = normalizeSelection(
        JSON.parse(localStorage.getItem(STORAGE_KEY) || "null"),
      );
    } catch {
      snapshot = [...EMPTY_COMPARISON];
    }
  }
  return snapshot;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  function onStorage(event: StorageEvent) {
    if (event.key !== STORAGE_KEY && event.key !== null) return;
    snapshot = undefined;
    listener();
  }
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

function setSlugs(value: string[]) {
  snapshot = normalizeSelection(value);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot));
  } catch {
    // Keep the selection in memory if storage is unavailable.
  }
  listeners.forEach((listener) => listener());
}

export function ComparisonProvider({ children }: { children: ReactNode }) {
  const slugs = useSyncExternalStore(
    subscribe,
    getSnapshot,
    () => EMPTY_COMPARISON,
  );
  return (
    <ComparisonContext.Provider
      value={{ slugs, ready: slugs !== EMPTY_COMPARISON, setSlugs }}
    >
      {children}
    </ComparisonContext.Provider>
  );
}

export function useComparison() {
  return useContext(ComparisonContext);
}
