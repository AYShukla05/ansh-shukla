const SOFTWARE_GPU_RE =
  /swiftshader|llvmpipe|softpipe|software|microsoft basic render|mesa offscreen|angle.*warp/i

let cachedSupport: boolean | null = null
let cachedSoftware: boolean | null = null

function probeWebGL(): { supported: boolean; software: boolean } {
  if (typeof document === 'undefined') {
    return { supported: false, software: true }
  }
  try {
    const canvas = document.createElement('canvas')
    const gl =
      (canvas.getContext('webgl2', { failIfMajorPerformanceCaveat: false }) as WebGL2RenderingContext | null) ||
      (canvas.getContext('webgl', { failIfMajorPerformanceCaveat: false }) as WebGLRenderingContext | null)
    if (!gl) {
      return { supported: false, software: true }
    }
    let software = false
    try {
      const dbg = gl.getExtension('WEBGL_debug_renderer_info')
      const renderer = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) ?? '') : ''
      const vendor = dbg ? String(gl.getParameter(dbg.UNMASKED_VENDOR_WEBGL) ?? '') : ''
      software = SOFTWARE_GPU_RE.test(`${renderer} ${vendor}`)
    } catch {
      software = false
    }
    if (!software && typeof navigator !== 'undefined' && navigator.hardwareConcurrency > 0 && navigator.hardwareConcurrency <= 2) {
      software = true
    }
    gl.getExtension('WEBGL_lose_context')?.loseContext()
    return { supported: true, software }
  } catch {
    return { supported: false, software: true }
  }
}

/** Returns true when WebGL 1 or 2 is available in this browser (cached single probe). */
export function detectWebGLSupport(): boolean {
  if (cachedSupport === null) {
    const res = probeWebGL()
    cachedSupport = res.supported
    cachedSoftware = res.software
  }
  return cachedSupport
}

/** Returns true on software rasterizers (SwiftShader/llvmpipe/WARP) or tiny-core devices. */
export function detectSoftwareWebGL(): boolean {
  if (cachedSoftware === null) {
    const res = probeWebGL()
    cachedSupport = res.supported
    cachedSoftware = res.software
  }
  return cachedSoftware
}

/** Tests an already-created Three.js WebGL context for software rendering. */
export function isSoftwareWebGLContext(ctx: WebGLRenderingContext | WebGL2RenderingContext): boolean {
  try {
    const dbg = ctx.getExtension('WEBGL_debug_renderer_info')
    if (dbg) {
      const renderer = String(ctx.getParameter(dbg.UNMASKED_RENDERER_WEBGL) ?? '')
      if (SOFTWARE_GPU_RE.test(renderer)) return true
    }
  } catch {
    // Ignore restricted debug-info reads
  }
  return detectSoftwareWebGL()
}
