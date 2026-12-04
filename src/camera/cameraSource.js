// Rear camera into a <video> element; resumes after the tab comes back.

// `onLost` is called when the camera can't be reopened after the tab comes back.
export async function startRearCamera(videoEl, { onLost = () => {} } = {}) {
  if (!navigator.mediaDevices?.getUserMedia) throw new Error('no camera API');
  let stream = null;

  async function open() {
    stream = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } },
    });
    videoEl.srcObject = stream;
    videoEl.setAttribute('playsinline', '');
    videoEl.muted = true;
    await videoEl.play();
  }

  function stop() {
    stream?.getTracks().forEach((t) => t.stop());
    stream = null;
  }

  async function restart() {
    const live = stream?.getVideoTracks().some((t) => t.readyState === 'live');
    if (live) { try { await videoEl.play(); return; } catch { /* reopen below */ } }
    stop();
    await open();
  }

  await open();
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') restart().catch(() => { stop(); onLost(); });
  });
  return { stop, restart };
}
