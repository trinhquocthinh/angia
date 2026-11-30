import type { BodyRegion, BodySide } from '@angia/contracts';

const BODY_REGION_ICONS: Record<BodyRegion, string> = {
  head: '/images/pain-regions/head.svg',
  neck: '/images/pain-regions/neck.svg',
  chest: '/images/pain-regions/chest.svg',
  abdomen: '/images/pain-regions/abdomen.svg',
  upper_back: '/images/pain-regions/upper_back.svg',
  lower_back: '/images/pain-regions/lower_back.svg',
  pelvis: '/images/pain-regions/pelvis.svg',
  shoulder: '/images/pain-regions/shoulder.svg',
  upper_arm: '/images/pain-regions/upper_arm.svg',
  elbow: '/images/pain-regions/elbow.svg',
  forearm: '/images/pain-regions/forearm.svg',
  wrist: '/images/pain-regions/wrist.svg',
  hand: '/images/pain-regions/hand.svg',
  hip: '/images/pain-regions/hip.svg',
  buttock: '/images/pain-regions/buttock.svg',
  thigh: '/images/pain-regions/thigh.svg',
  knee: '/images/pain-regions/knee.svg',
  shin: '/images/pain-regions/shin.svg',
  calf: '/images/pain-regions/calf.svg',
  ankle: '/images/pain-regions/ankle.svg',
  foot: '/images/pain-regions/foot.svg',
};

/** Trả về đường dẫn icon 3D tương ứng với từng vùng cơ thể trong contracts. */
export function bodyRegionIconSrc(region: BodyRegion): string {
  return BODY_REGION_ICONS[region];
}

/** Icon vẽ mặc định theo bên phải; lật ngang nhẹ khi người dùng chọn bên trái để phân biệt trực quan. */
export function shouldMirrorBodyRegionIcon(side?: BodySide): boolean {
  return side === 'left';
}
