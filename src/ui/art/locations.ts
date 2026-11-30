/** 地点线稿插画（每张 1024×1024，黑底线稿） */
export const LOCATION_ART: Record<string, string> = {
  tavern: 'img/locations/tavern.jpg',
  brothel: 'img/locations/brothel.png',
  escort: 'img/locations/escort.png',
  yamen: 'img/locations/yamen.png',
  study: 'img/locations/study.png',
  casino: 'img/locations/casino.png',
  black_market: 'img/locations/black_market.jpg',
};

export function locationArtUrl(locationId: string): string | null {
  return LOCATION_ART[locationId] ?? null;
}
