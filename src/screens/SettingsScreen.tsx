import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { open, save } from "@tauri-apps/plugin-dialog";
import {
  Archive,
  Check,
  Download,
  KeyRound,
  LoaderCircle,
  LockKeyhole,
  Upload,
  X,
} from "lucide-react";
import type {
  ImportPreview,
  ImportResult,
  OtpSettings,
  VaultStatus,
} from "../services/otpBridge";

interface SettingsScreenProps {
  settings: OtpSettings;
  accountCount: number;
  vaultStatus: VaultStatus;
  onUpdateSettings: (next: OtpSettings) => Promise<void>;
  onExportAccounts: (path: string) => Promise<number>;
  onInspectImportFile: (path: string) => Promise<ImportPreview>;
  onImportAccounts: (
    path: string,
    password: string | null,
  ) => Promise<ImportResult>;
  onCreateBackup: (path: string, password: string) => Promise<number>;
  onSetRememberDevice: (enabled: boolean) => Promise<void>;
  onSetAutoLockSeconds: (seconds: number) => Promise<void>;
  onLockNow: () => Promise<void>;
  onChangeMasterPassword: (
    currentPassword: string,
    newPassword: string,
  ) => Promise<void>;
}

interface ToggleRowProps {
  label: string;
  description: string;
  checked: boolean;
  onToggle: () => void;
  disabled?: boolean;
}

const AUTO_LOCK_OPTIONS = [30, 60, 120, 300, 900] as const;

const AUTO_LOCK_LABELS: Record<number, string> = {
  30: "30 s",
  60: "1 min",
  120: "2 min",
  300: "5 min",
  900: "15 min",
};

const inputClass =
  "w-full rounded-xl border border-stone-800 bg-stone-900/80 px-3.5 py-2.5 text-sm text-stone-100 placeholder:text-stone-600 transition focus:border-amber-500/60 focus:outline-none disabled:opacity-60";

const getErrorMessage = (err: unknown): string => {
  if (typeof err === "string") {
    return err;
  }
  if (err instanceof Error) {
    return err.message;
  }
  return "Ocurrió un error inesperado";
};

const buildFileTimestamp = (): string => {
  const now = new Date();
  const pad = (value: number) => String(value).padStart(2, "0");
  return [
    now.getFullYear(),
    pad(now.getMonth() + 1),
    pad(now.getDate()),
    "-",
    pad(now.getHours()),
    pad(now.getMinutes()),
    pad(now.getSeconds()),
  ].join("");
};

const formatImportNotice = (result: ImportResult): string => {
  const imported =
    result.imported === 1
      ? "1 cuenta importada"
      : `${result.imported} cuentas importadas`;
  const skipped =
    result.skipped === 1
      ? "1 duplicada omitida"
      : `${result.skipped} duplicadas omitidas`;
  const summary =
    result.skipped > 0 ? `${imported} · ${skipped}.` : `${imported}.`;
  return `${summary} Total en la bóveda: ${result.total}.`;
};

type DataAction = "export" | "import" | "backup" | null;

const ToggleRow = ({
  label,
  description,
  checked,
  onToggle,
  disabled = false,
}: ToggleRowProps) => (
  <button
    type="button"
    onClick={onToggle}
    disabled={disabled}
    aria-pressed={checked}
    className="flex w-full items-center justify-between gap-3 rounded-2xl border border-stone-800/90 bg-stone-900/75 p-3.5 text-left transition hover:border-stone-700 disabled:cursor-not-allowed disabled:opacity-60"
  >
    <div className="min-w-0">
      <p className="text-sm font-medium text-stone-100">{label}</p>
      <p className="text-xs text-stone-400">{description}</p>
    </div>
    <span
      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition ${
        checked ? "bg-amber-500" : "bg-stone-700"
      }`}
    >
      <span
        className={`inline-block h-4 w-4 transform rounded-full bg-stone-950 transition ${
          checked ? "translate-x-6" : "translate-x-1"
        }`}
      />
    </span>
  </button>
);

interface SettingsModalProps {
  title: string;
  icon: ReactNode;
  description: string;
  busy: boolean;
  onClose: () => void;
  children: ReactNode;
}

const SettingsModal = ({
  title,
  icon,
  description,
  busy,
  onClose,
  children,
}: SettingsModalProps) => {
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  return createPortal(
    <div
      role="presentation"
      className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/80 p-4 backdrop-blur-sm"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="settings-modal-title"
        className="flex max-h-[calc(100vh-2rem)] w-full max-w-sm flex-col gap-3 overflow-y-auto rounded-2xl border border-stone-800 bg-stone-900 p-5 shadow-2xl shadow-black/60"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-500/15 text-amber-400">
              {icon}
            </span>
            <h2
              id="settings-modal-title"
              className="text-sm font-semibold text-stone-100"
            >
              {title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            title="Cerrar"
            aria-label="Cerrar"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-stone-800 bg-stone-950/60 text-stone-400 transition hover:border-stone-700 hover:text-stone-100 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <p className="text-xs leading-relaxed text-stone-400">{description}</p>
        {children}
      </div>
    </div>,
    document.body,
  );
};

const FormError = ({ message }: { message: string | null }) =>
  message ? (
    <div
      role="alert"
      className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2.5 text-xs text-rose-200"
    >
      {message}
    </div>
  ) : null;

const SettingsScreen = ({
  settings,
  accountCount,
  vaultStatus,
  onUpdateSettings,
  onExportAccounts,
  onInspectImportFile,
  onImportAccounts,
  onCreateBackup,
  onSetRememberDevice,
  onSetAutoLockSeconds,
  onLockNow,
  onChangeMasterPassword,
}: SettingsScreenProps) => {
  const [dataError, setDataError] = useState<string | null>(null);
  const [dataNotice, setDataNotice] = useState<string | null>(null);
  const [dataAction, setDataAction] = useState<DataAction>(null);
  const [showBackupModal, setShowBackupModal] = useState(false);
  const [backupPassword, setBackupPassword] = useState("");
  const [backupConfirm, setBackupConfirm] = useState("");
  const [backupError, setBackupError] = useState<string | null>(null);
  const [pendingImport, setPendingImport] = useState<{
    path: string;
    accountCount: number | null;
  } | null>(null);
  const [importPassword, setImportPassword] = useState("");
  const [importError, setImportError] = useState<string | null>(null);

  const [securityError, setSecurityError] = useState<string | null>(null);
  const [securityNotice, setSecurityNotice] = useState<string | null>(null);
  const [togglingRemember, setTogglingRemember] = useState(false);
  const [savingAutoLock, setSavingAutoLock] = useState<number | null>(null);

  const [showChangePassword, setShowChangePassword] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [changingPassword, setChangingPassword] = useState(false);

  const toggleKey = (key: keyof OtpSettings) => {
    void onUpdateSettings({
      ...settings,
      [key]: !settings[key],
    });
  };

  const clearDataFeedback = () => {
    setDataError(null);
    setDataNotice(null);
  };

  const handleExport = async () => {
    if (dataAction || accountCount === 0) {
      return;
    }
    clearDataFeedback();
    setDataAction("export");
    try {
      const selected = await save({
        title: "Exportar cuentas",
        defaultPath: `alink-cuentas-${buildFileTimestamp()}.json`,
        filters: [{ name: "Exportación JSON", extensions: ["json"] }],
      });
      if (typeof selected !== "string") {
        return;
      }
      const count = await onExportAccounts(selected);
      setDataNotice(
        count === 1
          ? "Se exportó 1 cuenta. El archivo contiene el secreto sin cifrar."
          : `Se exportaron ${count} cuentas. El archivo contiene los secretos sin cifrar.`,
      );
    } catch (err) {
      setDataError(getErrorMessage(err));
    } finally {
      setDataAction(null);
    }
  };

  const handlePickImport = async () => {
    if (dataAction) {
      return;
    }
    clearDataFeedback();
    setPendingImport(null);
    setImportPassword("");
    setImportError(null);
    setDataAction("import");
    try {
      const selected = await open({
        title: "Importar cuentas o restaurar backup",
        multiple: false,
        directory: false,
        filters: [
          {
            name: "Exportación o backup de Alink",
            extensions: ["json", "alinkbackup"],
          },
        ],
      });
      if (typeof selected !== "string") {
        return;
      }
      const preview = await onInspectImportFile(selected);
      if (preview.kind === "backup") {
        setPendingImport({
          path: selected,
          accountCount: preview.account_count,
        });
        return;
      }
      const result = await onImportAccounts(selected, null);
      setDataNotice(formatImportNotice(result));
    } catch (err) {
      setDataError(getErrorMessage(err));
    } finally {
      setDataAction(null);
    }
  };

  const handleRestoreBackup = async (event: FormEvent) => {
    event.preventDefault();
    if (!pendingImport || dataAction) {
      return;
    }
    setImportError(null);
    if (!importPassword) {
      setImportError("Ingresa la contraseña del backup");
      return;
    }
    setDataAction("import");
    try {
      const result = await onImportAccounts(pendingImport.path, importPassword);
      setPendingImport(null);
      setImportPassword("");
      setImportError(null);
      setDataNotice(formatImportNotice(result));
    } catch (err) {
      setImportError(getErrorMessage(err));
    } finally {
      setDataAction(null);
    }
  };

  const handleCancelPendingImport = () => {
    if (dataAction) {
      return;
    }
    setPendingImport(null);
    setImportPassword("");
    setImportError(null);
  };

  const openBackupModal = () => {
    if (dataAction) {
      return;
    }
    clearDataFeedback();
    setBackupPassword("");
    setBackupConfirm("");
    setBackupError(null);
    setShowBackupModal(true);
  };

  const closeBackupModal = () => {
    if (dataAction) {
      return;
    }
    setShowBackupModal(false);
    setBackupPassword("");
    setBackupConfirm("");
    setBackupError(null);
  };

  const handleCreateBackup = async (event: FormEvent) => {
    event.preventDefault();
    if (dataAction) {
      return;
    }
    setBackupError(null);
    const length = Array.from(backupPassword).length;
    if (length < 8) {
      setBackupError(
        "La contraseña del backup debe tener al menos 8 caracteres",
      );
      return;
    }
    if (length > 256) {
      setBackupError(
        "La contraseña del backup no puede superar los 256 caracteres",
      );
      return;
    }
    if (backupPassword !== backupConfirm) {
      setBackupError("Las contraseñas del backup no coinciden");
      return;
    }
    setDataAction("backup");
    try {
      const selected = await save({
        title: "Crear backup cifrado",
        defaultPath: `alink-backup-${buildFileTimestamp()}.alinkbackup`,
        filters: [{ name: "Backup de Alink", extensions: ["alinkbackup"] }],
      });
      if (typeof selected !== "string") {
        return;
      }
      const count = await onCreateBackup(selected, backupPassword);
      setBackupPassword("");
      setBackupConfirm("");
      setBackupError(null);
      setShowBackupModal(false);
      setDataNotice(
        count === 1
          ? "Backup cifrado creado con 1 cuenta."
          : `Backup cifrado creado con ${count} cuentas.`,
      );
    } catch (err) {
      setBackupError(getErrorMessage(err));
    } finally {
      setDataAction(null);
    }
  };

  const handleToggleRemember = async () => {
    if (togglingRemember) {
      return;
    }
    setSecurityError(null);
    setSecurityNotice(null);
    setTogglingRemember(true);
    try {
      await onSetRememberDevice(!vaultStatus.remember_device);
    } catch (err) {
      setSecurityError(getErrorMessage(err));
    } finally {
      setTogglingRemember(false);
    }
  };

  const handleAutoLock = async (seconds: number) => {
    if (savingAutoLock !== null || seconds === vaultStatus.auto_lock_seconds) {
      return;
    }
    setSecurityError(null);
    setSecurityNotice(null);
    setSavingAutoLock(seconds);
    try {
      await onSetAutoLockSeconds(seconds);
    } catch (err) {
      setSecurityError(getErrorMessage(err));
    } finally {
      setSavingAutoLock(null);
    }
  };

  const handleLockNow = async () => {
    setSecurityError(null);
    try {
      await onLockNow();
    } catch (err) {
      setSecurityError(getErrorMessage(err));
    }
  };

  const resetPasswordForm = () => {
    setCurrentPassword("");
    setNewPassword("");
    setConfirmPassword("");
  };

  const openChangePassword = () => {
    setSecurityError(null);
    setSecurityNotice(null);
    resetPasswordForm();
    setPasswordError(null);
    setShowChangePassword(true);
  };

  const closeChangePassword = () => {
    if (changingPassword) {
      return;
    }
    setShowChangePassword(false);
    resetPasswordForm();
    setPasswordError(null);
  };

  const handleChangePassword = async (event: FormEvent) => {
    event.preventDefault();
    if (changingPassword) {
      return;
    }
    setPasswordError(null);

    if (!currentPassword) {
      setPasswordError("Ingresa tu contraseña actual");
      return;
    }
    const nextLength = Array.from(newPassword).length;
    if (nextLength < 8) {
      setPasswordError("La nueva contraseña debe tener al menos 8 caracteres");
      return;
    }
    if (nextLength > 256) {
      setPasswordError("La nueva contraseña no puede superar los 256 caracteres");
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError("Las contraseñas nuevas no coinciden");
      return;
    }

    setChangingPassword(true);
    try {
      await onChangeMasterPassword(currentPassword, newPassword);
      resetPasswordForm();
      setShowChangePassword(false);
      setSecurityNotice("Contraseña maestra actualizada");
    } catch (err) {
      setPasswordError(getErrorMessage(err));
    } finally {
      setChangingPassword(false);
    }
  };

  return (
    <div className="flex flex-1 flex-col gap-4 p-4">
      <section className="flex flex-col gap-2.5">
        <h2 className="px-1 text-xs font-semibold tracking-wider text-stone-500 uppercase">
          Visualización
        </h2>

        <ToggleRow
          label="Ocultar códigos"
          description="Enmascara los dígitos hasta que los copies"
          checked={settings.hide_codes}
          onToggle={() => toggleKey("hide_codes")}
        />

        <ToggleRow
          label="Mostrar código siguiente"
          description="Previsualiza el próximo código en los últimos 5s"
          checked={settings.show_next_code}
          onToggle={() => toggleKey("show_next_code")}
        />

        <ToggleRow
          label="Modo compacto"
          description="Reduce la altura de cada tarjeta en la lista"
          checked={settings.compact_mode}
          onToggle={() => toggleKey("compact_mode")}
        />
      </section>

      <section className="flex flex-col gap-2.5">
        <h2 className="px-1 text-xs font-semibold tracking-wider text-stone-500 uppercase">
          Seguridad de la bóveda
        </h2>

        <div className="rounded-2xl border border-stone-800/90 bg-stone-900/75 p-3.5">
          <p className="text-sm font-medium text-stone-100">
            Bloqueo automático
          </p>
          <p className="text-xs text-stone-400">
            Bloquea la bóveda tras este tiempo sin actividad
          </p>
          <div className="mt-3 grid grid-cols-5 gap-1.5">
            {AUTO_LOCK_OPTIONS.map((option) => {
              const active = vaultStatus.auto_lock_seconds === option;
              return (
                <button
                  key={option}
                  type="button"
                  disabled={savingAutoLock !== null}
                  onClick={() => void handleAutoLock(option)}
                  aria-pressed={active}
                  className={`flex h-9 items-center justify-center rounded-xl border px-1 text-[11px] font-semibold transition disabled:cursor-not-allowed disabled:opacity-60 ${
                    active
                      ? "border-amber-500/60 bg-amber-500/15 text-amber-300"
                      : "border-stone-800 bg-stone-950/60 text-stone-400 hover:border-stone-700 hover:text-stone-200"
                  }`}
                >
                  {savingAutoLock === option ? (
                    <LoaderCircle className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    AUTO_LOCK_LABELS[option]
                  )}
                </button>
              );
            })}
          </div>
        </div>

        <ToggleRow
          label="Recordar en este dispositivo"
          description="Guarda la clave de la bóveda en el Administrador de credenciales de Windows"
          checked={vaultStatus.remember_device}
          onToggle={() => void handleToggleRemember()}
          disabled={togglingRemember}
        />

        <button
          type="button"
          onClick={openChangePassword}
          className="flex items-center justify-between rounded-2xl border border-stone-800/90 bg-stone-900/75 p-3.5 text-left transition hover:border-amber-500/40"
        >
          <div>
            <p className="text-sm font-medium text-stone-100">
              Cambiar contraseña maestra
            </p>
            <p className="text-xs text-stone-400">
              Vuelve a cifrar la clave de la bóveda con una nueva contraseña
            </p>
          </div>
          <KeyRound className="h-4 w-4 shrink-0 text-amber-400" />
        </button>

        {securityError && (
          <div
            role="alert"
            className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2.5 text-xs text-rose-200"
          >
            {securityError}
          </div>
        )}

        {securityNotice && (
          <div
            role="status"
            className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2.5 text-xs text-emerald-200"
          >
            <Check className="h-3.5 w-3.5 shrink-0" />
            {securityNotice}
          </div>
        )}

        <button
          type="button"
          onClick={() => void handleLockNow()}
          className="flex items-center justify-between rounded-2xl border border-stone-800/90 bg-stone-900/75 p-3.5 text-left transition hover:border-rose-500/40"
        >
          <div>
            <p className="text-sm font-medium text-stone-100">
              Bloquear bóveda ahora
            </p>
            <p className="text-xs text-stone-400">
              Descarta la clave y los códigos descifrados de la memoria
            </p>
          </div>
          <LockKeyhole className="h-4 w-4 shrink-0 text-rose-400" />
        </button>
      </section>

      <section className="flex flex-col gap-2.5">
        <div className="flex items-center justify-between px-1">
          <h2 className="text-xs font-semibold tracking-wider text-stone-500 uppercase">
            Datos y respaldo
          </h2>
          <span className="text-[11px] font-medium text-stone-500">
            {accountCount} {accountCount === 1 ? "cuenta" : "cuentas"}
          </span>
        </div>

        <button
          type="button"
          disabled={dataAction !== null || accountCount === 0}
          onClick={() => void handleExport()}
          className="flex items-center justify-between gap-3 rounded-2xl border border-stone-800/90 bg-stone-900/75 p-3.5 text-left transition hover:border-amber-500/40 disabled:cursor-not-allowed disabled:opacity-60"
        >
          <div>
            <p className="text-sm font-medium text-stone-100">
              Exportar cuentas
            </p>
            <p className="text-xs text-stone-400">
              {accountCount === 0
                ? "Agrega al menos una cuenta para poder exportar."
                : "Guarda tus cuentas en un archivo JSON. Los secretos se exportan sin cifrar."}
            </p>
          </div>
          {dataAction === "export" ? (
            <LoaderCircle className="h-4 w-4 shrink-0 animate-spin text-amber-400" />
          ) : (
            <Download className="h-4 w-4 shrink-0 text-amber-400" />
          )}
        </button>

        <button
          type="button"
          disabled={dataAction !== null}
          onClick={() => void handlePickImport()}
          className="flex items-center justify-between gap-3 rounded-2xl border border-stone-800/90 bg-stone-900/75 p-3.5 text-left transition hover:border-amber-500/40 disabled:cursor-not-allowed disabled:opacity-60"
        >
          <div>
            <p className="text-sm font-medium text-stone-100">
              Importar cuentas o backup
            </p>
            <p className="text-xs text-stone-400">
              Añade cuentas desde una exportación JSON o restaura un backup
              cifrado.
            </p>
          </div>
          {dataAction === "import" && pendingImport === null ? (
            <LoaderCircle className="h-4 w-4 shrink-0 animate-spin text-amber-400" />
          ) : (
            <Upload className="h-4 w-4 shrink-0 text-amber-400" />
          )}
        </button>

        <button
          type="button"
          disabled={dataAction !== null}
          onClick={openBackupModal}
          className="flex items-center justify-between gap-3 rounded-2xl border border-stone-800/90 bg-stone-900/75 p-3.5 text-left transition hover:border-amber-500/40 disabled:cursor-not-allowed disabled:opacity-60"
        >
          <div>
            <p className="text-sm font-medium text-stone-100">
              Crear backup cifrado
            </p>
            <p className="text-xs text-stone-400">
              Protege tus cuentas y ajustes con una contraseña en un archivo
              .alinkbackup.
            </p>
          </div>
          {dataAction === "backup" ? (
            <LoaderCircle className="h-4 w-4 shrink-0 animate-spin text-amber-400" />
          ) : (
            <Archive className="h-4 w-4 shrink-0 text-amber-400" />
          )}
        </button>

        {dataError && (
          <div
            role="alert"
            className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2.5 text-xs text-rose-200"
          >
            {dataError}
          </div>
        )}

        {dataNotice && (
          <div
            role="status"
            className="flex items-start gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2.5 text-xs text-emerald-200"
          >
            <Check className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>{dataNotice}</span>
          </div>
        )}
      </section>

      {showChangePassword && (
        <SettingsModal
          title="Cambiar contraseña maestra"
          icon={<KeyRound className="h-4 w-4" />}
          description="Vuelve a cifrar la clave de la bóveda con una nueva contraseña."
          busy={changingPassword}
          onClose={closeChangePassword}
        >
          <form
            onSubmit={(event) => void handleChangePassword(event)}
            className="flex flex-col gap-3"
          >
            <label className="flex flex-col gap-1.5">
              <span className="text-[11px] font-semibold tracking-wider text-stone-400 uppercase">
                Contraseña actual
              </span>
              <input
                type="password"
                value={currentPassword}
                onChange={(event) => setCurrentPassword(event.target.value)}
                autoComplete="current-password"
                autoFocus
                maxLength={256}
                placeholder="Tu contraseña actual"
                disabled={changingPassword}
                className={inputClass}
              />
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="text-[11px] font-semibold tracking-wider text-stone-400 uppercase">
                Nueva contraseña
              </span>
              <input
                type="password"
                value={newPassword}
                onChange={(event) => setNewPassword(event.target.value)}
                autoComplete="new-password"
                maxLength={256}
                placeholder="Mínimo 8 caracteres"
                disabled={changingPassword}
                className={inputClass}
              />
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="text-[11px] font-semibold tracking-wider text-stone-400 uppercase">
                Confirmar nueva contraseña
              </span>
              <input
                type="password"
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                autoComplete="new-password"
                maxLength={256}
                placeholder="Repite la nueva contraseña"
                disabled={changingPassword}
                className={inputClass}
              />
            </label>

            <FormError message={passwordError} />

            <div className="mt-1 flex gap-2">
              <button
                type="submit"
                disabled={changingPassword}
                className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-amber-500 px-3 py-2.5 text-xs font-semibold text-stone-950 transition hover:bg-amber-400 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {changingPassword && (
                  <LoaderCircle className="h-3.5 w-3.5 animate-spin" />
                )}
                {changingPassword ? "Actualizando..." : "Actualizar contraseña"}
              </button>
              <button
                type="button"
                disabled={changingPassword}
                onClick={closeChangePassword}
                className="rounded-xl border border-stone-800 bg-stone-900 px-3.5 py-2.5 text-xs font-medium text-stone-300 transition hover:border-stone-700 hover:text-stone-100 disabled:opacity-60"
              >
                Cancelar
              </button>
            </div>
          </form>
        </SettingsModal>
      )}

      {showBackupModal && (
        <SettingsModal
          title="Crear backup cifrado"
          icon={<Archive className="h-4 w-4" />}
          description="La contraseña del backup cifra tus cuentas y ajustes con Argon2id y XChaCha20-Poly1305. Necesitarás esta contraseña para restaurarlo."
          busy={dataAction !== null}
          onClose={closeBackupModal}
        >
          <form
            onSubmit={(event) => void handleCreateBackup(event)}
            className="flex flex-col gap-3"
          >
            <label className="flex flex-col gap-1.5">
              <span className="text-[11px] font-semibold tracking-wider text-stone-400 uppercase">
                Contraseña del backup
              </span>
              <input
                type="password"
                value={backupPassword}
                onChange={(event) => setBackupPassword(event.target.value)}
                autoComplete="new-password"
                autoFocus
                maxLength={256}
                placeholder="Mínimo 8 caracteres"
                disabled={dataAction !== null}
                className={inputClass}
              />
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="text-[11px] font-semibold tracking-wider text-stone-400 uppercase">
                Confirmar contraseña del backup
              </span>
              <input
                type="password"
                value={backupConfirm}
                onChange={(event) => setBackupConfirm(event.target.value)}
                autoComplete="new-password"
                maxLength={256}
                placeholder="Repite la contraseña del backup"
                disabled={dataAction !== null}
                className={inputClass}
              />
            </label>

            <FormError message={backupError} />

            <div className="mt-1 flex gap-2">
              <button
                type="submit"
                disabled={dataAction !== null}
                className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-amber-500 px-3 py-2.5 text-xs font-semibold text-stone-950 transition hover:bg-amber-400 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {dataAction === "backup" && (
                  <LoaderCircle className="h-3.5 w-3.5 animate-spin" />
                )}
                {dataAction === "backup" ? "Creando backup..." : "Crear backup"}
              </button>
              <button
                type="button"
                disabled={dataAction !== null}
                onClick={closeBackupModal}
                className="rounded-xl border border-stone-800 bg-stone-900 px-3.5 py-2.5 text-xs font-medium text-stone-300 transition hover:border-stone-700 hover:text-stone-100 disabled:opacity-60"
              >
                Cancelar
              </button>
            </div>
          </form>
        </SettingsModal>
      )}

      {pendingImport && (
        <SettingsModal
          title="Restaurar backup"
          icon={<Upload className="h-4 w-4" />}
          description="Backup cifrado detectado. Ingresa la contraseña del backup para restaurar sus cuentas y ajustes."
          busy={dataAction !== null}
          onClose={handleCancelPendingImport}
        >
          <form
            onSubmit={(event) => void handleRestoreBackup(event)}
            className="flex flex-col gap-3"
          >
            <label className="flex flex-col gap-1.5">
              <span className="text-[11px] font-semibold tracking-wider text-stone-400 uppercase">
                Contraseña del backup
              </span>
              <input
                type="password"
                value={importPassword}
                onChange={(event) => setImportPassword(event.target.value)}
                autoComplete="off"
                autoFocus
                maxLength={256}
                placeholder="Contraseña del backup"
                disabled={dataAction !== null}
                className={inputClass}
              />
            </label>

            <FormError message={importError} />

            <div className="mt-1 flex gap-2">
              <button
                type="submit"
                disabled={dataAction !== null}
                className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-amber-500 px-3 py-2.5 text-xs font-semibold text-stone-950 transition hover:bg-amber-400 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {dataAction === "import" && (
                  <LoaderCircle className="h-3.5 w-3.5 animate-spin" />
                )}
                {dataAction === "import"
                  ? "Restaurando..."
                  : "Restaurar backup"}
              </button>
              <button
                type="button"
                disabled={dataAction !== null}
                onClick={handleCancelPendingImport}
                className="rounded-xl border border-stone-800 bg-stone-900 px-3.5 py-2.5 text-xs font-medium text-stone-300 transition hover:border-stone-700 hover:text-stone-100 disabled:opacity-60"
              >
                Cancelar
              </button>
            </div>
          </form>
        </SettingsModal>
      )}
    </div>
  );
};

export default SettingsScreen;
