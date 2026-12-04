const BACKUP_FORMAT = 'amr-portfolio-encrypted-backup';
const BACKUP_VERSION = 1;
const PBKDF2_ITERATIONS = 250_000;

export interface EncryptedBackupEnvelope {
  format: typeof BACKUP_FORMAT;
  version: typeof BACKUP_VERSION;
  kdf: 'PBKDF2-SHA256';
  iterations: number;
  cipher: 'AES-256-GCM';
  salt: string;
  iv: string;
  ciphertext: string;
  exportedAt: string;
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToBytes(b64: string): Uint8Array {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function deriveAesKey(passphrase: string, saltBytes: Uint8Array, iterations: number): Promise<CryptoKey> {
  const enc = new TextEncoder();
  const baseKey = await window.crypto.subtle.importKey(
    'raw',
    enc.encode(passphrase),
    'PBKDF2',
    false,
    ['deriveKey']
  );

  return window.crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: saltBytes as unknown as BufferSource,
      iterations,
      hash: 'SHA-256',
    },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

export function isEncryptedBackupContent(jsonStr: string): boolean {
  try {
    const parsed = JSON.parse(jsonStr);
    return Boolean(parsed && parsed.format === BACKUP_FORMAT && parsed.ciphertext);
  } catch {
    return false;
  }
}

export async function encryptBackupPayload(data: unknown, passphrase: string): Promise<string> {
  if (!window.crypto?.subtle) {
    throw new Error('Web Crypto API is unavailable in this browser.');
  }
  const salt = window.crypto.getRandomValues(new Uint8Array(16));
  const iv = window.crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveAesKey(passphrase, salt, PBKDF2_ITERATIONS);
  const plainBytes = new TextEncoder().encode(JSON.stringify(data));
  const encryptedBuffer = await window.crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: iv as unknown as BufferSource },
    key,
    plainBytes as unknown as BufferSource
  );

  const envelope: EncryptedBackupEnvelope = {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    kdf: 'PBKDF2-SHA256',
    iterations: PBKDF2_ITERATIONS,
    cipher: 'AES-256-GCM',
    salt: bytesToBase64(salt),
    iv: bytesToBase64(iv),
    ciphertext: bytesToBase64(new Uint8Array(encryptedBuffer)),
    exportedAt: new Date().toISOString(),
  };
  return JSON.stringify(envelope, null, 2);
}

export async function decryptBackupPayload(jsonStr: string, passphrase: string): Promise<string> {
  if (!window.crypto?.subtle) {
    throw new Error('Web Crypto API is unavailable in this browser.');
  }
  const parsed = JSON.parse(jsonStr) as EncryptedBackupEnvelope;
  if (parsed.format !== BACKUP_FORMAT) {
    return jsonStr;
  }
  const salt = base64ToBytes(parsed.salt);
  const iv = base64ToBytes(parsed.iv);
  const cipherBytes = base64ToBytes(parsed.ciphertext);
  const iterations = typeof parsed.iterations === 'number' && parsed.iterations >= 100_000 ? parsed.iterations : PBKDF2_ITERATIONS;

  const key = await deriveAesKey(passphrase, salt, iterations);
  const plainBuffer = await window.crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: iv as unknown as BufferSource },
    key,
    cipherBytes as unknown as BufferSource
  );
  return new TextDecoder().decode(plainBuffer);
}
