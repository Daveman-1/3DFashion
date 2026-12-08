import type {
  ClothingSize,
  FashionShop,
  GarmentSizeSpec,
  MarketplaceProduct,
} from "@atelier3d/shared";

export const WOMEN_SIZE_CHART: GarmentSizeSpec[] = [
  { size: "XS", chestCm: 82, waistCm: 62, hipsCm: 88, easeScale: 0.94 },
  { size: "S", chestCm: 86, waistCm: 66, hipsCm: 92, easeScale: 0.97 },
  { size: "M", chestCm: 91, waistCm: 71, hipsCm: 97, easeScale: 1.0 },
  { size: "L", chestCm: 97, waistCm: 77, hipsCm: 103, easeScale: 1.04 },
  { size: "XL", chestCm: 104, waistCm: 85, hipsCm: 110, easeScale: 1.09 },
  { size: "XXL", chestCm: 112, waistCm: 93, hipsCm: 118, easeScale: 1.14 },
];

export const MEN_SIZE_CHART: GarmentSizeSpec[] = [
  { size: "XS", chestCm: 90, waistCm: 74, hipsCm: 90, easeScale: 0.94 },
  { size: "S", chestCm: 95, waistCm: 79, hipsCm: 95, easeScale: 0.97 },
  { size: "M", chestCm: 101, waistCm: 84, hipsCm: 100, easeScale: 1.0 },
  { size: "L", chestCm: 107, waistCm: 91, hipsCm: 106, easeScale: 1.04 },
  { size: "XL", chestCm: 114, waistCm: 98, hipsCm: 112, easeScale: 1.09 },
  { size: "XXL", chestCm: 122, waistCm: 106, hipsCm: 120, easeScale: 1.14 },
];

const ALL_SIZES: ClothingSize[] = ["XS", "S", "M", "L", "XL", "XXL"];

export const FASHION_SHOPS: FashionShop[] = [
  {
    id: "kente-loom-accra",
    name: "Kente & Loom Atelier",
    city: "Accra",
    country: "Ghana",
    tagline: "Architectural Heritage Couture",
    description:
      "Hand-loomed geometric Kente jacquards, resort linen shirts, and sculpted eveningwear engineered for modern silhouettes.",
    accentHex: "#b45309",
    rating: 4.9,
    specialty: "Couture Gowns & Heritage Tailoring",
  },
  {
    id: "maison-solene-paris",
    name: "Maison Solène",
    city: "Paris",
    country: "France",
    tagline: "Fluid Silk & Parisian Drape",
    description:
      "Luminous bias-cut silk dresses, brushed wool trench coats, pleated skirts, and crisp atelier separates.",
    accentHex: "#7c2d12",
    rating: 4.9,
    specialty: "Evening Silk & Outerwear",
  },
  {
    id: "kuro-tokyo",
    name: "Kuro Studio",
    city: "Tokyo",
    country: "Japan",
    tagline: "Minimalist Structure & Selvedge Craft",
    description:
      "Precision Japanese selvedge denim, heavyweight organic tees, leather jackets, and crisp poplin shirting.",
    accentHex: "#1e293b",
    rating: 4.8,
    specialty: "Contemporary Essentials & Denim",
  },
  {
    id: "sartoria-milano",
    name: "Sartoria Milano",
    city: "Milan",
    country: "Italy",
    tagline: "Precision Italian Tailoring",
    description:
      "Super-130s virgin wool blazers, tailored chino shorts, and sharp pleated trousers.",
    accentHex: "#365314",
    rating: 4.9,
    specialty: "Tailored Suiting & Resort Wear",
  },
];

export const MARKETPLACE_PRODUCTS: MarketplaceProduct[] = [
  {
    id: "kl-royal-kente-gown",
    shopId: "kente-loom-accra",
    name: "Accra Royal One-Shoulder Slit Gown",
    subtitle: "Sculpted asymmetric evening dress with high leg slit",
    description:
      "Cut from woven geometric Kente jacquard with a contoured bodice, tailored waist seam, and dramatic floor-sweeping slit silhouette.",
    category: "dresses",
    slot: "full",
    gender: "female",
    priceUsd: 385,
    fabricType: "kente-jacquard",
    fabricLabel: "100% Woven Cotton-Silk Kente Jacquard",
    silhouette: "one-shoulder-slit-gown",
    imageUrl: "/images/products/kl-royal-kente-gown.jpg",
    colorways: [
      {
        id: "royal-gold-cobalt",
        name: "Royal Gold & Cobalt",
        primaryHex: "#15437c",
        secondaryHex: "#eab308",
        accentHex: "#c23b22",
        pattern: "kente",
      },
      {
        id: "emerald-saffron",
        name: "Emerald & Saffron",
        primaryHex: "#0f5132",
        secondaryHex: "#f59e0b",
        accentHex: "#b91c1c",
        pattern: "kente",
      },
      {
        id: "obsidian-bronze",
        name: "Obsidian & Bronze",
        primaryHex: "#18181b",
        secondaryHex: "#d97706",
        accentHex: "#e7e5e4",
        pattern: "kente",
      },
    ],
    availableSizes: ALL_SIZES,
    sizeChart: WOMEN_SIZE_CHART,
    featured: true,
    tags: ["Dress", "Gown", "Kente", "Evening"],
  },
  {
    id: "kl-heritage-blazer",
    shopId: "kente-loom-accra",
    name: "Osu Structured Ankara Blazer",
    subtitle: "Sharp-shouldered single-breasted statement jacket",
    description:
      "Tailored waist suppression paired with artisanal West African jacquard texture and matte horn buttons.",
    category: "outerwear",
    slot: "outerwear",
    gender: "unisex",
    priceUsd: 265,
    fabricType: "kente-jacquard",
    fabricLabel: "Heavyweight Jacquard Weave",
    silhouette: "tailored-blazer",
    imageUrl: "/images/products/kl-heritage-blazer.jpg",
    colorways: [
      {
        id: "terracotta-gold",
        name: "Terracotta & Gold",
        primaryHex: "#9a3412",
        secondaryHex: "#facc15",
        accentHex: "#1e3a5f",
        pattern: "kente",
      },
      {
        id: "indigo-ochre",
        name: "Indigo & Ochre",
        primaryHex: "#1e3a8a",
        secondaryHex: "#d97706",
        accentHex: "#fef3c7",
        pattern: "kente",
      },
    ],
    availableSizes: ALL_SIZES,
    sizeChart: WOMEN_SIZE_CHART,
    featured: true,
    tags: ["Blazer", "Jacket", "Unisex"],
  },
  {
    id: "kl-resort-shirt",
    shopId: "kente-loom-accra",
    name: "Kumasi Linen-Kente Camp Shirt",
    subtitle: "Relaxed short-sleeve linen shirt with woven Kente placket trim",
    description:
      "Breathable cream Belgian flax linen finished with subtle hand-loomed gold and indigo Kente trim along the placket and chest pocket.",
    category: "tops",
    slot: "top",
    gender: "unisex",
    priceUsd: 145,
    fabricType: "belgian-linen",
    fabricLabel: "100% Belgian Flax Linen with Kente Trim",
    silhouette: "crew-tshirt",
    imageUrl: "/images/products/kl-resort-shirt.jpg",
    colorways: [
      { id: "cream-gold", name: "Cream & Gold Trim", primaryHex: "#ebe3d3" },
      { id: "sand-indigo", name: "Warm Sand", primaryHex: "#d2c3aa" },
      { id: "navy-kente", name: "Deep Indigo", primaryHex: "#1f304d" },
    ],
    availableSizes: ALL_SIZES,
    sizeChart: MEN_SIZE_CHART,
    featured: true,
    tags: ["Shirt", "Linen", "Resort", "Summer"],
  },
  {
    id: "ms-champagne-silk-midi",
    shopId: "maison-solene-paris",
    name: "Lumière Bias-Cut Silk Midi Dress",
    subtitle: "Fluid 22-momme mulberry silk with luminous sheen",
    description:
      "Drapes naturally along the waist and hips with subtle liquid-silk highlights and clean scoop neckline.",
    category: "dresses",
    slot: "full",
    gender: "female",
    priceUsd: 320,
    fabricType: "silk-satin",
    fabricLabel: "100% 22-Momme Mulberry Silk Satin",
    silhouette: "silk-midi-dress",
    imageUrl: "/images/products/ms-champagne-silk-midi.jpg",
    colorways: [
      { id: "champagne", name: "Champagne Pearl", primaryHex: "#dfccb7" },
      { id: "burgundy", name: "Bordeaux Noir", primaryHex: "#5c1726" },
      { id: "midnight", name: "Midnight Ink", primaryHex: "#162033" },
      { id: "emerald", name: "Emerald Velvet", primaryHex: "#124734" },
    ],
    availableSizes: ALL_SIZES,
    sizeChart: WOMEN_SIZE_CHART,
    featured: true,
    tags: ["Dress", "Silk", "Evening"],
  },
  {
    id: "ms-atelier-trench",
    shopId: "maison-solene-paris",
    name: "Saint-Germain Belted Wool Trench",
    subtitle: "Longline architectural coat with sculpted collar",
    description:
      "Double-faced brushed wool-twill coat engineered for smooth shoulder drape over dresses or knitwear.",
    category: "outerwear",
    slot: "outerwear",
    gender: "unisex",
    priceUsd: 490,
    fabricType: "wool-twill",
    fabricLabel: "Double-Faced Virgin Wool Twill",
    silhouette: "structured-trench",
    imageUrl: "/images/products/ms-atelier-trench.jpg",
    colorways: [
      { id: "camel", name: "Warm Camel", primaryHex: "#b48a62" },
      { id: "charcoal", name: "Parisian Charcoal", primaryHex: "#2d2f36" },
      { id: "ivory", name: "Alabaster Wool", primaryHex: "#e6dfd3" },
    ],
    availableSizes: ALL_SIZES,
    sizeChart: WOMEN_SIZE_CHART,
    featured: true,
    tags: ["Coat", "Trench", "Outerwear"],
  },
  {
    id: "ms-pleated-skirt",
    shopId: "maison-solene-paris",
    name: "Rive Gauche Pleated Midi Skirt",
    subtitle: "High-waisted knife-pleated fluid drape",
    description:
      "Micro-pleated matte satin midi skirt that moves gracefully with every stride.",
    category: "bottoms",
    slot: "bottom",
    gender: "female",
    priceUsd: 175,
    fabricType: "silk-satin",
    fabricLabel: "Matte Silk Crepe",
    silhouette: "pleated-midi-skirt",
    imageUrl: "/images/products/ms-pleated-skirt.jpg",
    colorways: [
      { id: "espresso", name: "Deep Espresso", primaryHex: "#3b261e" },
      { id: "ivory", name: "Cream Silk", primaryHex: "#ebe4d8" },
      { id: "olive", name: "Sage Olive", primaryHex: "#55614a" },
    ],
    availableSizes: ALL_SIZES,
    sizeChart: WOMEN_SIZE_CHART,
    tags: ["Skirt", "Midi", "Bottoms"],
  },
  {
    id: "kr-heavyweight-tee",
    shopId: "kuro-tokyo",
    name: "Harajuku Heavyweight Cotton T-Shirt",
    subtitle: "Boxy luxury crew-neck tee in dense 280gsm organic cotton",
    description:
      "Structured everyday studio T-shirt with a thick ribbed neckline and clean architectural drape.",
    category: "tops",
    slot: "top",
    gender: "unisex",
    priceUsd: 78,
    fabricType: "cotton-poplin",
    fabricLabel: "100% 280gsm Organic Cotton Jersey",
    silhouette: "crew-tshirt",
    imageUrl: "/images/products/kr-heavyweight-tee.jpg",
    colorways: [
      { id: "charcoal-black", name: "Matte Charcoal", primaryHex: "#202226" },
      { id: "optic-white", name: "Optic White", primaryHex: "#f2f1ee" },
      { id: "forest", name: "Deep Forest", primaryHex: "#23382c" },
      { id: "sand", name: "Warm Sand", primaryHex: "#cfc1ad" },
    ],
    availableSizes: ALL_SIZES,
    sizeChart: MEN_SIZE_CHART,
    featured: true,
    tags: ["T-Shirt", "Tee", "Shirt", "Unisex"],
  },
  {
    id: "kr-poplin-shirt",
    shopId: "kuro-tokyo",
    name: "Shibuya Crisp White Poplin Shirt",
    subtitle: "Long-sleeve high-density Japanese cotton button-down",
    description:
      "High-twist Japanese cotton poplin featuring a sharp spread collar and clean tailored torso.",
    category: "tops",
    slot: "top",
    gender: "unisex",
    priceUsd: 135,
    fabricType: "cotton-poplin",
    fabricLabel: "100% High-Density Japanese Cotton",
    silhouette: "structured-shirt",
    imageUrl: "/images/products/kr-poplin-shirt.jpg",
    colorways: [
      { id: "optic-white", name: "Optic White", primaryHex: "#f4f4f6" },
      { id: "ice-blue", name: "Glacier Blue", primaryHex: "#b8cde0" },
      { id: "graphite", name: "Graphite Ink", primaryHex: "#2d3138" },
    ],
    availableSizes: ALL_SIZES,
    sizeChart: MEN_SIZE_CHART,
    tags: ["Shirt", "Button-Down", "Unisex"],
  },
  {
    id: "kr-nappa-moto-jacket",
    shopId: "kuro-tokyo",
    name: "Aoyama Cropped Nappa Leather Jacket",
    subtitle: "Structured collarless studio moto silhouette",
    description:
      "Full-grain matte pebbled lambskin jacket with clean architectural seams and gunmetal front zip.",
    category: "outerwear",
    slot: "outerwear",
    gender: "unisex",
    priceUsd: 440,
    fabricType: "nappa-leather",
    fabricLabel: "100% Full-Grain Nappa Leather",
    silhouette: "cropped-jacket",
    imageUrl: "/images/products/kr-nappa-moto-jacket.jpg",
    colorways: [
      { id: "obsidian", name: "Obsidian Black", primaryHex: "#1a1a1f" },
      { id: "oxblood", name: "Oxblood Hide", primaryHex: "#4f1c20" },
      { id: "cognac", name: "Roasted Cognac", primaryHex: "#7b4325" },
    ],
    availableSizes: ALL_SIZES,
    sizeChart: MEN_SIZE_CHART,
    featured: true,
    tags: ["Leather", "Jacket", "Outerwear"],
  },
  {
    id: "kr-selvedge-jeans",
    shopId: "kuro-tokyo",
    name: "Okayama 14oz Selvedge Straight Jeans",
    subtitle: "Raw shuttle-loom indigo denim with clean break",
    description:
      "Woven in Okayama on vintage shuttle looms for crisp vertical texture and a timeless straight leg.",
    category: "bottoms",
    slot: "bottom",
    gender: "unisex",
    priceUsd: 210,
    fabricType: "selvedge-denim",
    fabricLabel: "14oz Japanese Raw Selvedge Denim",
    silhouette: "selvedge-jeans",
    imageUrl: "/images/products/kr-selvedge-jeans.jpg",
    colorways: [
      { id: "raw-indigo", name: "Raw Deep Indigo", primaryHex: "#1e2e4a" },
      { id: "vintage-wash", name: "Washed Slate Blue", primaryHex: "#496588" },
      { id: "sumi-black", name: "Sumi Ink Black", primaryHex: "#202226" },
    ],
    availableSizes: ALL_SIZES,
    sizeChart: MEN_SIZE_CHART,
    tags: ["Jeans", "Denim", "Pants", "Unisex"],
  },
  {
    id: "sm-tailored-wool-blazer",
    shopId: "sartoria-milano",
    name: "Brera Super-130s Navy Wool Blazer",
    subtitle: "Unstructured Italian wool jacket with soft shoulder",
    description:
      "Hand-finished Milanese tailoring in breathable Super-130s worsted wool with subtle pinstripe texture.",
    category: "outerwear",
    slot: "outerwear",
    gender: "male",
    priceUsd: 425,
    fabricType: "wool-twill",
    fabricLabel: "100% Super-130s Italian Virgin Wool",
    silhouette: "tailored-blazer",
    imageUrl: "/images/products/sm-tailored-wool-blazer.jpg",
    colorways: [
      {
        id: "midnight-navy",
        name: "Midnight Navy",
        primaryHex: "#1b2842",
        pattern: "pinstripe",
        secondaryHex: "#44587c",
      },
      { id: "espresso-wool", name: "Espresso Wool", primaryHex: "#3d2d25" },
      { id: "stone-taupe", name: "Milanese Stone", primaryHex: "#9b9284" },
    ],
    availableSizes: ALL_SIZES,
    sizeChart: MEN_SIZE_CHART,
    featured: true,
    tags: ["Blazer", "Suit", "Wool"],
  },
  {
    id: "sm-pleated-wool-trousers",
    shopId: "sartoria-milano",
    name: "Via Montenapoleone Tailored Trousers",
    subtitle: "Crisp front-creased straight wool dress pants",
    description:
      "Medium-rise tailored trousers engineered for clean vertical drape from hip to ankle.",
    category: "bottoms",
    slot: "bottom",
    gender: "unisex",
    priceUsd: 220,
    fabricType: "wool-twill",
    fabricLabel: "100% Italian Worsted Wool",
    silhouette: "tailored-trousers",
    imageUrl: "/images/products/sm-pleated-wool-trousers.jpg",
    colorways: [
      { id: "charcoal", name: "Slate Charcoal", primaryHex: "#2a2d33" },
      { id: "navy", name: "Deep Navy", primaryHex: "#1c273d" },
      { id: "sand", name: "Warm Sand", primaryHex: "#c2b39c" },
    ],
    availableSizes: ALL_SIZES,
    sizeChart: MEN_SIZE_CHART,
    tags: ["Trousers", "Pants", "Tailored"],
  },
];

let customShopsRegistry: FashionShop[] = [];
let customProductsRegistry: MarketplaceProduct[] = [];

export function syncCustomCatalog(
  shops: FashionShop[],
  products: MarketplaceProduct[]
) {
  customShopsRegistry = shops;
  customProductsRegistry = products;
}

export function getAllShops(): FashionShop[] {
  return [...customShopsRegistry, ...FASHION_SHOPS];
}

export function getAllProducts(): MarketplaceProduct[] {
  return [...customProductsRegistry, ...MARKETPLACE_PRODUCTS];
}

export function getShopById(shopId: string): FashionShop | undefined {
  return (
    customShopsRegistry.find((s) => s.id === shopId) ??
    FASHION_SHOPS.find((s) => s.id === shopId)
  );
}

export function getProductById(
  productId: string
): MarketplaceProduct | undefined {
  return (
    customProductsRegistry.find((p) => p.id === productId) ??
    MARKETPLACE_PRODUCTS.find((p) => p.id === productId)
  );
}
