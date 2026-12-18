import { getCurrentWindow } from "@tauri-apps/api/window";
import { Minus, X } from "lucide-react";

const appWindow = getCurrentWindow();

const WindowControls = () => {
  const handleMinimize = () => {
    void appWindow.minimize();
  };

  const handleClose = () => {
    void appWindow.close();
  };

  return (
    <div className="ml-0.5 flex items-center gap-1.5 border-l border-stone-800 pl-2">
      <button
        type="button"
        onClick={handleMinimize}
        title="Minimizar"
        aria-label="Minimizar"
        className="flex h-9 w-9 items-center justify-center rounded-xl border border-stone-800 bg-stone-900 text-stone-300 transition hover:border-amber-500/40 hover:text-amber-300"
      >
        <Minus className="h-4 w-4" />
      </button>

      <button
        type="button"
        onClick={handleClose}
        title="Cerrar"
        aria-label="Cerrar"
        className="flex h-9 w-9 items-center justify-center rounded-xl border border-stone-800 bg-stone-900 text-stone-300 transition hover:border-rose-500/40 hover:bg-rose-500/10 hover:text-rose-300"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
};

export default WindowControls;
