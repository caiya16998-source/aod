import * as THREE from 'three';

export interface WebGLCapabilityReport {
  supported: boolean;
  isSoftwareGl: boolean;
  rendererLabel: string;
}

let cachedCapability: WebGLCapabilityReport | null = null;

/**
 * 检测浏览器 WebGL2 能力与软件渲染器（SwiftShader/llvmpipe/WARP 等）。
 * 仅用于渲染开销调节（像素比、抗锯齿、阴影、帧步进），不改变场景逻辑。
 */
export function detectWebGLCapability(): WebGLCapabilityReport {
  if (cachedCapability) {
    return cachedCapability;
  }

  if (typeof document === 'undefined') {
    cachedCapability = {
      supported: false,
      isSoftwareGl: true,
      rendererLabel: 'unavailable',
    };
    return cachedCapability;
  }

  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) {
      cachedCapability = {
        supported: false,
        isSoftwareGl: true,
        rendererLabel: 'no-webgl',
      };
      return cachedCapability;
    }

    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? 'unknown');
    gl.getExtension('WEBGL_lose_context')?.loseContext();

    const isSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    cachedCapability = {
      supported: true,
      isSoftwareGl,
      rendererLabel: gpu,
    };
    return cachedCapability;
  } catch {
    cachedCapability = {
      supported: false,
      isSoftwareGl: true,
      rendererLabel: 'probe-failed',
    };
    return cachedCapability;
  }
}

/**
 * 递归释放 Three.js 对象树中的几何体、材质与纹理资源，防止场景切换内存泄漏。
 */
export function disposeObject3D(root: THREE.Object3D): void {
  root.traverse((node) => {
    const mesh = node as THREE.Mesh;
    if (mesh.geometry && typeof mesh.geometry.dispose === 'function') {
      mesh.geometry.dispose();
    }
    if (mesh.material) {
      const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const mat of materials) {
        disposeMaterial(mat);
      }
    }
  });
}

function disposeMaterial(material: THREE.Material): void {
  const matRecord = material as unknown as Record<string, unknown>;
  for (const key of Object.keys(matRecord)) {
    const value = matRecord[key];
    if (value && typeof value === 'object' && 'isTexture' in value) {
      (value as THREE.Texture).dispose();
    }
  }
  material.dispose();
}
