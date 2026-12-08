import type { AvatarGender, BodyMeasurements } from "./avatar";

export type GarmentCategory =
  | "dresses"
  | "tops"
  | "bottoms"
  | "outerwear";

export type GarmentSlot = "full" | "top" | "bottom" | "outerwear";

export type ClothingSize = "XS" | "S" | "M" | "L" | "XL" | "XXL";

export type FabricType =
  | "kente-jacquard"
  | "silk-satin"
  | "wool-twill"
  | "selvedge-denim"
  | "belgian-linen"
  | "nappa-leather"
  | "cotton-poplin";

export type GarmentSilhouetteId =
  | "one-shoulder-slit-gown"
  | "silk-midi-dress"
  | "tailored-blazer"
  | "structured-trench"
  | "cropped-jacket"
  | "fitted-blouse"
  | "structured-shirt"
  | "crew-tshirt"
  | "tailored-trousers"
  | "tailored-shorts"
  | "pleated-midi-skirt"
  | "selvedge-jeans";

export interface GarmentColorway {
  id: string;
  name: string;
  primaryHex: string;
  secondaryHex?: string;
  accentHex?: string;
  pattern?: "solid" | "kente" | "pinstripe" | "houndstooth";
}

export interface GarmentSizeSpec {
  size: ClothingSize;
  chestCm: number;
  waistCm: number;
  hipsCm: number;
  easeScale: number;
}

export interface FashionShop {
  id: string;
  name: string;
  city: string;
  country: string;
  tagline: string;
  description: string;
  accentHex: string;
  rating: number;
  specialty: string;
  isOwnerShop?: boolean;
  createdAt?: string;
}

export interface MarketplaceProduct {
  id: string;
  shopId: string;
  name: string;
  subtitle: string;
  description: string;
  category: GarmentCategory;
  slot: GarmentSlot;
  gender: AvatarGender | "unisex";
  priceUsd: number;
  fabricType: FabricType;
  fabricLabel: string;
  silhouette: GarmentSilhouetteId;
  /** Studio product photograph of the actual garment */
  imageUrl: string;
  /** Optional merchant-uploaded or Meshy-generated 3D .glb garment URL */
  customGarmentGlbUrl?: string | null;
  colorways: GarmentColorway[];
  availableSizes: ClothingSize[];
  sizeChart: GarmentSizeSpec[];
  featured?: boolean;
  tags: string[];
  isOwnerProduct?: boolean;
  createdAt?: string;
}

export interface WornGarmentSelection {
  productId: string;
  colorwayId: string;
  size: ClothingSize;
}

export type WornOutfitMap = Partial<Record<GarmentSlot, WornGarmentSelection>>;

export interface SavedOutfit {
  id: string;
  name: string;
  items: WornOutfitMap;
  createdAt: string;
}

export interface CartItem {
  id: string;
  productId: string;
  shopId: string;
  colorwayId: string;
  size: ClothingSize;
  quantity: number;
}

export interface FitEvaluation {
  status: "ideal" | "relaxed" | "snug";
  headline: string;
  recommendedSize: ClothingSize;
  chestDeltaCm: number;
  waistDeltaCm: number;
  hipsDeltaCm: number;
}

export function evaluateGarmentFit(
  measurements: BodyMeasurements,
  sizeChart: GarmentSizeSpec[],
  selectedSize: ClothingSize
): FitEvaluation {
  const chosen =
    sizeChart.find((s) => s.size === selectedSize) ?? sizeChart[2] ?? sizeChart[0];

  // Pick size with smallest positive-biased ease error across chest/waist/hips
  let best = chosen;
  let bestScore = Infinity;
  for (const spec of sizeChart) {
    const dc = spec.chestCm - measurements.chestCm;
    const dw = spec.waistCm - measurements.waistCm;
    const dh = spec.hipsCm - measurements.hipsCm;
    // Penalize tight negative ease heavier than slightly relaxed positive ease
    const penalty = (d: number) => (d < 0 ? Math.abs(d) * 2.2 : Math.abs(d - 3));
    const score = penalty(dc) + penalty(dw) + penalty(dh);
    if (score < bestScore) {
      bestScore = score;
      best = spec;
    }
  }

  const chestDeltaCm = Math.round(chosen.chestCm - measurements.chestCm);
  const waistDeltaCm = Math.round(chosen.waistCm - measurements.waistCm);
  const hipsDeltaCm = Math.round(chosen.hipsCm - measurements.hipsCm);
  const minDelta = Math.min(chestDeltaCm, waistDeltaCm, hipsDeltaCm);
  const avgDelta = (chestDeltaCm + waistDeltaCm + hipsDeltaCm) / 3;

  if (minDelta < -4) {
    return {
      status: "snug",
      headline: `Snug fit — we recommend Size ${best.size}`,
      recommendedSize: best.size,
      chestDeltaCm,
      waistDeltaCm,
      hipsDeltaCm,
    };
  }
  if (avgDelta > 9) {
    return {
      status: "relaxed",
      headline: `Relaxed drape — Size ${best.size} for closer tailoring`,
      recommendedSize: best.size,
      chestDeltaCm,
      waistDeltaCm,
      hipsDeltaCm,
    };
  }
  return {
    status: "ideal",
    headline: `Tailored fit for your 3D avatar measurements`,
    recommendedSize: best.size,
    chestDeltaCm,
    waistDeltaCm,
    hipsDeltaCm,
  };
}
