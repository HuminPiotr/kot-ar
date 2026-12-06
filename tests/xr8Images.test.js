import { describe, it, expect, vi } from 'vitest';

function fakeEnv() {
  let modules = [], configured = {};
  const canvas = () => ({ width: 0, height: 0, style: {}, getContext: () => ({ putImageData() {}, setTransform() {}, drawImage() {} }) });
  globalThis.document = { createElement: canvas };
  globalThis.addEventListener = () => {}; globalThis.removeEventListener = () => {};
  globalThis.innerWidth = 390; globalThis.innerHeight = 844; globalThis.devicePixelRatio = 3;
  globalThis.window = globalThis; globalThis.THREE = {};
  globalThis.XR8 = {
    XrController: { configure(c) { Object.assign(configured, c); }, pipelineModule: () => ({}), updateCameraProjectionMatrix() {}, hitTest: () => [] },
    GlTextureRenderer: { pipelineModule: () => ({}) },
    Threejs: { pipelineModule: () => ({}), xrScene: () => ({ scene: {}, camera: { position: { set() {} }, quaternion: {} }, renderer: {} }) },
    CameraPixelArray: { pipelineModule: () => ({}) },
    addCameraPipelineModules: (m) => { modules = m; },
    run() { for (const m of modules) m.onStart?.(); },
    stop() {}, clearCameraPipelineModules() {},
  };
  return { configured, kot: () => modules.find((m) => m.name === 'kot') };
}

describe('startXr8 – karty', () => {
  it('przekazuje karty silnikowi i oddaje zdarzenia znalezienia/zgubienia', async () => {
    const env = fakeEnv();
    const { startXr8 } = await import('../src/ar/xr8Source.js');
    const xr = await startXr8({ canvas: {}, imageTargets: [{ name: 'kolko', src: '/targets/kolko.png', width: 960, height: 1280 }] });
    const t = env.configured.imageTargetData;
    expect(t).toHaveLength(1);
    expect(t[0]).toMatchObject({ name: 'kolko', imagePath: '/targets/kolko.png', type: 'PLANAR' });
    expect(t[0].properties).toMatchObject({ width: 960, height: 1280, originalWidth: 960, originalHeight: 1280, isRotated: false });
    const seen = vi.fn();
    xr.onImage(seen);
    const l = (ev) => env.kot().listeners.find((x) => x.event === ev).process;
    l('reality.imagefound')({ detail: { name: 'kolko', position: { x: 1, y: 0, z: -1 } } });
    l('reality.imagelost')({ detail: { name: 'kolko' } });
    expect(seen).toHaveBeenNthCalledWith(1, 'found', expect.objectContaining({ name: 'kolko' }));
    expect(seen).toHaveBeenNthCalledWith(2, 'lost', expect.objectContaining({ name: 'kolko' }));
  });
});
