import { argon2id } from "hash-wasm";

const bufferToBase64 = (buffer: ArrayBuffer): string => {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return window.btoa(binary);
};

const base64ToBuffer = (base64: string): Uint8Array => {
  const binary_string = window.atob(base64);
  const len = binary_string.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary_string.charCodeAt(i);
  }
  return bytes;
};

export const cryptoService = {
  generateSalt(length = 16): string {
    const salt = window.crypto.getRandomValues(new Uint8Array(length));
    return bufferToBase64(salt.buffer);
  },

  async deriveMasterKey(
    password: string,
    saltBase64: string,
  ): Promise<Uint8Array> {
    const saltBuffer = base64ToBuffer(saltBase64);

    return await argon2id({
      password: password,
      salt: saltBuffer,
      iterations: 3,
      memorySize: 65536, // 64 MB
      parallelism: 1,
      hashLength: 32,
      outputType: "binary", 
    });
  },

  async generateAuthHash(masterKey: Uint8Array): Promise<string> {
    const hashBuffer = await window.crypto.subtle.digest(
      "SHA-256",
      masterKey.buffer as ArrayBuffer,
    );
    return bufferToBase64(hashBuffer);
  },

  async generateVaultKey(): Promise<CryptoKey> {
    return window.crypto.subtle.generateKey(
      { name: "AES-GCM", length: 256 },
      true,
      ["encrypt", "decrypt"],
    );
  },

  async encryptVaultKey(
    vaultKey: CryptoKey,
    masterKey: Uint8Array,
  ): Promise<{ encryptedKeyBase64: string; ivBase64: string }> {
    const importedMasterKey = await window.crypto.subtle.importKey(
      "raw",
      masterKey.buffer as ArrayBuffer,
      { name: "AES-GCM" },
      false,
      ["encrypt"],
    );

    const rawVaultKey = await window.crypto.subtle.exportKey("raw", vaultKey);

    const iv = window.crypto.getRandomValues(new Uint8Array(12));

    const encryptedVaultKeyBuffer = await window.crypto.subtle.encrypt(
      { name: "AES-GCM", iv },
      importedMasterKey,
      rawVaultKey,
    );

    return {
      encryptedKeyBase64: bufferToBase64(encryptedVaultKeyBuffer),
      ivBase64: bufferToBase64(iv.buffer),
    };
  },

  async decryptVaultKey(
    encryptedKeyBase64: string,
    ivBase64: string,
    masterKey: Uint8Array,
  ): Promise<CryptoKey> {
    const importedMasterKey = await window.crypto.subtle.importKey(
      "raw",
      masterKey.buffer as ArrayBuffer,
      { name: "AES-GCM" },
      false,
      ["decrypt"],
    );

    const encryptedKeyBuffer = base64ToBuffer(encryptedKeyBase64);
    const ivBuffer = base64ToBuffer(ivBase64);

    const rawVaultKeyBuffer = await window.crypto.subtle.decrypt(
      { name: "AES-GCM", iv: ivBuffer.buffer as ArrayBuffer },
      importedMasterKey,
      encryptedKeyBuffer.buffer as ArrayBuffer,
    );

    return window.crypto.subtle.importKey(
      "raw",
      rawVaultKeyBuffer,
      { name: "AES-GCM" },
      true,
      ["encrypt", "decrypt"],
    );
  },

  async encryptData(
    data: string,
    vaultKey: CryptoKey,
  ): Promise<{ cipherTextBase64: string; ivBase64: string }> {
    const encodedData = new TextEncoder().encode(data);
    const iv = window.crypto.getRandomValues(new Uint8Array(12));

    const cipherBuffer = await window.crypto.subtle.encrypt(
      { name: "AES-GCM", iv },
      vaultKey,
      encodedData,
    );

    return {
      cipherTextBase64: bufferToBase64(cipherBuffer),
      ivBase64: bufferToBase64(iv.buffer),
    };
  },

  async decryptData(
    cipherTextBase64: string,
    ivBase64: string,
    vaultKey: CryptoKey,
  ): Promise<string> {
    const cipherBuffer = base64ToBuffer(cipherTextBase64);
    const ivBuffer = base64ToBuffer(ivBase64);

    const decryptedBuffer = await window.crypto.subtle.decrypt(
      { name: "AES-GCM", iv: ivBuffer.buffer as ArrayBuffer },
      vaultKey,
      cipherBuffer.buffer as ArrayBuffer,
    );

    return new TextDecoder().decode(decryptedBuffer);
  },
};
