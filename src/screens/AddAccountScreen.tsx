import { useMemo, useState, type FormEvent } from "react";
import { Check, Plus, Search, Shield, Sparkles } from "lucide-react";
import {
  COLOR_OPTIONS,
  ICON_OPTIONS,
  findIconOptionByText,
  getOtpIconOption,
  type IconCategory,
} from "../components/iconRegistry";
import type { AddAccountInput } from "../services/otpBridge";

interface AddAccountScreenProps {
  onAddAccount: (input: AddAccountInput) => Promise<void>;
}

type CategoryFilter = "all" | IconCategory;

const CATEGORY_TABS: { id: CategoryFilter; label: string }[] = [
  { id: "all", label: "Todos" },
  { id: "social", label: "Social" },
  { id: "servicios", label: "Servicios" },
  { id: "general", label: "General" },
];

const normalizeSearch = (value: string): string =>
  value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

const AddAccountScreen = ({ onAddAccount }: AddAccountScreenProps) => {
  const [secret, setSecret] = useState("");
  const [icon, setIcon] = useState("shield");
  const [iconTouched, setIconTouched] = useState(false);
  const [color, setColor] = useState("amber");
  const [name, setName] = useState("");
  const [iconQuery, setIconQuery] = useState("");
  const [category, setCategory] = useState<CategoryFilter>("all");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selectedIconOption = getOtpIconOption(icon);
  const SelectedIcon = selectedIconOption?.Icon ?? Shield;

  const visibleIcons = useMemo(() => {
    const q = normalizeSearch(iconQuery.trim());
    return ICON_OPTIONS.filter((option) => {
      const matchesCategory =
        category === "all" || option.category === category;
      const matchesQuery =
        !q ||
        normalizeSearch(option.label).includes(q) ||
        option.id.toLowerCase().includes(q) ||
        (option.aliases ?? []).some((alias) =>
          normalizeSearch(alias).includes(q),
        );
      return matchesCategory && matchesQuery;
    });
  }, [iconQuery, category]);

  const applyAutoIcon = (nextName: string) => {
    if (iconTouched) {
      return;
    }
    const detected = findIconOptionByText(nextName);
    if (detected) {
      setIcon(detected.id);
    }
  };

  const handleSecretChange = (value: string) => {
    setSecret(value);
  };

  const handleNameChange = (value: string) => {
    setName(value);
    applyAutoIcon(value);
  };

  const handleSelectIcon = (id: string) => {
    setIcon(id);
    setIconTouched(true);
  };

  const handleAutoDetect = () => {
    setIconTouched(false);
    const detected = findIconOptionByText(name);
    setIcon(detected?.id ?? "shield");
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      await onAddAccount({
        secret,
        icon,
        color,
        name,
      });
    } catch (err) {
      setError(typeof err === "string" ? err : "No se pudo guardar la cuenta");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex flex-1 flex-col p-4">
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <div className="flex flex-col gap-2 rounded-2xl border border-stone-800/90 bg-stone-900/70 p-4">
          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-stone-300">Key</span>
            <input
              type="text"
              value={secret}
              onChange={(e) => handleSecretChange(e.target.value)}
              placeholder="JBSWY3DPEHPK3PXP"
              required
              autoFocus
              className="rounded-xl border border-stone-800 bg-stone-950 px-3.5 py-2.5 font-mono text-sm text-amber-300 placeholder:text-stone-600 focus:border-amber-500/60 focus:outline-none"
            />
          </label>
        </div>

        <div className="flex flex-col gap-2.5 rounded-2xl border border-stone-800/90 bg-stone-900/70 p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-stone-300">
              Logo / Ícono
            </span>
            <div className="flex items-center gap-1">
              {CATEGORY_TABS.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setCategory(tab.id)}
                  className={`rounded-lg px-2 py-1 text-[10px] font-medium transition ${
                    category === tab.id
                      ? "bg-amber-500 text-stone-950"
                      : "bg-stone-950 text-stone-400 hover:text-stone-200"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-stone-500" />
            <input
              type="text"
              value={iconQuery}
              onChange={(e) => setIconQuery(e.target.value)}
              placeholder="Buscar marca o ícono (GitHub, Discord, AWS...)"
              className="w-full rounded-xl border border-stone-800 bg-stone-950 py-2 pr-3 pl-8 text-xs text-stone-200 placeholder:text-stone-600 focus:border-amber-500/60 focus:outline-none"
            />
          </div>

          <div className="flex items-center justify-between gap-2 text-[10px] text-stone-500">
            <span className="flex min-w-0 items-center gap-1.5">
              <SelectedIcon className="h-3.5 w-3.5 shrink-0 text-amber-300" />
              <span className="truncate font-medium text-stone-300">
                {selectedIconOption?.label ?? "Seguridad"}
              </span>
            </span>
            {iconTouched ? (
              <button
                type="button"
                onClick={handleAutoDetect}
                className="flex shrink-0 items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-medium text-amber-400 transition hover:bg-amber-500/10 hover:text-amber-300"
              >
                <Sparkles className="h-3 w-3" />
                Detectar automáticamente
              </button>
            ) : (
              <span className="shrink-0">Detección automática</span>
            )}
          </div>

          {visibleIcons.length === 0 ? (
            <p className="rounded-xl border border-dashed border-stone-800 bg-stone-950/60 px-3 py-5 text-center text-xs text-stone-500">
              Sin íconos para "{iconQuery}"
            </p>
          ) : (
            <div className="grid max-h-56 grid-cols-4 gap-2 overflow-y-auto pr-1">
              {visibleIcons.map((option) => {
                const IconComponent = option.Icon;
                const selected = icon === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    title={option.label}
                    aria-pressed={selected}
                    onClick={() => handleSelectIcon(option.id)}
                    className={`flex min-h-14 flex-col items-center justify-center gap-1 rounded-xl border px-1.5 py-2 transition ${
                      selected
                        ? "border-amber-500 bg-amber-500/15 text-amber-300"
                        : "border-stone-800 bg-stone-950/70 text-stone-400 hover:border-stone-700 hover:bg-stone-950 hover:text-stone-200"
                    }`}
                  >
                    <IconComponent className="h-4 w-4 shrink-0" />
                    <span className="w-full truncate text-center text-[9px] leading-none font-medium">
                      {option.label}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="flex flex-col gap-2.5 rounded-2xl border border-stone-800/90 bg-stone-900/70 p-4">
          <span className="text-xs font-medium text-stone-300">Color</span>
          <div className="grid grid-cols-8 gap-2">
            {COLOR_OPTIONS.map((option) => {
              const selected = color === option.id;
              return (
                <button
                  key={option.id}
                  type="button"
                  title={option.label}
                  onClick={() => setColor(option.id)}
                  className={`flex h-9 w-full items-center justify-center rounded-xl transition ${option.swatchClass} ${
                    selected
                      ? "ring-2 ring-stone-100 ring-offset-2 ring-offset-stone-900"
                      : "opacity-75 hover:opacity-100"
                  }`}
                >
                  {selected && <Check className="h-4 w-4 text-stone-950" />}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-col gap-2 rounded-2xl border border-stone-800/90 bg-stone-900/70 p-4">
          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-stone-300">Nombre</span>
            <input
              type="text"
              value={name}
              onChange={(e) => handleNameChange(e.target.value)}
              placeholder="GitHub, Correo, Trabajo..."
              required
              className="rounded-xl border border-stone-800 bg-stone-950 px-3.5 py-2.5 text-sm text-stone-100 placeholder:text-stone-600 focus:border-amber-500/60 focus:outline-none"
            />
          </label>
        </div>

        {error && (
          <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-xs font-medium text-rose-300">
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="flex items-center justify-center gap-2 rounded-xl bg-amber-500 px-4 py-3 text-sm font-semibold text-stone-950 transition hover:bg-amber-400 disabled:opacity-50"
        >
          <Plus className="h-4 w-4" />
          {submitting ? "Guardando en Rust..." : "Guardar cuenta"}
        </button>
      </form>
    </div>
  );
};

export default AddAccountScreen;
