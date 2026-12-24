import { setConsoleFunction, type WebGPURenderer } from 'three/webgpu';

type Report = (error: Error) => void;

export function reportLostGraphics(renderer: WebGPURenderer, report: Report) {
  renderer.domElement.addEventListener('webglcontextlost', () => {
    report(new Error('Graphics context lost'));
  });

  // When iOS kills the graphics process, three.js takes it for a deliberate end.
  const { device } = renderer.backend as { device?: GPUDevice };
  void device?.lost.then(({ message }) => report(new Error(`Graphics device lost: ${message}`)));
}

export function reportLoggedErrors(report: Report) {
  // three.js only logs rejected shaders.
  setConsoleFunction((type, message, ...details) => {
    console[type](message, ...details);
    if (type === 'error') report(new Error(message));
  });
}
