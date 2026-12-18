import { useEffect, useState, type FormEvent } from "react";
import { createPortal } from "react-dom";
import {
  AlertTriangle,
  Eye,
  EyeOff,
  KeyRound,
  LoaderCircle,
  LockKeyhole,
  ShieldCheck,
  Trash2,
  X,
} from "lucide-react";
import type { VaultStatus } from "../services/otpBridge";

interface VaultGateScreenProps {
  mode: "setup" | "locked";
  status: VaultStatus;
  onSetup: (password: string, rememberDevice: boolean) => Promise<void>;
  onUnlock: (password: string, rememberDevice: boolean) => Promise<void>;
  onUnlockWithDevice: () => Promise<void>;
  onResetVault: () => Promise<void>;
}

const getErrorMessage = (err: unknown): string => {
  if (typeof err === "string") {
    return err;
  }
  if (err instanceof Error) {
    return err.message;
  }
  return "Ocurrió un error inesperado";
};

const inputClass =
  "w-full rounded-xl border border-stone-800 bg-stone-950/80 py-2.5 pr-10 pl-3.5 text-sm text-stone-100 placeholder:text-stone-600 transition focus:border-amber-500/60 focus:outline-none disabled:opacity-60";

const VaultGateScreen = ({
  mode,
  status,
  onSetup,
  onUnlock,
  onUnlockWithDevice,
  onResetVault,
}: VaultGateScreenProps) => {
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [remember, setRemember] = useState(status.remember_device);
  const [busy, setBusy] = useState<"password" | "device" | "reset" | null>(
    null,
  );
  const [error, setError] = useState<string | null>(null);
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [resetError, setResetError] = useState<string | null>(null);

  useEffect(() => {
    setRemember(status.remember_device);
  }, [status.remember_device]);

  useEffect(() => {
    setPassword("");
    setConfirm("");
    setShowPassword(false);
    setError(null);
    setShowResetConfirm(false);
    setResetError(null);
  }, [mode]);

  useEffect(() => {
    if (!showResetConfirm) {
      return;
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && busy !== "reset") {
        event.preventDefault();
        setShowResetConfirm(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [showResetConfirm, busy]);

  const isSetup = mode === "setup";
  const disabled = busy !== null;
  const showDeviceUnlock =
    !isSetup && status.remember_device && !status.corrupted;

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (disabled) {
      return;
    }
    setError(null);

    if (isSetup) {
      const length = Array.from(password).length;
      if (length < 8) {
        setError("La contraseña maestra debe tener al menos 8 caracteres");
        return;
      }
      if (length > 256) {
        setError("La contraseña maestra no puede superar los 256 caracteres");
        return;
      }
      if (password !== confirm) {
        setError("Las contraseñas no coinciden");
        return;
      }
    } else if (!password) {
      setError("Ingresa tu contraseña maestra");
      return;
    }

    setBusy("password");
    try {
      if (isSetup) {
        await onSetup(password, remember);
      } else {
        await onUnlock(password, remember);
      }
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setBusy(null);
    }
  };

  const handleDeviceUnlock = async () => {
    if (disabled) {
      return;
    }
    setError(null);
    setBusy("device");
    try {
      await onUnlockWithDevice();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setBusy(null);
    }
  };

  const handleConfirmReset = async () => {
    if (disabled) {
      return;
    }
    setResetError(null);
    setBusy("reset");
    try {
      await onResetVault();
      setShowResetConfirm(false);
    } catch (err) {
      setResetError(getErrorMessage(err));
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="flex flex-1 flex-col items-center px-5 py-6">
      <div className="m-auto w-full max-w-sm">
        <div className="mb-5 flex flex-col items-center text-center">
          <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-500/15 text-amber-400 ring-1 ring-amber-500/25">
            {isSetup ? (
              <ShieldCheck className="h-7 w-7" />
            ) : (
              <LockKeyhole className="h-7 w-7" />
            )}
          </div>
          <h2 className="text-lg font-bold tracking-tight text-stone-100">
            {isSetup ? "Protege tu bóveda" : "Bóveda bloqueada"}
          </h2>
          <p className="mt-1.5 max-w-xs text-xs leading-relaxed text-stone-400">
            {isSetup
              ? "Crea una contraseña maestra para cifrar tus códigos con XChaCha20-Poly1305 y Argon2id. Solo se guardan cifrados en este equipo."
              : "Ingresa tu contraseña maestra para descifrar tus códigos."}
          </p>
        </div>

        {!isSetup && status.corrupted && (
          <div
            role="alert"
            className="mb-4 rounded-2xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs leading-relaxed text-rose-200"
          >
            El archivo de la bóveda está dañado o es incompatible. Restaura una
            copia de seguridad o elimina vault.json para configurar una bóveda
            nueva.
          </div>
        )}

        {isSetup && status.legacy_account_count > 0 && (
          <div className="mb-4 flex items-start gap-2.5 rounded-2xl border border-amber-500/25 bg-amber-500/10 p-3 text-xs leading-relaxed text-amber-200">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              Se migrarán {status.legacy_account_count}{" "}
              {status.legacy_account_count === 1 ? "cuenta" : "cuentas"} del
              almacén sin cifrar. Los archivos originales se sobrescribirán y
              eliminarán.
            </span>
          </div>
        )}

        {showDeviceUnlock && (
          <>
            <button
              type="button"
              disabled={disabled}
              onClick={() => void handleDeviceUnlock()}
              className="flex w-full items-center justify-center gap-2 rounded-2xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm font-semibold text-amber-300 transition hover:border-amber-500/60 hover:bg-amber-500/15 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {busy === "device" ? (
                <LoaderCircle className="h-4 w-4 animate-spin" />
              ) : (
                <KeyRound className="h-4 w-4" />
              )}
              {busy === "device"
                ? "Desbloqueando..."
                : "Desbloquear con este dispositivo"}
            </button>

            <div className="my-4 flex items-center gap-3 text-[11px] font-medium tracking-wide text-stone-500">
              <span className="h-px flex-1 bg-stone-800" />
              o usa tu contraseña
              <span className="h-px flex-1 bg-stone-800" />
            </div>
          </>
        )}

        <form
          onSubmit={(event) => void handleSubmit(event)}
          className="flex flex-col gap-3 rounded-3xl border border-stone-800/90 bg-stone-900/70 p-4"
        >
          <label className="flex flex-col gap-1.5">
            <span className="text-[11px] font-semibold tracking-wider text-stone-400 uppercase">
              Contraseña maestra
            </span>
            <div className="relative">
              <input
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                autoFocus
                autoComplete={isSetup ? "new-password" : "current-password"}
                maxLength={256}
                placeholder={
                  isSetup ? "Mínimo 8 caracteres" : "Tu contraseña maestra"
                }
                disabled={disabled}
                className={inputClass}
              />
              <button
                type="button"
                tabIndex={-1}
                onClick={() => setShowPassword((prev) => !prev)}
                title={
                  showPassword ? "Ocultar contraseña" : "Mostrar contraseña"
                }
                aria-label={
                  showPassword ? "Ocultar contraseña" : "Mostrar contraseña"
                }
                className="absolute top-1/2 right-2 -translate-y-1/2 rounded-lg p-1.5 text-stone-500 transition hover:text-stone-200"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </div>
          </label>

          {isSetup && (
            <label className="flex flex-col gap-1.5">
              <span className="text-[11px] font-semibold tracking-wider text-stone-400 uppercase">
                Confirmar contraseña
              </span>
              <input
                type={showPassword ? "text" : "password"}
                value={confirm}
                onChange={(event) => setConfirm(event.target.value)}
                autoComplete="new-password"
                maxLength={256}
                placeholder="Repite la contraseña maestra"
                disabled={disabled}
                className={`${inputClass} pr-3.5`}
              />
            </label>
          )}

          <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-stone-800/80 bg-stone-950/50 p-3 transition hover:border-stone-700">
            <input
              type="checkbox"
              checked={remember}
              onChange={(event) => setRemember(event.target.checked)}
              disabled={disabled}
              className="mt-0.5 h-4 w-4 shrink-0 accent-amber-500"
            />
            <span className="min-w-0">
              <span className="block text-xs font-medium text-stone-200">
                Recordar en este dispositivo
              </span>
              <span className="mt-0.5 block text-[11px] leading-relaxed text-stone-400">
                Guarda la clave de la bóveda en el Administrador de credenciales
                de Windows para desbloquear sin escribir la contraseña.
              </span>
            </span>
          </label>

          {error && (
            <div
              role="alert"
              className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2.5 text-xs text-rose-200"
            >
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={disabled}
            className="mt-1 flex items-center justify-center gap-2 rounded-xl bg-amber-500 px-4 py-2.5 text-sm font-semibold text-stone-950 transition hover:bg-amber-400 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {busy === "password" ? (
              <LoaderCircle className="h-4 w-4 animate-spin" />
            ) : isSetup ? (
              <ShieldCheck className="h-4 w-4" />
            ) : (
              <LockKeyhole className="h-4 w-4" />
            )}
            {busy === "password"
              ? isSetup
                ? "Creando bóveda..."
                : "Descifrando..."
              : isSetup
                ? "Crear bóveda"
                : "Desbloquear"}
          </button>
        </form>

        <p className="mt-4 text-center text-[11px] leading-relaxed text-stone-500">
          {isSetup
            ? "Si olvidas la contraseña maestra, tus códigos no se podrán recuperar."
            : "La bóveda se bloquea automáticamente tras un tiempo de inactividad."}
        </p>

        {!isSetup && (
          <div className="mt-3 flex justify-center">
            <button
              type="button"
              disabled={disabled}
              onClick={() => {
                setResetError(null);
                setShowResetConfirm(true);
              }}
              className="rounded-xl px-3 py-1.5 text-xs font-medium text-rose-300/90 transition hover:bg-rose-500/10 hover:text-rose-200 disabled:cursor-not-allowed disabled:opacity-60"
            >
              ¿Olvidaste tu contraseña? Restablecer bóveda
            </button>
          </div>
        )}
      </div>

      {showResetConfirm &&
        createPortal(
          <div
            role="presentation"
            className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/80 p-4 backdrop-blur-sm"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget && busy !== "reset") {
                setShowResetConfirm(false);
              }
            }}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="reset-vault-title"
              className="flex w-full max-w-sm flex-col gap-3 rounded-2xl border border-stone-800 bg-stone-900 p-5 shadow-2xl shadow-black/60"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-rose-500/15 text-rose-400">
                    <AlertTriangle className="h-4 w-4" />
                  </span>
                  <h3
                    id="reset-vault-title"
                    className="text-sm font-semibold text-stone-100"
                  >
                    Restablecer bóveda
                  </h3>
                </div>
                <button
                  type="button"
                  disabled={busy === "reset"}
                  onClick={() => setShowResetConfirm(false)}
                  aria-label="Cerrar"
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-stone-800 bg-stone-950/60 text-stone-400 transition hover:border-stone-700 hover:text-stone-100 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <p className="text-xs leading-relaxed text-stone-400">
                Esta acción eliminará la bóveda actual (vault.json) y todas las
                cuentas guardadas en ella de forma permanente. Luego podrás
                crear una nueva contraseña maestra.
              </p>

              {resetError && (
                <div
                  role="alert"
                  className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2.5 text-xs text-rose-200"
                >
                  {resetError}
                </div>
              )}

              <div className="mt-1 flex gap-2">
                <button
                  type="button"
                  disabled={busy === "reset"}
                  onClick={() => void handleConfirmReset()}
                  className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-rose-500 px-3 py-2.5 text-xs font-semibold text-stone-950 transition hover:bg-rose-400 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {busy === "reset" ? (
                    <LoaderCircle className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Trash2 className="h-3.5 w-3.5" />
                  )}
                  {busy === "reset" ? "Eliminando..." : "Eliminar y empezar"}
                </button>
                <button
                  type="button"
                  disabled={busy === "reset"}
                  onClick={() => setShowResetConfirm(false)}
                  className="rounded-xl border border-stone-800 bg-stone-900 px-3.5 py-2.5 text-xs font-medium text-stone-300 transition hover:border-stone-700 hover:text-stone-100 disabled:opacity-60"
                >
                  Cancelar
                </button>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
};

export default VaultGateScreen;
