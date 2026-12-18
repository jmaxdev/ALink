import { useState } from "react";
import { Check, Copy, Trash2 } from "lucide-react";
import {
  CircularProgressbarWithChildren,
  buildStyles,
} from "react-circular-progressbar";
import type { OtpViewItem } from "../services/otpBridge";
import { getOtpColorTheme, resolveOtpIcon } from "./iconRegistry";

interface OtpItemProps {
  item: OtpViewItem;
  hideCode: boolean;
  showNextCode: boolean;
  compact: boolean;
  onDelete: (id: string) => void;
}

const formatCode = (code: string, hide: boolean): string => {
  if (hide) {
    return code.length === 8 ? "•••• ••••" : "••• •••";
  }
  if (code.length === 6) {
    return `${code.slice(0, 3)} ${code.slice(3)}`;
  }
  if (code.length === 8) {
    return `${code.slice(0, 4)} ${code.slice(4)}`;
  }
  return code;
};

const OtpItem = ({
  item,
  hideCode,
  showNextCode,
  compact,
  onDelete,
}: OtpItemProps) => {
  const [copied, setCopied] = useState(false);
  const Icon = resolveOtpIcon(item.icon, `${item.issuer} ${item.name}`);
  const theme = getOtpColorTheme(item.color);
  const isExpiring = item.remaining_seconds <= 5;
  const ringColor = isExpiring ? "#f43f5e" : theme.hex;
  const hasSeparateIssuer =
    Boolean(item.issuer) && item.issuer.toLowerCase() !== item.name.toLowerCase();

  const progressStyles = {
    ...buildStyles({
      pathColor: ringColor,
      trailColor: "rgba(255, 255, 255, 0.12)",
      pathTransitionDuration: 0.35,
    }),
    root: {
      width: "100%",
      height: "100%",
    },
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(item.code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1400);
    } catch {
      setCopied(false);
    }
  };

  return (
    <article
      className={`group relative flex items-center justify-between gap-3 rounded-2xl border border-stone-800/90 bg-stone-900/90 transition hover:bg-stone-900 ${
        theme.borderHoverClass
      } ${compact ? "px-3 py-2.5" : "p-3.5"}`}
    >
      <button
        type="button"
        onClick={handleCopy}
        className="flex min-w-0 flex-1 items-center gap-3.5 text-left focus:outline-none"
      >
        <div
          className="relative shrink-0"
          style={{ width: compact ? 44 : 52, height: compact ? 44 : 52 }}
        >
          <CircularProgressbarWithChildren
            value={item.progress}
            strokeWidth={7}
            styles={progressStyles}
          >
            <Icon
              className={`${compact ? "h-4 w-4" : "h-5 w-5"} ${
                isExpiring ? "text-rose-300" : theme.textClass
              }`}
            />
          </CircularProgressbarWithChildren>
        </div>

        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-stone-100">
            {hasSeparateIssuer ? item.issuer : item.name}
          </p>

          {hasSeparateIssuer && (
            <p className="truncate text-xs text-stone-400">{item.name}</p>
          )}

          <div className="mt-1 flex items-baseline gap-2.5">
            <span
              className={`font-mono font-bold tracking-wider ${
                compact ? "text-xl" : "text-2xl"
              } ${isExpiring ? "text-rose-300" : theme.textClass}`}
            >
              {formatCode(item.code, hideCode)}
            </span>

            {showNextCode && isExpiring && !hideCode && (
              <span className="font-mono text-xs text-stone-500">
                → {formatCode(item.next_code, false)}
              </span>
            )}
          </div>
        </div>
      </button>

      <div className="flex shrink-0 flex-col items-end gap-2">
        <span
          className={`rounded-full px-2 py-0.5 font-mono text-[11px] font-semibold ${
            isExpiring ? "bg-rose-500/15 text-rose-300" : theme.badgeClass
          }`}
        >
          {item.remaining_seconds}s
        </span>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={handleCopy}
            title="Copiar código"
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-stone-800 bg-stone-950/70 text-stone-300 transition hover:border-amber-500/40 hover:text-amber-300"
          >
            {copied ? (
              <Check className="h-4 w-4 text-emerald-400" />
            ) : (
              <Copy className="h-3.5 w-3.5" />
            )}
          </button>

          <button
            type="button"
            onClick={() => onDelete(item.id)}
            title="Eliminar cuenta"
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-stone-800 bg-stone-950/70 text-stone-500 transition hover:border-rose-500/40 hover:text-rose-400"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </article>
  );
};

export default OtpItem;
