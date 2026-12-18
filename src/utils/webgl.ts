export interface WebGLCapabilityReport {
  supported: boolean;
  isSoftwareGl: boolean;
  rendererLabel: string;
}

let cachedCapability: WebGLCapabilityReport | null = null;

/**
 * 轻量浏览器图形环境探针（保留用于诊断信息与动效降级判断，零外部依赖）。
 */
export function detectWebGLCapability(): WebGLCapabilityReport {
  if (cachedCapability) {
    return cachedCapability;
  }

  if (typeof document === 'undefined') {
    cachedCapability = {
      supported: false,
      isSoftwareGl: true,
      rendererLabel: 'headless',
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
        rendererLabel: '2d-image-stage',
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
      rendererLabel: '2d-image-stage',
    };
    return cachedCapability;
  }
}
