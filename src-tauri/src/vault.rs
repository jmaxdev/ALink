use crate::otp::{
    AddAccountInput, OtpAccount, OtpSettings, OtpViewItem, compute_view_items,
    create_account, current_unix_timestamp,
};
use argon2::{Algorithm, Argon2, Params, Version};
use base64::{Engine as _, engine::general_purpose::STANDARD};
use chacha20poly1305::{
    Key, XChaCha20Poly1305, XNonce,
    aead::{Aead, KeyInit, Payload},
};
use rand::{RngCore, rngs::OsRng};
use serde::{Deserialize, Serialize};
use std::fs;
use std::io::Write;
use std::path::{Path, PathBuf};
use std::time::Instant;
use zeroize::Zeroizing;

const VAULT_VERSION: u32 = 1;
const VAULT_FILE: &str = "vault.json";
const LEGACY_ACCOUNTS_FILE: &str = "accounts.json";
const LEGACY_SETTINGS_FILE: &str = "settings.json";
const KDF_ALGORITHM: &str = "argon2id";
const KDF_MEMORY_KIB: u32 = 19_456;
const KDF_ITERATIONS: u32 = 2;
const KDF_PARALLELISM: u32 = 1;
const SALT_LEN: usize = 16;
const NONCE_LEN: usize = 24;
const KEY_LEN: usize = 32;
const VAULT_KEY_AAD: &[u8] = b"alink:vault-key:v1";
const VAULT_PAYLOAD_AAD: &[u8] = b"alink:vault-payload:v1";
const EXPORT_FORMAT: &str = "alink-export";
const BACKUP_FORMAT: &str = "alink-backup";
const DATA_FILE_VERSION: u32 = 1;
const BACKUP_PAYLOAD_AAD: &[u8] = b"alink:backup-payload:v1";
const MAX_IMPORT_FILE_BYTES: u64 = 10 * 1024 * 1024;
const KEYRING_SERVICE: &str = "com.jmaxdev.alink";
const KEYRING_ACCOUNT: &str = "vault-key";
pub const DEFAULT_AUTO_LOCK_SECONDS: u64 = 60;
pub const AUTO_LOCK_OPTIONS: [u64; 5] = [30, 60, 120, 300, 900];
const MIN_PASSWORD_LEN: usize = 8;
const MAX_PASSWORD_LEN: usize = 256;

#[derive(Debug, Clone, Serialize)]
pub struct VaultStatus {
    pub initialized: bool,
    pub locked: bool,
    pub corrupted: bool,
    pub remember_device: bool,
    pub auto_lock_seconds: u64,
    pub legacy_account_count: usize,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
struct KdfParams {
    algorithm: String,
    salt: String,
    memory_kib: u32,
    iterations: u32,
    parallelism: u32,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
struct EncryptedBlob {
    nonce: String,
    ciphertext: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
struct VaultFile {
    version: u32,
    kdf: KdfParams,
    password_slot: EncryptedBlob,
    payload: EncryptedBlob,
    #[serde(default)]
    remember_device: bool,
    #[serde(default = "default_auto_lock_seconds")]
    auto_lock_seconds: u64,
}

fn default_auto_lock_seconds() -> u64 {
    DEFAULT_AUTO_LOCK_SECONDS
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
struct VaultPayload {
    #[serde(default)]
    accounts: Vec<OtpAccount>,
    #[serde(default)]
    settings: OtpSettings,
}

#[derive(Serialize)]
struct VaultPayloadRef<'a> {
    accounts: &'a [OtpAccount],
    settings: &'a OtpSettings,
}

#[derive(Debug, Serialize, Deserialize)]
struct ExportFile {
    format: String,
    version: u32,
    exported_at: u64,
    accounts: Vec<OtpAccount>,
}

#[derive(Debug, Serialize, Deserialize)]
struct BackupFile {
    format: String,
    version: u32,
    created_at: u64,
    kdf: KdfParams,
    payload: EncryptedBlob,
}

enum ParsedImportFile {
    Export(ExportFile),
    Backup(BackupFile),
}

#[derive(Debug, Serialize)]
pub struct ImportPreview {
    pub kind: String,
    pub needs_password: bool,
    pub account_count: Option<usize>,
}

#[derive(Debug, Serialize)]
pub struct ImportResult {
    pub imported: usize,
    pub skipped: usize,
    pub total: usize,
}

struct UnlockedVault {
    key: Zeroizing<[u8; KEY_LEN]>,
    accounts: Vec<OtpAccount>,
    settings: OtpSettings,
}

pub struct VaultState {
    data_dir: PathBuf,
    file: Option<VaultFile>,
    corrupted: bool,
    unlocked: Option<UnlockedVault>,
    legacy_account_count: usize,
    last_activity: Instant,
}

fn locked_error() -> String {
    "La bóveda está bloqueada".to_string()
}

fn random_bytes<const N: usize>() -> [u8; N] {
    let mut bytes = [0u8; N];
    let mut rng = OsRng;
    rng.fill_bytes(&mut bytes);
    bytes
}

fn b64_decode(value: &str) -> Result<Vec<u8>, String> {
    STANDARD
        .decode(value)
        .map_err(|_| "La bóveda contiene datos con formato inválido".to_string())
}

fn validate_kdf(kdf: &KdfParams) -> Result<Vec<u8>, String> {
    if kdf.algorithm != KDF_ALGORITHM {
        return Err("Algoritmo de derivación de clave no soportado".to_string());
    }
    if !(8_192..=1_048_576).contains(&kdf.memory_kib)
        || !(1..=10).contains(&kdf.iterations)
        || !(1..=16).contains(&kdf.parallelism)
    {
        return Err("Parámetros de derivación de clave no válidos".to_string());
    }
    let salt = b64_decode(&kdf.salt)?;
    if salt.len() < 8 || salt.len() > 64 {
        return Err("Sal de la bóveda no válida".to_string());
    }
    Ok(salt)
}

fn derive_key(password: &str, kdf: &KdfParams) -> Result<Zeroizing<[u8; KEY_LEN]>, String> {
    let salt = validate_kdf(kdf)?;
    let params = Params::new(
        kdf.memory_kib,
        kdf.iterations,
        kdf.parallelism,
        Some(KEY_LEN),
    )
    .map_err(|_| "Parámetros de derivación de clave no válidos".to_string())?;
    let argon2 = Argon2::new(Algorithm::Argon2id, Version::V0x13, params);
    let mut key = Zeroizing::new([0u8; KEY_LEN]);
    argon2
        .hash_password_into(password.as_bytes(), &salt, key.as_mut())
        .map_err(|_| "No se pudo derivar la clave maestra".to_string())?;
    Ok(key)
}

fn encrypt_blob(
    key: &[u8; KEY_LEN],
    plaintext: &[u8],
    aad: &[u8],
) -> Result<EncryptedBlob, String> {
    let cipher = XChaCha20Poly1305::new(Key::from_slice(key));
    let nonce_bytes = random_bytes::<NONCE_LEN>();
    let nonce = XNonce::from_slice(&nonce_bytes);
    let ciphertext = cipher
        .encrypt(nonce, Payload { msg: plaintext, aad })
        .map_err(|_| "No se pudo cifrar la bóveda".to_string())?;
    Ok(EncryptedBlob {
        nonce: STANDARD.encode(nonce_bytes),
        ciphertext: STANDARD.encode(ciphertext),
    })
}

fn decrypt_blob(
    key: &[u8; KEY_LEN],
    blob: &EncryptedBlob,
    aad: &[u8],
    auth_error: &str,
) -> Result<Zeroizing<Vec<u8>>, String> {
    let nonce_bytes = b64_decode(&blob.nonce)
        .map_err(|_| "La bóveda contiene un nonce inválido".to_string())?;
    if nonce_bytes.len() != NONCE_LEN {
        return Err("La bóveda contiene un nonce inválido".to_string());
    }
    let ciphertext = b64_decode(&blob.ciphertext)
        .map_err(|_| "La bóveda contiene datos cifrados inválidos".to_string())?;
    let cipher = XChaCha20Poly1305::new(Key::from_slice(key));
    let plaintext = cipher
        .decrypt(
            XNonce::from_slice(&nonce_bytes),
            Payload {
                msg: &ciphertext,
                aad,
            },
        )
        .map_err(|_| auth_error.to_string())?;
    Ok(Zeroizing::new(plaintext))
}

fn wrap_vault_key(
    password: &str,
    vault_key: &[u8; KEY_LEN],
    kdf: &KdfParams,
) -> Result<EncryptedBlob, String> {
    let kek = derive_key(password, kdf)?;
    encrypt_blob(&kek, vault_key, VAULT_KEY_AAD)
}

fn unwrap_vault_key(password: &str, file: &VaultFile) -> Result<Zeroizing<[u8; KEY_LEN]>, String> {
    let kek = derive_key(password, &file.kdf)?;
    let raw = decrypt_blob(&kek, &file.password_slot, VAULT_KEY_AAD, "Contraseña maestra incorrecta")?;
    if raw.len() != KEY_LEN {
        return Err("La bóveda contiene una clave inválida".to_string());
    }
    let mut key = [0u8; KEY_LEN];
    key.copy_from_slice(&raw);
    Ok(Zeroizing::new(key))
}

fn new_kdf() -> KdfParams {
    let salt = random_bytes::<SALT_LEN>();
    KdfParams {
        algorithm: KDF_ALGORITHM.to_string(),
        salt: STANDARD.encode(salt),
        memory_kib: KDF_MEMORY_KIB,
        iterations: KDF_ITERATIONS,
        parallelism: KDF_PARALLELISM,
    }
}

fn encrypt_payload(
    key: &[u8; KEY_LEN],
    payload: &VaultPayloadRef<'_>,
) -> Result<EncryptedBlob, String> {
    let json = Zeroizing::new(
        serde_json::to_string(payload)
            .map_err(|e| format!("No se pudo serializar la bóveda: {e}"))?,
    );
    encrypt_blob(key, json.as_bytes(), VAULT_PAYLOAD_AAD)
}

fn decrypt_payload(key: &[u8; KEY_LEN], file: &VaultFile) -> Result<VaultPayload, String> {
    let plaintext = decrypt_blob(
        key,
        &file.payload,
        VAULT_PAYLOAD_AAD,
        "No se pudieron descifrar los datos de la bóveda",
    )?;
    serde_json::from_slice(&plaintext)
        .map_err(|_| "Los datos de la bóveda están dañados o no son compatibles".to_string())
}

fn keyring_entry() -> Result<keyring::Entry, String> {
    keyring::Entry::new(KEYRING_SERVICE, KEYRING_ACCOUNT)
        .map_err(|_| "No se pudo abrir el Administrador de credenciales de Windows".to_string())
}

fn store_device_key(key: &[u8; KEY_LEN]) -> Result<(), String> {
    let entry = keyring_entry()?;
    entry
        .set_secret(key)
        .map_err(|_| "No se pudo guardar la clave en el Administrador de credenciales de Windows".to_string())
}

fn load_device_key() -> Result<Zeroizing<Vec<u8>>, String> {
    let entry = keyring_entry()?;
    let secret = entry.get_secret().map_err(|_| {
        "No se encontró la clave en el Administrador de credenciales de Windows".to_string()
    })?;
    Ok(Zeroizing::new(secret))
}

fn delete_device_key() -> Result<(), String> {
    let entry = keyring_entry()?;
    match entry.delete_credential() {
        Ok(()) | Err(keyring::Error::NoEntry) => Ok(()),
        Err(_) => Err(
            "No se pudo eliminar la clave del Administrador de credenciales de Windows".to_string(),
        ),
    }
}

fn validate_password(password: &str) -> Result<(), String> {
    let len = password.chars().count();
    if len < MIN_PASSWORD_LEN {
        return Err(format!(
            "La contraseña maestra debe tener al menos {MIN_PASSWORD_LEN} caracteres"
        ));
    }
    if len > MAX_PASSWORD_LEN {
        return Err(format!(
            "La contraseña maestra no puede superar los {MAX_PASSWORD_LEN} caracteres"
        ));
    }
    Ok(())
}

fn validate_backup_password(password: &str) -> Result<(), String> {
    let len = password.chars().count();
    if len < MIN_PASSWORD_LEN {
        return Err(format!(
            "La contraseña del backup debe tener al menos {MIN_PASSWORD_LEN} caracteres"
        ));
    }
    if len > MAX_PASSWORD_LEN {
        return Err(format!(
            "La contraseña del backup no puede superar los {MAX_PASSWORD_LEN} caracteres"
        ));
    }
    Ok(())
}

fn read_import_file(path: &str) -> Result<Zeroizing<String>, String> {
    let metadata =
        fs::metadata(path).map_err(|e| format!("No se pudo leer el archivo: {e}"))?;
    if !metadata.is_file() {
        return Err("La ruta seleccionada no es un archivo".to_string());
    }
    if metadata.len() > MAX_IMPORT_FILE_BYTES {
        return Err("El archivo es demasiado grande para importarlo".to_string());
    }
    let content =
        fs::read_to_string(path).map_err(|e| format!("No se pudo leer el archivo: {e}"))?;
    Ok(Zeroizing::new(content))
}

fn write_data_file(path: &str, content: &str) -> Result<(), String> {
    fs::write(path, content.as_bytes())
        .map_err(|e| format!("No se pudo escribir el archivo: {e}"))
}

fn parse_import_file(content: &str) -> Result<ParsedImportFile, String> {
    #[derive(Deserialize)]
    struct FileHeader {
        format: String,
        version: u32,
    }

    let header: FileHeader = serde_json::from_str(content)
        .map_err(|_| "El archivo no es una exportación o backup válido de Alink".to_string())?;
    if header.version != DATA_FILE_VERSION {
        return Err("La versión del archivo no es compatible".to_string());
    }
    match header.format.as_str() {
        EXPORT_FORMAT => serde_json::from_str(content)
            .map(ParsedImportFile::Export)
            .map_err(|_| "El archivo de exportación contiene datos inválidos".to_string()),
        BACKUP_FORMAT => serde_json::from_str(content)
            .map(ParsedImportFile::Backup)
            .map_err(|_| "El archivo de backup contiene datos inválidos".to_string()),
        _ => Err("El archivo no es una exportación o backup válido de Alink".to_string()),
    }
}

fn decrypt_backup(backup: &BackupFile, password: &str) -> Result<VaultPayload, String> {
    let key = derive_key(password, &backup.kdf)?;
    let plaintext = decrypt_blob(
        &key,
        &backup.payload,
        BACKUP_PAYLOAD_AAD,
        "Contraseña del backup incorrecta",
    )?;
    serde_json::from_slice(&plaintext)
        .map_err(|_| "El contenido del backup está dañado".to_string())
}

fn account_matches(left: &OtpAccount, right: &OtpAccount) -> bool {
    left.secret == right.secret
        && left.issuer == right.issuer
        && left.name == right.name
        && left.algorithm == right.algorithm
        && left.digits == right.digits
        && left.period == right.period
}

fn read_vault_file(path: &Path) -> Result<Option<VaultFile>, String> {
    match fs::read_to_string(path) {
        Ok(content) => match serde_json::from_str::<VaultFile>(&content) {
            Ok(file) if file.version == VAULT_VERSION => Ok(Some(file)),
            _ => Err("El archivo de la bóveda está dañado o es incompatible".to_string()),
        },
        Err(err) if err.kind() == std::io::ErrorKind::NotFound => Ok(None),
        Err(err) => Err(format!("No se pudo leer la bóveda: {err}")),
    }
}

fn write_atomic(path: &Path, content: &str) -> Result<(), String> {
    let file_name = path
        .file_name()
        .and_then(|name| name.to_str())
        .unwrap_or(VAULT_FILE);
    let tmp_path = path.with_file_name(format!("{file_name}.tmp"));
    fs::write(&tmp_path, content).map_err(|e| format!("No se pudo escribir la bóveda: {e}"))?;
    #[cfg(unix)]
    {
        use std::os::unix::fs::PermissionsExt;
        let _ = fs::set_permissions(&tmp_path, fs::Permissions::from_mode(0o600));
    }
    fs::rename(&tmp_path, path).map_err(|e| {
        let _ = fs::remove_file(&tmp_path);
        format!("No se pudo guardar la bóveda: {e}")
    })
}

fn read_legacy_accounts(data_dir: &Path) -> Vec<OtpAccount> {
    fs::read_to_string(data_dir.join(LEGACY_ACCOUNTS_FILE))
        .ok()
        .and_then(|content| serde_json::from_str(&content).ok())
        .unwrap_or_default()
}

fn read_legacy_settings(data_dir: &Path) -> OtpSettings {
    fs::read_to_string(data_dir.join(LEGACY_SETTINGS_FILE))
        .ok()
        .and_then(|content| serde_json::from_str(&content).ok())
        .unwrap_or_default()
}

fn shred_legacy_file(path: &Path) {
    if let Ok(metadata) = fs::metadata(path) {
        if metadata.is_file() {
            let len = metadata.len();
            if let Ok(mut file) = fs::OpenOptions::new().write(true).open(path) {
                let zeros = vec![0u8; (len as usize).min(65_536)];
                if !zeros.is_empty() {
                    let mut remaining = len;
                    while remaining > 0 {
                        let chunk = remaining.min(zeros.len() as u64) as usize;
                        if file.write_all(&zeros[..chunk]).is_err() {
                            break;
                        }
                        remaining -= chunk as u64;
                    }
                    let _ = file.sync_all();
                }
            }
        }
    }
    let _ = fs::remove_file(path);
}

impl VaultState {
    pub fn load(data_dir: PathBuf) -> Self {
        let _ = fs::create_dir_all(&data_dir);
        let vault_path = data_dir.join(VAULT_FILE);
        let (file, corrupted) = match read_vault_file(&vault_path) {
            Ok(file) => (file, false),
            Err(err) => {
                eprintln!("alink: {err}");
                (None, true)
            }
        };
        let legacy_account_count = if file.is_none() && !corrupted {
            read_legacy_accounts(&data_dir).len()
        } else {
            0
        };
        let mut state = Self {
            data_dir,
            file,
            corrupted,
            unlocked: None,
            legacy_account_count,
            last_activity: Instant::now(),
        };
        if state.file.as_ref().is_some_and(|f| f.remember_device) {
            let _ = state.unlock_with_device();
        }
        state
    }

    pub fn status(&self) -> VaultStatus {
        let initialized = self.file.is_some() || self.corrupted;
        let (remember_device, auto_lock_seconds) = self
            .file
            .as_ref()
            .map(|f| (f.remember_device, f.auto_lock_seconds))
            .unwrap_or((false, DEFAULT_AUTO_LOCK_SECONDS));
        VaultStatus {
            initialized,
            locked: self.unlocked.is_none(),
            corrupted: self.corrupted,
            remember_device,
            auto_lock_seconds,
            legacy_account_count: if initialized {
                0
            } else {
                self.legacy_account_count
            },
        }
    }

    fn file_or_error(&self) -> Result<VaultFile, String> {
        self.file.clone().ok_or_else(|| {
            if self.corrupted {
                "El archivo de la bóveda está dañado o es incompatible".to_string()
            } else {
                "La bóveda no está configurada".to_string()
            }
        })
    }

    fn save_file(&self) -> Result<(), String> {
        let file = self
            .file
            .as_ref()
            .ok_or_else(|| "La bóveda no está configurada".to_string())?;
        let serialized = serde_json::to_string_pretty(file)
            .map_err(|e| format!("No se pudo serializar la bóveda: {e}"))?;
        write_atomic(&self.data_dir.join(VAULT_FILE), &serialized)
    }

    fn save_payload(&mut self) -> Result<(), String> {
        let blob = {
            let unlocked = self.unlocked.as_ref().ok_or_else(locked_error)?;
            encrypt_payload(
                &unlocked.key,
                &VaultPayloadRef {
                    accounts: &unlocked.accounts,
                    settings: &unlocked.settings,
                },
            )?
        };
        let mut next_file = self
            .file
            .clone()
            .ok_or_else(|| "La bóveda no está configurada".to_string())?;
        next_file.payload = blob;
        let serialized = serde_json::to_string_pretty(&next_file)
            .map_err(|e| format!("No se pudo serializar la bóveda: {e}"))?;
        write_atomic(&self.data_dir.join(VAULT_FILE), &serialized)?;
        self.file = Some(next_file);
        Ok(())
    }

    pub fn setup_vault(
        &mut self,
        password: String,
        remember_device: bool,
    ) -> Result<VaultStatus, String> {
        if self.corrupted {
            return Err("El archivo de la bóveda está dañado o es incompatible".to_string());
        }
        if self.file.is_some() {
            return Err("La bóveda ya está configurada".to_string());
        }
        let password = Zeroizing::new(password);
        validate_password(&password)?;

        let legacy_accounts = read_legacy_accounts(&self.data_dir);
        let legacy_settings = read_legacy_settings(&self.data_dir);
        let vault_key = Zeroizing::new(random_bytes::<KEY_LEN>());
        let kdf = new_kdf();
        let password_slot = wrap_vault_key(&password, &vault_key, &kdf)?;
        let payload_blob = encrypt_payload(
            &vault_key,
            &VaultPayloadRef {
                accounts: &legacy_accounts,
                settings: &legacy_settings,
            },
        )?;

        let mut file = VaultFile {
            version: VAULT_VERSION,
            kdf,
            password_slot,
            payload: payload_blob,
            remember_device: false,
            auto_lock_seconds: DEFAULT_AUTO_LOCK_SECONDS,
        };
        let path = self.data_dir.join(VAULT_FILE);
        let serialized = serde_json::to_string_pretty(&file)
            .map_err(|e| format!("No se pudo serializar la bóveda: {e}"))?;
        write_atomic(&path, &serialized)?;

        if remember_device && store_device_key(&vault_key).is_ok() {
            file.remember_device = true;
            let with_remember = serde_json::to_string_pretty(&file)
                .map_err(|e| format!("No se pudo serializar la bóveda: {e}"))?;
            if write_atomic(&path, &with_remember).is_ok() {
                // Flag persisted together with the keyring entry.
            } else {
                let _ = delete_device_key();
                file.remember_device = false;
            }
        }

        self.file = Some(file);
        self.unlocked = Some(UnlockedVault {
            key: vault_key,
            accounts: legacy_accounts,
            settings: legacy_settings,
        });
        self.last_activity = Instant::now();
        self.legacy_account_count = 0;
        shred_legacy_file(&self.data_dir.join(LEGACY_ACCOUNTS_FILE));
        shred_legacy_file(&self.data_dir.join(LEGACY_SETTINGS_FILE));

        Ok(self.status())
    }

    pub fn unlock_vault(
        &mut self,
        password: String,
        remember_device: bool,
    ) -> Result<VaultStatus, String> {
        let password = Zeroizing::new(password);
        let file = self.file_or_error()?;
        let vault_key = unwrap_vault_key(&password, &file)?;
        let payload = decrypt_payload(&vault_key, &file)?;

        if remember_device {
            if store_device_key(&vault_key).is_ok() && !file.remember_device {
                if let Some(next) = self.file.as_mut() {
                    next.remember_device = true;
                }
                self.save_file()?;
            }
        } else if file.remember_device {
            let _ = delete_device_key();
            if let Some(next) = self.file.as_mut() {
                next.remember_device = false;
            }
            self.save_file()?;
        }

        self.unlocked = Some(UnlockedVault {
            key: vault_key,
            accounts: payload.accounts,
            settings: payload.settings,
        });
        self.last_activity = Instant::now();
        Ok(self.status())
    }

    pub fn unlock_with_device(&mut self) -> Result<VaultStatus, String> {
        let file = self.file_or_error()?;
        if !file.remember_device {
            return Err("El desbloqueo con este dispositivo no está activado".to_string());
        }

        let outcome = (|| -> Result<(Zeroizing<[u8; KEY_LEN]>, VaultPayload), String> {
            let secret = load_device_key()?;
            if secret.len() != KEY_LEN {
                return Err("La clave guardada en el dispositivo no es válida".to_string());
            }
            let mut key_bytes = [0u8; KEY_LEN];
            key_bytes.copy_from_slice(&secret);
            let vault_key = Zeroizing::new(key_bytes);
            let payload = decrypt_payload(&vault_key, &file)
                .map_err(|_| "La clave guardada en el dispositivo ya no es válida".to_string())?;
            Ok((vault_key, payload))
        })();

        match outcome {
            Ok((vault_key, payload)) => {
                self.unlocked = Some(UnlockedVault {
                    key: vault_key,
                    accounts: payload.accounts,
                    settings: payload.settings,
                });
                self.last_activity = Instant::now();
                Ok(self.status())
            }
            Err(err) => {
                let _ = delete_device_key();
                if let Some(next) = self.file.as_mut() {
                    next.remember_device = false;
                }
                let _ = self.save_file();
                Err(err)
            }
        }
    }

    pub fn lock(&mut self) {
        self.unlocked = None;
    }

    pub fn reset_vault(&mut self) -> Result<VaultStatus, String> {
        let _ = delete_device_key();
        let vault_path = self.data_dir.join(VAULT_FILE);
        shred_legacy_file(&vault_path);
        if vault_path.exists() {
            return Err("No se pudo eliminar el archivo de la bóveda".to_string());
        }
        let tmp_path = vault_path.with_file_name(format!("{VAULT_FILE}.tmp"));
        if tmp_path.exists() {
            let _ = fs::remove_file(&tmp_path);
        }
        self.file = None;
        self.corrupted = false;
        self.unlocked = None;
        self.legacy_account_count = read_legacy_accounts(&self.data_dir).len();
        self.last_activity = Instant::now();
        Ok(self.status())
    }

    pub fn auto_lock_due(&self) -> bool {
        if self.unlocked.is_none() {
            return false;
        }
        let seconds = self
            .file
            .as_ref()
            .map(|f| f.auto_lock_seconds)
            .unwrap_or(DEFAULT_AUTO_LOCK_SECONDS);
        seconds > 0 && self.last_activity.elapsed().as_secs() >= seconds
    }

    pub fn touch_activity(&mut self) {
        if self.unlocked.is_some() {
            self.last_activity = Instant::now();
        }
    }

    pub fn set_remember_device(&mut self, enabled: bool) -> Result<VaultStatus, String> {
        let vault_key = self
            .unlocked
            .as_ref()
            .ok_or_else(locked_error)?
            .key
            .clone();
        let file = self.file_or_error()?;
        if enabled {
            store_device_key(&vault_key)?;
            if !file.remember_device {
                if let Some(next) = self.file.as_mut() {
                    next.remember_device = true;
                }
                self.save_file()?;
            }
        } else if file.remember_device {
            delete_device_key()?;
            if let Some(next) = self.file.as_mut() {
                next.remember_device = false;
            }
            self.save_file()?;
        }
        self.last_activity = Instant::now();
        Ok(self.status())
    }

    pub fn set_auto_lock_seconds(&mut self, seconds: u64) -> Result<VaultStatus, String> {
        self.unlocked.as_ref().ok_or_else(locked_error)?;
        if !AUTO_LOCK_OPTIONS.contains(&seconds) {
            return Err("Tiempo de bloqueo automático no válido".to_string());
        }
        if let Some(next) = self.file.as_mut() {
            next.auto_lock_seconds = seconds;
        }
        self.save_file()?;
        self.last_activity = Instant::now();
        Ok(self.status())
    }

    pub fn change_master_password(
        &mut self,
        current_password: String,
        new_password: String,
    ) -> Result<(), String> {
        let unlocked_key = self
            .unlocked
            .as_ref()
            .ok_or_else(locked_error)?
            .key
            .clone();
        let current_password = Zeroizing::new(current_password);
        let new_password = Zeroizing::new(new_password);
        validate_password(&new_password)?;
        let file = self.file_or_error()?;
        let verified_key = unwrap_vault_key(&current_password, &file)
            .map_err(|_| "Contraseña actual incorrecta".to_string())?;
        if *verified_key != *unlocked_key {
            return Err("Contraseña actual incorrecta".to_string());
        }

        let kdf = new_kdf();
        let password_slot = wrap_vault_key(&new_password, &unlocked_key, &kdf)?;
        let mut next_file = file;
        next_file.kdf = kdf;
        next_file.password_slot = password_slot;
        let serialized = serde_json::to_string_pretty(&next_file)
            .map_err(|e| format!("No se pudo serializar la bóveda: {e}"))?;
        write_atomic(&self.data_dir.join(VAULT_FILE), &serialized)?;
        self.file = Some(next_file);
        self.last_activity = Instant::now();
        Ok(())
    }

    pub fn snapshot_accounts(&self) -> Result<Vec<OtpAccount>, String> {
        Ok(self
            .unlocked
            .as_ref()
            .ok_or_else(locked_error)?
            .accounts
            .clone())
    }

    pub fn view_items(&self, timestamp: u64) -> Result<Vec<OtpViewItem>, String> {
        let unlocked = self.unlocked.as_ref().ok_or_else(locked_error)?;
        Ok(compute_view_items(&unlocked.accounts, timestamp))
    }

    pub fn snapshot_settings(&self) -> Result<OtpSettings, String> {
        Ok(self
            .unlocked
            .as_ref()
            .ok_or_else(locked_error)?
            .settings
            .clone())
    }

    pub fn export_accounts(&mut self, path: &str) -> Result<usize, String> {
        let (count, json) = {
            let unlocked = self.unlocked.as_ref().ok_or_else(locked_error)?;
            let export = ExportFile {
                format: EXPORT_FORMAT.to_string(),
                version: DATA_FILE_VERSION,
                exported_at: current_unix_timestamp(),
                accounts: unlocked.accounts.clone(),
            };
            let json = Zeroizing::new(
                serde_json::to_string_pretty(&export)
                    .map_err(|e| format!("No se pudo serializar la exportación: {e}"))?,
            );
            (export.accounts.len(), json)
        };
        write_data_file(path, &json)?;
        self.last_activity = Instant::now();
        Ok(count)
    }

    pub fn create_backup(&mut self, path: &str, password: String) -> Result<usize, String> {
        let password = Zeroizing::new(password);
        validate_backup_password(&password)?;
        let (count, backup) = {
            let unlocked = self.unlocked.as_ref().ok_or_else(locked_error)?;
            let plaintext = Zeroizing::new(
                serde_json::to_string(&VaultPayloadRef {
                    accounts: &unlocked.accounts,
                    settings: &unlocked.settings,
                })
                .map_err(|e| format!("No se pudo serializar el backup: {e}"))?,
            );
            let kdf = new_kdf();
            let key = derive_key(&password, &kdf)?;
            let payload = encrypt_blob(&key, plaintext.as_bytes(), BACKUP_PAYLOAD_AAD)?;
            (
                unlocked.accounts.len(),
                BackupFile {
                    format: BACKUP_FORMAT.to_string(),
                    version: DATA_FILE_VERSION,
                    created_at: current_unix_timestamp(),
                    kdf,
                    payload,
                },
            )
        };
        let json = Zeroizing::new(
            serde_json::to_string_pretty(&backup)
                .map_err(|e| format!("No se pudo serializar el backup: {e}"))?,
        );
        write_data_file(path, &json)?;
        self.last_activity = Instant::now();
        Ok(count)
    }

    pub fn inspect_import_file(&self, path: &str) -> Result<ImportPreview, String> {
        let content = read_import_file(path)?;
        match parse_import_file(&content)? {
            ParsedImportFile::Export(export) => Ok(ImportPreview {
                kind: "export".to_string(),
                needs_password: false,
                account_count: Some(export.accounts.len()),
            }),
            ParsedImportFile::Backup(_) => Ok(ImportPreview {
                kind: "backup".to_string(),
                needs_password: true,
                account_count: None,
            }),
        }
    }

    pub fn import_accounts(
        &mut self,
        path: &str,
        password: Option<String>,
    ) -> Result<ImportResult, String> {
        let content = read_import_file(path)?;
        let parsed = parse_import_file(&content)?;
        let (source_accounts, source_settings) = match parsed {
            ParsedImportFile::Export(export) => (export.accounts, None),
            ParsedImportFile::Backup(backup) => {
                let password = password
                    .filter(|value| !value.is_empty())
                    .ok_or_else(|| "Ingresa la contraseña del backup".to_string())?;
                let password = Zeroizing::new(password);
                let payload = decrypt_backup(&backup, &password)?;
                (payload.accounts, Some(payload.settings))
            }
        };

        let mut candidates = Vec::with_capacity(source_accounts.len());
        for (index, account) in source_accounts.iter().enumerate() {
            let validated = create_account(AddAccountInput {
                issuer: Some(account.issuer.clone()),
                name: account.name.clone(),
                secret: account.secret.clone(),
                icon: Some(account.icon.clone()),
                color: Some(account.color.clone()),
                algorithm: Some(account.algorithm),
                digits: Some(account.digits),
                period: Some(account.period),
            })
            .map_err(|err| {
                format!("La cuenta {} del archivo no es válida: {err}", index + 1)
            })?;
            candidates.push(validated);
        }

        let (previous_accounts, previous_settings) = {
            let unlocked = self.unlocked.as_ref().ok_or_else(locked_error)?;
            (unlocked.accounts.clone(), unlocked.settings.clone())
        };
        let restore_settings = source_settings.is_some();
        let (imported, skipped) = {
            let unlocked = self.unlocked.as_mut().ok_or_else(locked_error)?;
            let mut imported = 0usize;
            let mut skipped = 0usize;
            for candidate in candidates {
                if unlocked
                    .accounts
                    .iter()
                    .any(|existing| account_matches(existing, &candidate))
                {
                    skipped += 1;
                } else {
                    unlocked.accounts.push(candidate);
                    imported += 1;
                }
            }
            if let Some(settings) = source_settings {
                unlocked.settings = settings;
            }
            (imported, skipped)
        };

        if imported > 0 || restore_settings {
            if let Err(err) = self.save_payload() {
                if let Some(unlocked) = self.unlocked.as_mut() {
                    unlocked.accounts = previous_accounts;
                    unlocked.settings = previous_settings;
                }
                return Err(err);
            }
            self.last_activity = Instant::now();
        }
        let total = self
            .unlocked
            .as_ref()
            .map(|unlocked| unlocked.accounts.len())
            .unwrap_or(0);
        Ok(ImportResult {
            imported,
            skipped,
            total,
        })
    }

    pub fn add_account(&mut self, account: OtpAccount) -> Result<Vec<OtpAccount>, String> {
        let snapshot = {
            let unlocked = self.unlocked.as_mut().ok_or_else(locked_error)?;
            unlocked.accounts.push(account);
            unlocked.accounts.clone()
        };
        self.save_payload()?;
        self.last_activity = Instant::now();
        Ok(snapshot)
    }

    pub fn delete_account(&mut self, id: &str) -> Result<Vec<OtpAccount>, String> {
        let snapshot = {
            let unlocked = self.unlocked.as_mut().ok_or_else(locked_error)?;
            let before = unlocked.accounts.len();
            unlocked.accounts.retain(|acc| acc.id != id);
            if unlocked.accounts.len() == before {
                return Err("Cuenta no encontrada".to_string());
            }
            unlocked.accounts.clone()
        };
        self.save_payload()?;
        self.last_activity = Instant::now();
        Ok(snapshot)
    }

    pub fn update_settings(&mut self, settings: OtpSettings) -> Result<OtpSettings, String> {
        {
            let unlocked = self.unlocked.as_mut().ok_or_else(locked_error)?;
            unlocked.settings = settings.clone();
        }
        self.save_payload()?;
        self.last_activity = Instant::now();
        Ok(settings)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::sync::atomic::{AtomicU64, Ordering};
    use std::time::{SystemTime, UNIX_EPOCH};

    static TEST_DIR_COUNTER: AtomicU64 = AtomicU64::new(1);

    fn temp_data_dir(label: &str) -> PathBuf {
        let ts = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .unwrap()
            .as_nanos();
        let seq = TEST_DIR_COUNTER.fetch_add(1, Ordering::Relaxed);
        let dir = std::env::temp_dir().join(format!("alink-vault-test-{label}-{ts}-{seq}"));
        fs::create_dir_all(&dir).unwrap();
        dir
    }

    #[test]
    fn blob_roundtrip_and_tamper_detection() {
        let key = random_bytes::<KEY_LEN>();
        let blob = encrypt_blob(&key, b"top-secret-payload", VAULT_PAYLOAD_AAD).unwrap();
        let decrypted = decrypt_blob(&key, &blob, VAULT_PAYLOAD_AAD, "auth").unwrap();
        assert_eq!(decrypted.as_slice(), b"top-secret-payload");

        assert!(decrypt_blob(&key, &blob, b"other-aad", "auth").is_err());

        let mut tampered = blob.clone();
        let mut bytes = STANDARD.decode(&tampered.ciphertext).unwrap();
        bytes[0] ^= 0x01;
        tampered.ciphertext = STANDARD.encode(bytes);
        assert!(decrypt_blob(&key, &tampered, VAULT_PAYLOAD_AAD, "auth").is_err());
    }

    #[test]
    fn corrupted_vault_blocks_setup_and_unlock() {
        let dir = temp_data_dir("corrupted");
        fs::write(dir.join(VAULT_FILE), "{ not valid vault json").unwrap();

        let mut state = VaultState::load(dir.clone());
        let status = state.status();
        assert!(status.initialized);
        assert!(status.locked);
        assert!(status.corrupted);
        assert_eq!(status.legacy_account_count, 0);
        assert!(state
            .setup_vault("master-password-123".to_string(), false)
            .unwrap_err()
            .contains("dañado"));
        assert!(state
            .unlock_vault("master-password-123".to_string(), false)
            .unwrap_err()
            .contains("dañado"));
        assert!(state.view_items(0).is_err());

        drop(state);
        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn setup_migrates_plaintext_and_persists_encrypted_vault() {
        let dir = temp_data_dir("setup");
        let legacy_account = create_account(AddAccountInput {
            issuer: Some("GitHub".to_string()),
            name: "dev@example.com".to_string(),
            secret: "JBSWY3DPEHPK3PXP".to_string(),
            icon: Some("github".to_string()),
            color: Some("emerald".to_string()),
            algorithm: None,
            digits: None,
            period: None,
        })
        .unwrap();
        fs::write(
            dir.join(LEGACY_ACCOUNTS_FILE),
            serde_json::to_string(&vec![legacy_account]).unwrap(),
        )
        .unwrap();
        fs::write(
            dir.join(LEGACY_SETTINGS_FILE),
            r#"{"hide_codes":true,"show_next_code":false,"compact_mode":true}"#,
        )
        .unwrap();

        let mut state = VaultState::load(dir.clone());
        let initial = state.status();
        assert!(!initial.initialized);
        assert_eq!(initial.legacy_account_count, 1);
        assert!(state.snapshot_accounts().is_err());

        assert!(state.setup_vault("short".to_string(), false).is_err());
        let status = state
            .setup_vault("master-password-123".to_string(), false)
            .unwrap();
        assert!(status.initialized);
        assert!(!status.locked);
        assert!(!status.remember_device);
        assert_eq!(status.legacy_account_count, 0);

        assert!(!dir.join(LEGACY_ACCOUNTS_FILE).exists());
        assert!(!dir.join(LEGACY_SETTINGS_FILE).exists());
        let vault_text = fs::read_to_string(dir.join(VAULT_FILE)).unwrap();
        assert!(!vault_text.contains("JBSWY3DPEHPK3PXP"));
        assert!(!vault_text.contains("dev@example.com"));

        assert_eq!(state.snapshot_accounts().unwrap().len(), 1);
        assert!(state.snapshot_settings().unwrap().hide_codes);

        state.lock();
        assert_eq!(
            state.snapshot_accounts().unwrap_err(),
            "La bóveda está bloqueada"
        );
        assert_eq!(
            state
                .unlock_vault("wrong-password".to_string(), false)
                .unwrap_err(),
            "Contraseña maestra incorrecta"
        );

        drop(state);
        let mut reloaded = VaultState::load(dir.clone());
        assert!(reloaded.status().initialized);
        assert!(reloaded.status().locked);
        assert!(reloaded.unlock_vault("master-password-123".to_string(), false).is_ok());
        let accounts = reloaded.snapshot_accounts().unwrap();
        assert_eq!(accounts.len(), 1);
        assert_eq!(accounts[0].secret, "JBSWY3DPEHPK3PXP");

        let mut settings = reloaded.snapshot_settings().unwrap();
        settings.compact_mode = false;
        reloaded.update_settings(settings).unwrap();

        reloaded
            .change_master_password(
                "master-password-123".to_string(),
                "new-master-password-456".to_string(),
            )
            .unwrap();
        reloaded.lock();
        assert_eq!(
            reloaded
                .unlock_vault("master-password-123".to_string(), false)
                .unwrap_err(),
            "Contraseña maestra incorrecta"
        );
        assert!(
            reloaded
                .unlock_vault("new-master-password-456".to_string(), false)
                .is_ok()
        );
        assert!(!reloaded.snapshot_settings().unwrap().compact_mode);

        drop(reloaded);
        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn export_import_and_backup_roundtrip() {
        let dir = temp_data_dir("backup");
        let mut state = VaultState::load(dir.clone());
        let status = state
            .setup_vault("master-password-123".to_string(), false)
            .unwrap();
        assert!(!status.locked);

        let account = create_account(AddAccountInput {
            issuer: Some("GitHub".to_string()),
            name: "dev@example.com".to_string(),
            secret: "JBSWY3DPEHPK3PXP".to_string(),
            icon: Some("github".to_string()),
            color: Some("emerald".to_string()),
            algorithm: Some(crate::otp::OtpAlgorithm::Sha256),
            digits: None,
            period: None,
        })
        .unwrap();
        state.add_account(account).unwrap();
        let mut settings = state.snapshot_settings().unwrap();
        settings.compact_mode = true;
        state.update_settings(settings).unwrap();

        let export_path = dir.join("cuentas.json");
        let export_path_str = export_path.to_str().unwrap();
        assert_eq!(state.export_accounts(export_path_str).unwrap(), 1);
        let export_text = fs::read_to_string(&export_path).unwrap();
        assert!(export_text.contains("\"format\": \"alink-export\""));
        assert!(export_text.contains("JBSWY3DPEHPK3PXP"));
        let preview = state.inspect_import_file(export_path_str).unwrap();
        assert_eq!(preview.kind, "export");
        assert!(!preview.needs_password);
        assert_eq!(preview.account_count, Some(1));

        let duplicate = state.import_accounts(export_path_str, None).unwrap();
        assert_eq!(duplicate.imported, 0);
        assert_eq!(duplicate.skipped, 1);
        assert_eq!(duplicate.total, 1);

        let backup_path = dir.join("respaldo.alinkbackup");
        let backup_path_str = backup_path.to_str().unwrap();
        assert!(state
            .create_backup(backup_path_str, "short".to_string())
            .unwrap_err()
            .contains("al menos 8"));
        assert_eq!(
            state
                .create_backup(backup_path_str, "backup-password-123".to_string())
                .unwrap(),
            1
        );
        let backup_text = fs::read_to_string(&backup_path).unwrap();
        assert!(backup_text.contains("\"format\": \"alink-backup\""));
        assert!(!backup_text.contains("JBSWY3DPEHPK3PXP"));
        assert!(!backup_text.contains("dev@example.com"));

        let preview = state.inspect_import_file(backup_path_str).unwrap();
        assert_eq!(preview.kind, "backup");
        assert!(preview.needs_password);
        assert_eq!(preview.account_count, None);
        assert!(state.import_accounts(backup_path_str, None).is_err());
        assert_eq!(
            state
                .import_accounts(backup_path_str, Some("wrong-password".to_string()))
                .unwrap_err(),
            "Contraseña del backup incorrecta"
        );

        let id = state.snapshot_accounts().unwrap()[0].id.clone();
        state.delete_account(&id).unwrap();
        let mut changed = state.snapshot_settings().unwrap();
        changed.compact_mode = false;
        state.update_settings(changed).unwrap();
        assert!(state.snapshot_accounts().unwrap().is_empty());

        let restored = state
            .import_accounts(backup_path_str, Some("backup-password-123".to_string()))
            .unwrap();
        assert_eq!(restored.imported, 1);
        assert_eq!(restored.skipped, 0);
        assert_eq!(restored.total, 1);
        assert_eq!(state.snapshot_accounts().unwrap()[0].issuer, "GitHub");
        assert!(state.snapshot_settings().unwrap().compact_mode);

        state.lock();
        assert!(state
            .import_accounts(backup_path_str, Some("backup-password-123".to_string()))
            .is_err());
        drop(state);
        let mut reloaded = VaultState::load(dir.clone());
        reloaded
            .unlock_vault("master-password-123".to_string(), false)
            .unwrap();
        assert_eq!(reloaded.snapshot_accounts().unwrap().len(), 1);
        assert!(reloaded.snapshot_settings().unwrap().compact_mode);

        let invalid_path = dir.join("invalido.json");
        fs::write(&invalid_path, r#"{"format":"otro","version":1}"#).unwrap();
        assert!(reloaded
            .inspect_import_file(invalid_path.to_str().unwrap())
            .is_err());

        drop(reloaded);
        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn reset_vault_clears_existing_and_corrupted_state() {
        let dir = temp_data_dir("reset");
        let mut state = VaultState::load(dir.clone());
        state
            .setup_vault("master-password-123".to_string(), false)
            .unwrap();
        state.lock();
        assert!(state.status().initialized);

        let reset_status = state.reset_vault().unwrap();
        assert!(!reset_status.initialized);
        assert!(reset_status.locked);
        assert!(!reset_status.corrupted);
        assert!(!dir.join(VAULT_FILE).exists());

        state
            .setup_vault("fresh-password-456".to_string(), false)
            .unwrap();
        state.lock();
        assert!(
            state
                .unlock_vault("fresh-password-456".to_string(), false)
                .is_ok()
        );

        drop(state);
        fs::write(dir.join(VAULT_FILE), "broken").unwrap();
        let mut corrupted_state = VaultState::load(dir.clone());
        assert!(corrupted_state.status().corrupted);
        let cleared = corrupted_state.reset_vault().unwrap();
        assert!(!cleared.initialized);
        assert!(!cleared.corrupted);

        drop(corrupted_state);
        let _ = fs::remove_dir_all(&dir);
    }
}
