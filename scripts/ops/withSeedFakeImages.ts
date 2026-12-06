export interface SeedFakeObjectStorage {
  put(key: string, bytes: Buffer): Promise<void>;
  delete(key: string): Promise<void>;
}

export type SeedFakeImageUpload = (key: string, bytes: Buffer) => Promise<void>;

// S3 không tham gia transaction DB; ghi nhận trước PUT để dọn cả trường hợp timeout.
export async function withSeedFakeImages<T>(
  storage: SeedFakeObjectStorage,
  work: (upload: SeedFakeImageUpload) => Promise<T>,
): Promise<T> {
  const keys: string[] = [];
  try {
    return await work(async (key, bytes) => {
      keys.push(key);
      await storage.put(key, bytes);
    });
  } catch (error) {
    await Promise.allSettled(keys.map((key) => storage.delete(key)));
    throw error;
  }
}
