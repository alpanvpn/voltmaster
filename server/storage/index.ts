import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

export interface StoredFile {
  storageKey: string;
  url: string;
  sizeBytes: number;
  mimeType: string;
}

export interface StorageProvider {
  saveBuffer(params: {
    buffer: Buffer;
    extension: string;
    mimeType: string;
    subdir: string;
  }): Promise<StoredFile>;
  deleteFile(storageKey: string): Promise<void>;
}

const ALLOWED_IMAGE_MIMES: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

const ALLOWED_VIDEO_MIMES: Record<string, string> = {
  'video/mp4': 'mp4',
  'video/quicktime': 'mov',
  'video/webm': 'webm',
};

/**
 * Inspect magic bytes so disguised executables or SVG XSS payloads cannot pass as raster photos/videos.
 */
export function validateMediaMagicBytes(
  buffer: Buffer,
  declaredMime: string,
  allowVideo: boolean
): { valid: boolean; extension: string; mimeType: string } {
  if (buffer.length < 12) {
    return { valid: false, extension: '', mimeType: '' };
  }

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    if (declaredMime === 'image/jpeg' || declaredMime === 'image/jpg') {
      return { valid: true, extension: 'jpg', mimeType: 'image/jpeg' };
    }
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47
  ) {
    if (declaredMime === 'image/png') {
      return { valid: true, extension: 'png', mimeType: 'image/png' };
    }
  }

  // WebP: RIFF....WEBP
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    if (declaredMime === 'image/webp') {
      return { valid: true, extension: 'webp', mimeType: 'image/webp' };
    }
  }

  if (allowVideo && ALLOWED_VIDEO_MIMES[declaredMime]) {
    // MP4 / MOV: 'ftyp' at offset 4
    const boxType = buffer.subarray(4, 8).toString('ascii');
    if (boxType === 'ftyp' && (declaredMime === 'video/mp4' || declaredMime === 'video/quicktime')) {
      return { valid: true, extension: ALLOWED_VIDEO_MIMES[declaredMime], mimeType: declaredMime };
    }
    // WebM / Matroska EBML header: 1A 45 DF A3
    if (
      buffer[0] === 0x1a &&
      buffer[1] === 0x45 &&
      buffer[2] === 0xdf &&
      buffer[3] === 0xa3 &&
      declaredMime === 'video/webm'
    ) {
      return { valid: true, extension: 'webm', mimeType: 'video/webm' };
    }
  }

  if (!allowVideo && ALLOWED_IMAGE_MIMES[declaredMime]) {
    return { valid: false, extension: '', mimeType: '' };
  }

  return { valid: false, extension: '', mimeType: '' };
}

class LocalStorageProvider implements StorageProvider {
  private readonly baseDir: string;

  constructor(uploadDir: string) {
    this.baseDir = path.resolve(uploadDir);
    fs.mkdirSync(this.baseDir, { recursive: true });
  }

  private resolveSafePath(relativeKey: string): string {
    const cleanKey = relativeKey.replace(/^\/+/, '');
    const resolved = path.resolve(this.baseDir, cleanKey);
    if (!resolved.startsWith(this.baseDir + path.sep)) {
      throw new Error('Invalid storage key path');
    }
    return resolved;
  }

  async saveBuffer(params: {
    buffer: Buffer;
    extension: string;
    mimeType: string;
    subdir: string;
  }): Promise<StoredFile> {
    const safeSubdir = params.subdir.replace(/[^a-zA-Z0-9_-]/g, '');
    const safeExt = params.extension.replace(/[^a-zA-Z0-9]/g, '');
    const fileName = `${Date.now()}-${crypto.randomBytes(8).toString('hex')}.${safeExt}`;
    const storageKey = path.posix.join(safeSubdir, fileName);
    const destPath = this.resolveSafePath(storageKey);

    await fs.promises.mkdir(path.dirname(destPath), { recursive: true });
    await fs.promises.writeFile(destPath, params.buffer);

    return {
      storageKey,
      url: `/uploads/${storageKey}`,
      sizeBytes: params.buffer.length,
      mimeType: params.mimeType,
    };
  }

  async deleteFile(storageKey: string): Promise<void> {
    if (!storageKey || storageKey.startsWith('demo/')) return;
    try {
      const target = this.resolveSafePath(storageKey);
      if (fs.existsSync(target)) {
        await fs.promises.unlink(target);
      }
    } catch {
      // Ignore missing or external keys
    }
  }
}

/**
 * S3-compatible adapter (Yandex Object Storage / VK Cloud / MinIO) via AWS Signature V4 PUT/DELETE.
 * Activated when STORAGE_DRIVER=s3 and S3_* env variables are set.
 */
class S3CompatibleStorageProvider implements StorageProvider {
  private readonly endpoint: string;
  private readonly region: string;
  private readonly bucket: string;
  private readonly accessKeyId: string;
  private readonly secretAccessKey: string;
  private readonly publicBaseUrl: string;

  constructor() {
    this.endpoint = (process.env.S3_ENDPOINT || 'https://storage.yandexcloud.net').replace(/\/+$/, '');
    this.region = process.env.S3_REGION || 'ru-central1';
    this.bucket = process.env.S3_BUCKET || '';
    this.accessKeyId = process.env.S3_ACCESS_KEY_ID || '';
    this.secretAccessKey = process.env.S3_SECRET_ACCESS_KEY || '';
    this.publicBaseUrl = (
      process.env.S3_PUBLIC_BASE_URL || `${this.endpoint}/${this.bucket}`
    ).replace(/\/+$/, '');
  }

  private signV4(method: string, objectKey: string, payloadHash: string, contentType = ''): Record<string, string> {
    const now = new Date();
    const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, '');
    const dateStamp = amzDate.slice(0, 8);
    const parsed = new URL(`${this.endpoint}/${this.bucket}/${objectKey}`);
    const host = parsed.host;
    const canonicalUri = parsed.pathname;

    const headers: Record<string, string> = {
      host,
      'x-amz-content-sha256': payloadHash,
      'x-amz-date': amzDate,
    };
    if (contentType) headers['content-type'] = contentType;

    const sortedKeys = Object.keys(headers).sort();
    const canonicalHeaders = sortedKeys.map((k) => `${k}:${headers[k]}\n`).join('');
    const signedHeaders = sortedKeys.join(';');

    const canonicalRequest = [
      method,
      canonicalUri,
      '',
      canonicalHeaders,
      signedHeaders,
      payloadHash,
    ].join('\n');

    const scope = `${dateStamp}/${this.region}/s3/aws4_request`;
    const stringToSign = [
      'AWS4-HMAC-SHA256',
      amzDate,
      scope,
      crypto.createHash('sha256').update(canonicalRequest).digest('hex'),
    ].join('\n');

    const hmac = (key: Buffer | string, data: string) =>
      crypto.createHmac('sha256', key).update(data).digest();
    const kDate = hmac(`AWS4${this.secretAccessKey}`, dateStamp);
    const kRegion = hmac(kDate, this.region);
    const kService = hmac(kRegion, 's3');
    const kSigning = hmac(kService, 'aws4_request');
    const signature = crypto.createHmac('sha256', kSigning).update(stringToSign).digest('hex');

    return {
      ...headers,
      Authorization: `AWS4-HMAC-SHA256 Credential=${this.accessKeyId}/${scope}, SignedHeaders=${signedHeaders}, Signature=${signature}`,
    };
  }

  async saveBuffer(params: {
    buffer: Buffer;
    extension: string;
    mimeType: string;
    subdir: string;
  }): Promise<StoredFile> {
    if (!this.bucket || !this.accessKeyId || !this.secretAccessKey) {
      throw new Error('S3 storage credentials are not configured');
    }
    const safeSubdir = params.subdir.replace(/[^a-zA-Z0-9_-]/g, '');
    const safeExt = params.extension.replace(/[^a-zA-Z0-9]/g, '');
    const storageKey = `${safeSubdir}/${Date.now()}-${crypto.randomBytes(8).toString('hex')}.${safeExt}`;
    const payloadHash = crypto.createHash('sha256').update(params.buffer).digest('hex');
    const headers = this.signV4('PUT', storageKey, payloadHash, params.mimeType);

    const res = await fetch(`${this.endpoint}/${this.bucket}/${storageKey}`, {
      method: 'PUT',
      headers,
      body: new Uint8Array(params.buffer),
    });
    if (!res.ok) {
      throw new Error(`S3 upload failed with status ${res.status}`);
    }

    return {
      storageKey,
      url: `${this.publicBaseUrl}/${storageKey}`,
      sizeBytes: params.buffer.length,
      mimeType: params.mimeType,
    };
  }

  async deleteFile(storageKey: string): Promise<void> {
    if (!storageKey || storageKey.startsWith('demo/') || !this.bucket) return;
    const emptyHash = crypto.createHash('sha256').update('').digest('hex');
    const headers = this.signV4('DELETE', storageKey, emptyHash);
    await fetch(`${this.endpoint}/${this.bucket}/${storageKey}`, {
      method: 'DELETE',
      headers,
    }).catch(() => undefined);
  }
}

export const UPLOAD_BASE_DIR = path.resolve(process.env.UPLOAD_DIR || './uploads');

export function createStorageProvider(): StorageProvider {
  if (process.env.STORAGE_DRIVER === 's3' && process.env.S3_BUCKET) {
    return new S3CompatibleStorageProvider();
  }
  return new LocalStorageProvider(UPLOAD_BASE_DIR);
}

export const storage = createStorageProvider();
