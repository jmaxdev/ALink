import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  EllipsisVertical,
  Eye,
  EyeOff,
  LockKeyhole,
  PlusCircle,
  Settings,
  ShieldCheck,
} from "lucide-react";
import WindowControls from "./components/WindowControls";
import AddAccountScreen from "./screens/AddAccountScreen";
import CodesScreen from "./screens/CodesScreen";
import SettingsScreen from "./screens/SettingsScreen";
import VaultGateScreen from "./screens/VaultGateScreen";
import {
  addOtpAccount,
  changeMasterPassword,
  createBackup,
  deleteOtpAccount,
  exportAccounts,
  fetchOtpCodes,
  fetchSettings,
  fetchVaultStatus,
  importAccounts,
  inspectImportFile,
  lockVault,
  resetVault,
  saveSettings,
  setAutoLockSeconds,
  setRememberDevice,
  setupVault,
  subscribeOtpTicks,
  subscribeVaultLocked,
  touchVaultActivity,
  unlockVault,
  unlockVaultWithDevice,
  type AddAccountInput,
  type OtpSettings,
  type OtpViewItem,
  type ScreenRoute,
  type VaultStatus,
} from "./services/otpBridge";

const DEFAULT_SETTINGS: OtpSettings = {
  hide_codes: false,
  show_next_code: true,
  compact_mode: false,
};

const SCREEN_TITLES: Record<ScreenRoute, { title: string; subtitle: string }> =
  {
    codes: { title: "Alink", subtitle: "Autenticador TOTP" },
    add: { title: "Nueva cuenta", subtitle: "Key, ícono, color y nombre" },
    settings: { title: "Ajustes", subtitle: "Preferencias y bóveda" },
  };

function App() {
  const [screen, setScreen] = useState<ScreenRoute>("codes");
  const [items, setItems] = useState<OtpViewItem[]>([]);
  const [settings, setSettings] = useState<OtpSettings>(DEFAULT_SETTINGS);
  const [vaultStatus, setVaultStatus] = useState<VaultStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [initError, setInitError] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const lastActivityPingRef = useRef(0);

  const isUnlocked = Boolean(
    vaultStatus && vaultStatus.initialized && !vaultStatus.locked,
  );

  const loadUnlockedData = useCallback(async () => {
    const [initialItems, initialSettings] = await Promise.all([
      fetchOtpCodes(),
      fetchSettings(),
    ]);
    setItems(initialItems);
    setSettings(initialSettings);
  }, []);

  useEffect(() => {
    let active = true;
    let unlistenTicks: (() => void) | undefined;
    let unlistenLocked: (() => void) | undefined;

    const init = async () => {
      try {
        const status = await fetchVaultStatus();
        if (!active) {
          return;
        }
        setVaultStatus(status);

        if (status.initialized && !status.locked) {
          await loadUnlockedData();
        }
      } catch (err) {
        if (active) {
          setInitError(
            typeof err === "string"
              ? err
              : "No se pudo inicializar el estado de la bóveda",
          );
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }

      if (!active) {
        return;
      }

      unlistenTicks = await subscribeOtpTicks((tickItems) => {
        if (active) {
          setItems(tickItems);
        }
      });

      unlistenLocked = await subscribeVaultLocked((lockedStatus) => {
        if (active) {
          setVaultStatus(lockedStatus);
          setItems([]);
          setSettings(DEFAULT_SETTINGS);
          setMenuOpen(false);
          setScreen("codes");
        }
      });
    };

    void init();

    return () => {
      active = false;
      if (unlistenTicks) {
        unlistenTicks();
      }
      if (unlistenLocked) {
        unlistenLocked();
      }
    };
  }, [loadUnlockedData]);

  useEffect(() => {
    if (!isUnlocked) {
      return;
    }

    const pingActivity = () => {
      const now = Date.now();
      if (now - lastActivityPingRef.current < 5000) {
        return;
      }
      lastActivityPingRef.current = now;
      void touchVaultActivity().catch(() => {});
    };

    window.addEventListener("pointerdown", pingActivity, { passive: true });
    window.addEventListener("keydown", pingActivity, { passive: true });
    window.addEventListener("focus", pingActivity, { passive: true });

    return () => {
      window.removeEventListener("pointerdown", pingActivity);
      window.removeEventListener("keydown", pingActivity);
      window.removeEventListener("focus", pingActivity);
    };
  }, [isUnlocked]);

  useEffect(() => {
    if (!menuOpen) {
      return;
    }

    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    };

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMenuOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [menuOpen]);

  const navigateTo = (target: ScreenRoute) => {
    setScreen(target);
    setMenuOpen(false);
  };

  const applyUnlockedStatus = async (nextStatus: VaultStatus) => {
    setVaultStatus(nextStatus);
    if (nextStatus.initialized && !nextStatus.locked) {
      await loadUnlockedData();
    }
  };

  const handleSetupVault = async (
    password: string,
    rememberDevice: boolean,
  ) => {
    const nextStatus = await setupVault(password, rememberDevice);
    await applyUnlockedStatus(nextStatus);
  };

  const handleUnlockVault = async (
    password: string,
    rememberDevice: boolean,
  ) => {
    const nextStatus = await unlockVault(password, rememberDevice);
    await applyUnlockedStatus(nextStatus);
  };

  const handleUnlockWithDevice = async () => {
    const nextStatus = await unlockVaultWithDevice();
    await applyUnlockedStatus(nextStatus);
  };

  const handleLockNow = async () => {
    setMenuOpen(false);
    const nextStatus = await lockVault();
    setVaultStatus(nextStatus);
    setItems([]);
    setSettings(DEFAULT_SETTINGS);
    setScreen("codes");
  };

  const handleResetVault = async () => {
    setMenuOpen(false);
    const nextStatus = await resetVault();
    setVaultStatus(nextStatus);
    setItems([]);
    setSettings(DEFAULT_SETTINGS);
    setScreen("codes");
  };

  const handleSetRememberDevice = async (enabled: boolean) => {
    const nextStatus = await setRememberDevice(enabled);
    setVaultStatus(nextStatus);
  };

  const handleSetAutoLockSeconds = async (seconds: number) => {
    const nextStatus = await setAutoLockSeconds(seconds);
    setVaultStatus(nextStatus);
  };

  const handleAddAccount = async (input: AddAccountInput) => {
    await addOtpAccount(input);
    const updated = await fetchOtpCodes();
    setItems(updated);
    navigateTo("codes");
  };

  const handleDelete = async (id: string) => {
    await deleteOtpAccount(id);
    const updated = await fetchOtpCodes();
    setItems(updated);
  };

  const handleUpdateSettings = async (next: OtpSettings) => {
    setSettings(next);
    const saved = await saveSettings(next);
    setSettings(saved);
  };

  const handleImportAccounts = async (
    path: string,
    password: string | null,
  ) => {
    const result = await importAccounts(path, password);
    await loadUnlockedData();
    return result;
  };

  const headerInfo = !vaultStatus
    ? SCREEN_TITLES.codes
    : !vaultStatus.initialized
      ? { title: "Alink", subtitle: "Configurar bóveda" }
      : vaultStatus.locked
        ? { title: "Alink", subtitle: "Bóveda bloqueada" }
        : SCREEN_TITLES[screen];

  return (
    <div className="flex h-screen w-full flex-col overflow-hidden bg-stone-950 text-stone-100">
      <header
        data-tauri-drag-region
        className="relative z-30 flex shrink-0 items-center justify-between border-b border-stone-800/80 bg-stone-950/95 px-4 py-3 backdrop-blur select-none"
      >
        <div data-tauri-drag-region className="flex min-w-0 items-center gap-3">
          {isUnlocked && screen !== "codes" ? (
            <button
              type="button"
              onClick={() => navigateTo("codes")}
              title="Volver a códigos"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-stone-800 bg-stone-900 text-stone-300 transition hover:border-amber-500/40 hover:text-amber-300"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
          ) : (
            <div
              data-tauri-drag-region
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-500/15 text-amber-400"
            >
              <ShieldCheck className="h-5 w-5" />
            </div>
          )}
          <div data-tauri-drag-region className="min-w-0">
            <h1
              data-tauri-drag-region
              className="truncate text-sm font-bold tracking-tight text-stone-100"
            >
              {headerInfo.title}
            </h1>
            <p
              data-tauri-drag-region
              className="truncate text-[11px] text-stone-400"
            >
              {headerInfo.subtitle}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {isUnlocked && (
            <div ref={menuRef} className="relative">
              <button
                type="button"
                onClick={() => setMenuOpen((prev) => !prev)}
                aria-expanded={menuOpen}
                aria-haspopup="menu"
                title="Menú"
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-stone-800 bg-stone-900 text-stone-300 transition hover:border-amber-500/40 hover:text-amber-300"
              >
                <EllipsisVertical className="h-4 w-4" />
              </button>

              {menuOpen && (
                <div
                  role="menu"
                  className="absolute top-11 right-0 z-50 w-52 rounded-2xl border border-stone-800 bg-stone-900/95 p-1.5 shadow-2xl backdrop-blur"
                >
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => navigateTo("codes")}
                    className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-medium transition ${
                      screen === "codes"
                        ? "bg-amber-500/15 text-amber-300"
                        : "text-stone-200 hover:bg-stone-800/80"
                    }`}
                  >
                    <ShieldCheck className="h-4 w-4" />
                    <span>Códigos</span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => navigateTo("add")}
                    className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-medium transition ${
                      screen === "add"
                        ? "bg-amber-500/15 text-amber-300"
                        : "text-stone-200 hover:bg-stone-800/80"
                    }`}
                  >
                    <PlusCircle className="h-4 w-4" />
                    <span>Agregar cuenta</span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => navigateTo("settings")}
                    className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-medium transition ${
                      screen === "settings"
                        ? "bg-amber-500/15 text-amber-300"
                        : "text-stone-200 hover:bg-stone-800/80"
                    }`}
                  >
                    <Settings className="h-4 w-4" />
                    <span>Ajustes</span>
                  </button>

                  <div className="my-1.5 h-px bg-stone-800" />

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      void handleUpdateSettings({
                        ...settings,
                        hide_codes: !settings.hide_codes,
                      });
                      setMenuOpen(false);
                    }}
                    className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-medium text-stone-200 transition hover:bg-stone-800/80"
                  >
                    {settings.hide_codes ? (
                      <>
                        <Eye className="h-4 w-4 text-amber-400" />
                        <span>Mostrar códigos</span>
                      </>
                    ) : (
                      <>
                        <EyeOff className="h-4 w-4 text-stone-400" />
                        <span>Ocultar códigos</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => void handleLockNow()}
                    className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-medium text-rose-300 transition hover:bg-rose-500/10"
                  >
                    <LockKeyhole className="h-4 w-4" />
                    <span>Bloquear bóveda</span>
                  </button>
                </div>
              )}
            </div>
          )}

          <WindowControls />
        </div>
      </header>

      <main className="flex flex-1 flex-col overflow-y-auto">
        {loading ? (
          <div className="flex flex-1 items-center justify-center p-6">
            <div className="flex flex-col items-center gap-3 text-stone-400">
              <div className="h-8 w-8 animate-spin rounded-full border-2 border-stone-700 border-t-amber-500" />
              <span className="text-xs font-medium tracking-wide">
                Sincronizando con Rust...
              </span>
            </div>
          </div>
        ) : initError || !vaultStatus ? (
          <div className="flex flex-1 items-center justify-center p-6">
            <div
              role="alert"
              className="max-w-sm rounded-2xl border border-rose-500/30 bg-rose-500/10 p-4 text-center text-xs text-rose-200"
            >
              {initError ?? "No se pudo consultar el estado de la bóveda"}
            </div>
          </div>
        ) : !vaultStatus.initialized || vaultStatus.locked ? (
          <VaultGateScreen
            mode={vaultStatus.initialized ? "locked" : "setup"}
            status={vaultStatus}
            onSetup={handleSetupVault}
            onUnlock={handleUnlockVault}
            onUnlockWithDevice={handleUnlockWithDevice}
            onResetVault={handleResetVault}
          />
        ) : (
          <>
            {screen === "codes" && (
              <CodesScreen
                items={items}
                settings={settings}
                loading={false}
                onNavigate={navigateTo}
                onDelete={handleDelete}
              />
            )}

            {screen === "add" && (
              <AddAccountScreen onAddAccount={handleAddAccount} />
            )}

            {screen === "settings" && (
              <SettingsScreen
                settings={settings}
                accountCount={items.length}
                vaultStatus={vaultStatus}
                onUpdateSettings={handleUpdateSettings}
                onExportAccounts={exportAccounts}
                onInspectImportFile={inspectImportFile}
                onImportAccounts={handleImportAccounts}
                onCreateBackup={createBackup}
                onSetRememberDevice={handleSetRememberDevice}
                onSetAutoLockSeconds={handleSetAutoLockSeconds}
                onLockNow={handleLockNow}
                onChangeMasterPassword={changeMasterPassword}
              />
            )}
          </>
        )}
      </main>
    </div>
  );
}

export default App;
