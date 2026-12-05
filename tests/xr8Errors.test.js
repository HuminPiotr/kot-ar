import { describe, it, expect, vi } from 'vitest';

// Minimal browser + 8th Wall fakes for startXr8 (node environment).
function fakeEnv() {
  let modules = [];
  const canvas = () => ({ width: 0, height: 0, style: {}, getContext: () => ({ putImageData() {}, setTransform() {}, drawImage() {} }) });
  globalThis.document = { createElement: canvas };
  globalThis.addEventListener = () => {}; globalThis.removeEventListener = () => {};
  globalThis.innerWidth = 390; globalThis.innerHeight = 844; globalThis.devicePixelRatio = 3;
  globalThis.window = globalThis;
  globalThis.THREE = {};
  globalThis.XR8 = {
    XrController: { configure() {}, pipelineModule: () => ({}), updateCameraProjectionMatrix() {}, hitTest: () => [] },
    GlTextureRenderer: { pipelineModule: () => ({}) },
    Threejs: { pipelineModule: () => ({}), xrScene: () => ({ scene: {}, camera: { position: { set() {} }, quaternion: {} }, renderer: {} }) },
    CameraPixelArray: { pipelineModule: () => ({}) },
    addCameraPipelineModules: (m) => { modules = m; },
    run() { for (const m of modules) m.onStart?.(); },
    stop() {}, clearCameraPipelineModules() {},
  };
  return { kot: () => modules.find((m) => m.name === 'kot') };
}

describe('startXr8 – błędy po starcie', () => {
  it('awaria kamery po starcie trafia do onError (nie znika po cichu)', async () => {
    const env = fakeEnv();
    const { startXr8 } = await import('../src/ar/xr8Source.js');
    const onError = vi.fn();
    await startXr8({ canvas: {}, onError });
    env.kot().onCameraStatusChange({ status: 'failed' });
    expect(onError).toHaveBeenCalledTimes(1);
    env.kot().onException(new Error('boom'));
    expect(onError).toHaveBeenCalledTimes(1); // once is enough
  });
});
