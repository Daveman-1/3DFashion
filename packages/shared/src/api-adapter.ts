import type { AvatarModelManifest, BodyMeasurements } from "./avatar";

export interface SavedCustomerAvatar {
  id: string;
  userId: string;
  baseModelId: string;
  measurements: BodyMeasurements;
  morphWeights: Record<string, number>;
  skinToneHex?: string;
  hairstyleId?: string;
  updatedAt: string;
}

/**
 * Pluggable backend adapter contract.
 * Allows plugging into an existing REST/GraphQL backend or our modular
 * PostgreSQL API in Phase 2+ without changing 3D client components.
 */
export interface MarketplaceBackendAdapter {
  listBaseAvatars(): Promise<AvatarModelManifest[]>;
  getCustomerAvatar(userId: string): Promise<SavedCustomerAvatar | null>;
  saveCustomerAvatar(avatar: SavedCustomerAvatar): Promise<SavedCustomerAvatar>;
}
