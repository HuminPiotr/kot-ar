// Maps hand points from video space to the screen and checks the cat hit zone.

// Video drawn with CSS `object-fit: cover`, rear camera (not mirrored).
export function videoToScreen(pt, video, screen) {
  const scale = Math.max(screen.w / video.w, screen.h / video.h);
  const drawnW = video.w * scale, drawnH = video.h * scale;
  const offX = (screen.w - drawnW) / 2, offY = (screen.h - drawnH) / 2;
  return { x: offX + pt.x * drawnW, y: offY + pt.y * drawnH };
}

// Cat rectangle grown by marginRatio of its own size on every side.
export function isNearCat(p, rect, marginRatio = 0.5) {
  const mx = rect.w * marginRatio, my = rect.h * marginRatio;
  return p.x >= rect.x - mx && p.x <= rect.x + rect.w + mx &&
         p.y >= rect.y - my && p.y <= rect.y + rect.h + my;
}
