import { promises as fs } from "fs";
import path from "path";

const DATA_DIR = path.join(process.cwd(), ".data");
const CACHE_PATH = path.join(DATA_DIR, "tryon-cache.json");

export interface TryOnCacheEntry {
  glbUrl?: string;
  previewImageUrl?: string;
  updatedAt: string;
}

type TryOnCacheMap = Record<string, TryOnCacheEntry>;

let cacheWriteQueue: Promise<unknown> = Promise.resolve();

function withCacheLock<T>(fn: () => Promise<T>): Promise<T> {
  const next = cacheWriteQueue.then(fn, fn);
  cacheWriteQueue = next.catch(() => undefined);
  return next;
}

export async function readTryOnCacheEntry(
  cacheKey: string
): Promise<TryOnCacheEntry | null> {
  if (!cacheKey) return null;
  try {
    const raw = await fs.readFile(CACHE_PATH, "utf8");
    const map = JSON.parse(raw) as TryOnCacheMap;
    return map[cacheKey] ?? null;
  } catch {
    return null;
  }
}

export async function upsertTryOnCacheEntry(
  cacheKey: string,
  patch: Partial<TryOnCacheEntry>
): Promise<void> {
  if (!cacheKey) return;
  await withCacheLock(async () => {
    let map: TryOnCacheMap = {};
    try {
      const raw = await fs.readFile(CACHE_PATH, "utf8");
      map = JSON.parse(raw) as TryOnCacheMap;
    } catch {
      map = {};
    }
    map[cacheKey] = {
      ...map[cacheKey],
      ...patch,
      updatedAt: new Date().toISOString(),
    };
    await fs.mkdir(DATA_DIR, { recursive: true });
    await fs.writeFile(CACHE_PATH, JSON.stringify(map, null, 2), "utf8");
  });
}
