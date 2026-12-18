import { useMemo, useState } from "react";
import { Plus, Search, ShieldCheck, X } from "lucide-react";
import OtpItem from "../components/otpItem";
import type { OtpSettings, OtpViewItem, ScreenRoute } from "../services/otpBridge";

interface CodesScreenProps {
  items: OtpViewItem[];
  settings: OtpSettings;
  loading: boolean;
  onNavigate: (screen: ScreenRoute) => void;
  onDelete: (id: string) => void;
}

const CodesScreen = ({
  items,
  settings,
  loading,
  onNavigate,
  onDelete,
}: CodesScreenProps) => {
  const [query, setQuery] = useState("");

  const filteredItems = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    if (!normalized) {
      return items;
    }
    return items.filter(
      (item) =>
        item.issuer.toLowerCase().includes(normalized) ||
        item.name.toLowerCase().includes(normalized),
    );
  }, [items, query]);

  if (loading) {
    return (
      <div className="flex flex-1 items-center justify-center p-6">
        <div className="flex flex-col items-center gap-3 text-stone-400">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-stone-700 border-t-amber-500" />
          <span className="text-xs font-medium tracking-wide">
            Sincronizando con Rust...
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-1 flex-col gap-3 p-4">
      {items.length > 0 && (
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-stone-500" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar servicio o cuenta..."
            className="w-full rounded-xl border border-stone-800 bg-stone-900/80 py-2.5 pr-9 pl-10 text-sm text-stone-100 placeholder:text-stone-500 focus:border-amber-500/60 focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-md p-1 text-stone-500 hover:text-stone-200"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      )}

      {items.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center rounded-3xl border border-dashed border-stone-800 bg-stone-900/40 p-6 text-center">
          <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-500/15 text-amber-400">
            <ShieldCheck className="h-7 w-7" />
          </div>
          <h2 className="text-base font-semibold text-stone-100">
            Tu bóveda OTP está vacía
          </h2>
          <p className="mt-1 max-w-xs text-xs leading-relaxed text-stone-400">
            Agrega tu primera cuenta con una clave secreta para generar tus
            códigos de verificación.
          </p>

          <button
            type="button"
            onClick={() => onNavigate("add")}
            className="mt-5 flex w-full max-w-xs items-center justify-center gap-2 rounded-xl bg-amber-500 px-4 py-2.5 text-sm font-semibold text-stone-950 transition hover:bg-amber-400"
          >
            <Plus className="h-4 w-4" />
            Agregar cuenta
          </button>
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center rounded-2xl border border-stone-800/80 bg-stone-900/40 p-6 text-center">
          <p className="text-sm font-medium text-stone-300">
            Sin resultados para "{query}"
          </p>
          <button
            type="button"
            onClick={() => setQuery("")}
            className="mt-2 text-xs font-medium text-amber-400 hover:text-amber-300"
          >
            Limpiar búsqueda
          </button>
        </div>
      ) : (
        <section
          className="flex flex-col gap-2.5"
          aria-label="Códigos de verificación"
        >
          {filteredItems.map((item) => (
            <OtpItem
              key={item.id}
              item={item}
              hideCode={settings.hide_codes}
              showNextCode={settings.show_next_code}
              compact={settings.compact_mode}
              onDelete={onDelete}
            />
          ))}
        </section>
      )}
    </div>
  );
};

export default CodesScreen;
