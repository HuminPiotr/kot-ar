// Vertical field of view of what the screen shows of the camera picture.
// The video is drawn with object-fit: cover, so the screen sees a crop of it;
// `longSideFovDeg` is the camera's angle across the picture's longer side.
export function coverFovY({ videoW, videoH, screenW, screenH, longSideFovDeg }) {
  const vw = videoW || screenW, vh = videoH || screenH;
  const half = (longSideFovDeg * Math.PI) / 360;
  const focalVideoPx = Math.max(vw, vh) / 2 / Math.tan(half);
  const cover = Math.max(screenW / vw, screenH / vh);
  return (2 * Math.atan(screenH / 2 / (focalVideoPx * cover)) * 180) / Math.PI;
}
