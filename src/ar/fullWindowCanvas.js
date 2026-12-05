// Keeps 8th Wall's canvas filling the window at the right resolution.
// Ported from XRExtras.FullWindowCanvas (8thwall/8thwall, packages/xrextras):
//   Copyright 2026 Niantic Spatial, Inc. — MIT licence (full text in /LICENSES.txt).
// The canvas must never be larger than the (cropped) camera picture: a canvas sized
// to the screen's full pixel resolution made the camera feed render zoomed and offset.

// Canvas size for a window of innerW×innerH CSS px and a camera picture videoW×videoH.
export function canvasSizeFor({ innerW, innerH, dpr, videoW, videoH }) {
  const ww = innerW * dpr, wh = innerH * dpr;
  // portrait-orientation window and video
  const ph = Math.max(ww, wh), pw = Math.min(ww, wh), pa = ph / pw;
  const pvh = Math.max(videoW, videoH), pvw = Math.min(videoW, videoH);
  // cropped video that fills the screen, assuming the width is cropped
  let ch = pvh, cw = Math.round(pvh / pa);
  if (cw > pvw) { cw = pvw; ch = Math.round(pvw * pa); } // crop from the top instead
  if (cw > pw || ch > ph) { cw = pw; ch = ph; }          // never above screen resolution
  return ww > wh ? { w: ch, h: cw } : { w: cw, h: ch };
}

export function fullWindowCanvasModule() {
  let canvas = null, orientation = 0;
  const video = { w: 0, h: 0 };
  const style = { width: '100%', height: '100%', margin: '0px', padding: '0px', border: '0px', display: 'block' };

  const fill = () => {
    if (!canvas || !video.w || !video.h) return;
    const ww = innerWidth, wh = innerHeight;
    // wait for an orientation change to reach the window size
    if (((orientation === 0 || orientation === 180) && ww > wh) || ((orientation === 90 || orientation === -90) && wh > ww)) {
      requestAnimationFrame(fill);
      return;
    }
    const { w, h } = canvasSizeFor({ innerW: ww, innerH: wh, dpr: devicePixelRatio, videoW: video.w, videoH: video.h });
    Object.assign(canvas.style, style);
    canvas.width = w;
    canvas.height = h;
  };
  const setVideo = ({ videoWidth, videoHeight }) => { if (videoWidth && videoHeight) { video.w = videoWidth; video.h = videoHeight; } };

  return {
    name: 'kot-fullwindowcanvas',
    onAttach: (a) => { canvas = a.canvas; orientation = a.orientation; setVideo(a); fill(); },
    onDetach: () => { canvas = null; },
    onCameraStatusChange: ({ status, video: v }) => { if (status === 'hasVideo' && v) setVideo(v); },
    onDeviceOrientationChange: (a) => { orientation = a.orientation; fill(); },
    onVideoSizeChange: (a) => { setVideo(a); fill(); },
    onCanvasSizeChange: fill,
    onUpdate: () => { if (canvas && (canvas.style.width !== style.width || canvas.style.height !== style.height)) fill(); },
  };
}
