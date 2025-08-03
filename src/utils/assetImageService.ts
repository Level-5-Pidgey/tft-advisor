// Asset image service that uses the TFT data to get proper image paths
import type { TFTData } from '../types/tft';

/**
 * Get the proper image URL for a champion
 */
export function getChampionImageUrl(championKey: string, tftData: TFTData): string | null {
  const champion = tftData.champions[championKey];
  if (!champion?.image?.full) {
    return null;
  }

  // Use public assets path
  const imageName = champion.image.full;
  return `/assets/extracted/champions/${imageName}`;
}

/**
 * Get the proper image URL for an item
 */
export function getItemImageUrl(itemKey: string, tftData: TFTData): string | null {
  const item = tftData.items[itemKey];
  if (!item?.image?.full) {
    return null;
  }

  // Use public assets path
  const imageName = item.image.full;
  return `/assets/extracted/items/${imageName}`;
}

/**
 * Get the proper image URL for an augment
 */
export function getAugmentImageUrl(augmentKey: string, tftData: TFTData): string | null {
  const augment = tftData.augments[augmentKey];
  if (!augment?.image?.full) {
    return null;
  }

  // Use public assets path
  const imageName = augment.image.full;
  return `/assets/extracted/augments/${imageName}`;
}

/**
 * Generic function to get any asset image URL
 */
export function getAssetImageUrl(
  type: 'champions' | 'items' | 'augments',
  key: string,
  tftData: TFTData
): string | null {
  switch (type) {
    case 'champions':
      return getChampionImageUrl(key, tftData);
    case 'items':
      return getItemImageUrl(key, tftData);
    case 'augments':
      return getAugmentImageUrl(key, tftData);
    default:
      return null;
  }
}