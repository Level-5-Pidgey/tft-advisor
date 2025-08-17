// Asset image service that uses the TFT data to get proper image paths
import type { TFTData } from '../types/tft';

/** Get champion image URL from TFT data */
export function getChampionImageUrl(championKey: string, tftData: TFTData): string | null {
	const champion = tftData.champions[championKey];
	if (!champion?.image?.full) {
		return null;
	}

	const imageName = champion.image.full;
	return `/assets/champions/${imageName}`;
}

/** Get item image URL from TFT data */
export function getItemImageUrl(itemKey: string, tftData: TFTData): string | null {
	const item = tftData.items[itemKey];
	if (!item?.image?.full) {
		return null;
	}

	const imageName = item.image.full;
	return `/assets/items/${imageName}`;
}

/** Get augment image URL from TFT data */
export function getAugmentImageUrl(augmentKey: string, tftData: TFTData): string | null {
	const augment = tftData.augments[augmentKey];
	if (!augment?.image?.full) {
		return null;
	}

	const imageName = augment.image.full;
	return `/assets/augments/${imageName}`;
}

/** Generic asset image URL getter */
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
