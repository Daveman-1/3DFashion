import { promises as fs } from "fs";
import path from "path";
import type { FashionShop, MarketplaceProduct } from "@atelier3d/shared";

const DATA_DIR = path.join(process.cwd(), ".data");
const STORE_PATH = path.join(DATA_DIR, "merchant-store.json");

export interface MerchantStoreData {
  shops: FashionShop[];
  products: MarketplaceProduct[];
}

// Serialize concurrent read-modify-write cycles in the Next.js server process
let writeQueue: Promise<unknown> = Promise.resolve();

export function withMerchantStoreLock<T>(
  fn: () => Promise<T>
): Promise<T> {
  const next = writeQueue.then(fn, fn);
  writeQueue = next.catch(() => undefined);
  return next;
}

export async function readMerchantStore(): Promise<MerchantStoreData> {
  try {
    const raw = await fs.readFile(STORE_PATH, "utf8");
    const parsed = JSON.parse(raw) as Partial<MerchantStoreData>;
    return {
      shops: Array.isArray(parsed.shops) ? parsed.shops : [],
      products: Array.isArray(parsed.products) ? parsed.products : [],
    };
  } catch {
    return { shops: [], products: [] };
  }
}

export async function writeMerchantStore(data: MerchantStoreData): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.writeFile(STORE_PATH, JSON.stringify(data, null, 2), "utf8");
}
