import { invoke } from "@tauri-apps/api/core";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";

export type OtpAlgorithm = "SHA1" | "SHA256" | "SHA512";

export type ScreenRoute = "codes" | "add" | "settings";

export interface OtpViewItem {
  id: string;
  issuer: string;
  name: string;
  icon: string;
  color: string;
  code: string;
  next_code: string;
  remaining_seconds: number;
  period: number;
  progress: number;
  algorithm: OtpAlgorithm;
  digits: number;
}

export interface OtpSettings {
  hide_codes: boolean;
  show_next_code: boolean;
  compact_mode: boolean;
}

export interface VaultStatus {
  initialized: boolean;
  locked: boolean;
  corrupted: boolean;
  remember_device: boolean;
  auto_lock_seconds: number;
  legacy_account_count: number;
}

export interface AddAccountInput {
  issuer?: string;
  name: string;
  secret: string;
  icon?: string;
  color?: string;
  algorithm?: OtpAlgorithm;
  digits?: number;
  period?: number;
}

export interface ImportPreview {
  kind: "export" | "backup";
  needs_password: boolean;
  account_count: number | null;
}

export interface ImportResult {
  imported: number;
  skipped: number;
  total: number;
}

export const fetchVaultStatus = () => invoke<VaultStatus>("get_vault_status");

export const setupVault = (password: string, rememberDevice: boolean) =>
  invoke<VaultStatus>("setup_vault", { password, rememberDevice });

export const unlockVault = (password: string, rememberDevice: boolean) =>
  invoke<VaultStatus>("unlock_vault", { password, rememberDevice });

export const unlockVaultWithDevice = () =>
  invoke<VaultStatus>("unlock_vault_with_device");

export const lockVault = () => invoke<VaultStatus>("lock_vault");

export const resetVault = () => invoke<VaultStatus>("reset_vault");

export const setRememberDevice = (enabled: boolean) =>
  invoke<VaultStatus>("set_remember_device", { enabled });

export const setAutoLockSeconds = (seconds: number) =>
  invoke<VaultStatus>("set_auto_lock_seconds", { seconds });

export const changeMasterPassword = (
  currentPassword: string,
  newPassword: string,
) =>
  invoke<void>("change_master_password", { currentPassword, newPassword });

export const touchVaultActivity = () => invoke<void>("vault_activity");

export const fetchOtpCodes = () => invoke<OtpViewItem[]>("get_otp_codes");

export const addOtpAccount = (input: AddAccountInput) =>
  invoke<OtpViewItem>("add_otp_account", { input });

export const deleteOtpAccount = (id: string) =>
  invoke<void>("delete_otp_account", { id });

export const fetchSettings = () => invoke<OtpSettings>("get_settings");

export const saveSettings = (settings: OtpSettings) =>
  invoke<OtpSettings>("update_settings", { settings });

export const exportAccounts = (path: string) =>
  invoke<number>("export_accounts", { path });

export const inspectImportFile = (path: string) =>
  invoke<ImportPreview>("inspect_import_file", { path });

export const importAccounts = (path: string, password: string | null) =>
  invoke<ImportResult>("import_accounts", { path, password });

export const createBackup = (path: string, password: string) =>
  invoke<number>("create_backup", { path, password });

export const subscribeOtpTicks = (
  handler: (items: OtpViewItem[]) => void,
): Promise<UnlistenFn> =>
  listen<OtpViewItem[]>("otp:tick", (event) => handler(event.payload));

export const subscribeVaultLocked = (
  handler: (status: VaultStatus) => void,
): Promise<UnlistenFn> =>
  listen<VaultStatus>("vault:locked", (event) => handler(event.payload));
