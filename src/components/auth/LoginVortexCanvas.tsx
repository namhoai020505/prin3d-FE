import { useEffect, useRef } from 'react';

export type VortexStage = 'idle' | 'confirmed' | 'collapsing' | 'logo' | 'docking';

export interface LoginVortexCanvasProps {
  stage: VortexStage;
  isDark: boolean;
  dockOffsetX?: number;
  dockOffsetY?: number;
}

const VERTEX_SHADER = `
attribute vec2 aPos;
void main() {
  gl_Position = vec4(aPos, 0.0, 1.0);
}
`;

// Fluid Twin-Arm Silk Vortex Shader (Vermilion #B83B2A + Luminous Cream #F6F3EE)
const FRAGMENT_SHADER = `
precision highp float;

uniform vec2 uResolution;
uniform float uTime;
uniform float uSpin;
uniform float uFlow;
uniform float uCollapse;   // 0 = enveloping card, 1 = tight vortex around 104px logo
uniform float uIrisNorm;   // normalized eye radius (px / minDim)
uniform float uDark;       // 0 = Light Vermilion/Cream, 1 = Dark Crimson/Ivory
uniform float uFade;       // 1 = opaque solid stage, 0 = dissolved during docking
uniform vec2 uEyeOffset;   // normalized eye center offset (tracks orb slightly during docking)

// Smooth value noise & 4-octave FBM for organic silk filaments
float hash21(vec2 p) {
  p = fract(p * vec2(234.34, 435.345));
  p += dot(p, p + 34.23);
  return fract(p.x * p.y);
}

float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = hash21(i);
  float b = hash21(i + vec2(1.0, 0.0));
  float c = hash21(i + vec2(0.0, 1.0));
  float d = hash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

float fbm(vec2 p) {
  float v = 0.0;
  float amp = 0.52;
  mat2 rot = mat2(0.80, 0.60, -0.60, 0.80);
  for (int i = 0; i < 4; i++) {
    v += amp * vnoise(p);
    p = rot * p * 2.04 + vec2(1.7, 9.2);
    amp *= 0.5;
  }
  return v;
}

void main() {
  float minDim = min(uResolution.x, uResolution.y);
  vec2 uv = (gl_FragCoord.xy - 0.5 * uResolution) / minDim;
  uv -= uEyeOffset;

  float r = length(uv);
  float a = atan(uv.y, uv.x);

  // Dynamic vortex geometry: tightens dramatically into the logo eye on collapse
  float eyeR = max(0.045, uIrisNorm);
  float distFromRim = max(0.0, r - eyeR * 0.82);

  // Stronger logarithmic + radial spiral twist as collapse intensifies
  float twistPower = mix(3.8, 7.2, uCollapse);
  float logTwist = twistPower * log(distFromRim + 0.13) - mix(1.35, 3.1, uCollapse) / (distFromRim + 0.24);
  float swirlAngle = a - logTwist - uSpin;

  // Domain-warped radial flow sucking filaments continuously inward toward center
  vec2 polarNoiseCoord = vec2(
    cos(swirlAngle) * (1.2 + distFromRim * 2.4),
    sin(swirlAngle) * (1.2 + distFromRim * 2.4)
  );
  float warp = fbm(polarNoiseCoord + vec2(uFlow * 0.42, -uFlow * 0.28));
  float warp2 = fbm(polarNoiseCoord * 1.9 - vec2(uFlow * 0.65, uFlow * 0.35) + warp * 1.3);

  // Two sweeping S-curve outer ribbons + fine multi-ring inner silk filaments
  float armAngle = swirlAngle + warp * 1.55;
  float arm2 = cos(armAngle * 2.0);
  float arm3 = cos(armAngle * 3.0 - warp2 * 1.8);
  float fineRings = cos(distFromRim * mix(22.0, 38.0, uCollapse) + uFlow * 3.2 - armAngle * 2.0 + warp * 2.8);

  // Twin intertwined color streams (just like red/blue reference, re-engineered in Cream & Vermilion)
  // Stream A: Luminous Vermilion / Cinnabar silk ribbons
  float redStrand = smoothstep(0.08, 0.92, 0.52 + 0.48 * arm2) * smoothstep(-0.15, 0.88, 0.5 + 0.5 * fineRings);
  float redCoreHairline = pow(clamp(0.5 + 0.5 * cos(armAngle * 2.0 + warp2 * 2.2), 0.0, 1.0), 3.0)
                        * smoothstep(0.15, 0.95, 0.5 + 0.5 * arm3);

  // Stream B: Warm Cream Paper (#F6F3EE) silk ribbons counter-phased by PI
  float creamAngle = armAngle + 3.14159265;
  float creamPhase = 0.5 + 0.5 * cos(creamAngle * 2.0);
  float creamFine = 0.5 + 0.5 * cos(distFromRim * mix(26.0, 44.0, uCollapse) + uFlow * 3.6 - creamAngle * 2.0 + warp2 * 3.1);
  float creamStrand = smoothstep(0.20, 0.96, creamPhase) * smoothstep(0.05, 0.92, creamFine);
  float creamSilkGlow = pow(clamp(creamStrand, 0.0, 1.0), 1.65);
  float creamSharpHighlight = pow(clamp(creamPhase * creamFine, 0.0, 1.0), 3.6);

  // Radial envelope: intense luminous swirl hugging the eye rim + sweeping diagonal outer arms fading into rich velvety corners
  float rimBand = exp(-pow((distFromRim - mix(0.08, 0.06, uCollapse)) / mix(0.28, 0.22, uCollapse), 2.0));
  float sweepArms = pow(clamp(0.5 + 0.5 * cos(a * 2.0 - r * 2.2 + warp * 1.15 - uSpin * 0.45), 0.0, 1.0), 2.1);
  float cornerVignette = smoothstep(1.22, 0.24, r);
  float outerSweep = cornerVignette * (0.20 + 0.80 * sweepArms);
  float energyMask = clamp(rimBand * 1.12 + outerSweep * mix(0.86, 0.62, uCollapse), 0.0, 1.22);

  // Boost luminous intensity as vortex accelerates into the logo eye
  float collapseBoost = 1.0 + uCollapse * 0.48;

  // Brand Palette: Light Mode (Deep Lacquer Vermilion -> #B83B2A -> Luminous Cream #F6F3EE)
  vec3 deepBgLight      = vec3(0.22, 0.042, 0.030);  // #380B08 rich velvety lacquer corners for reference-grade contrast
  vec3 midVermilion     = vec3(0.722, 0.231, 0.165); // #B83B2A THE BOYS signature vermilion
  vec3 hotCinnabar      = vec3(0.925, 0.335, 0.235); // #EC553C luminous vermilion ribbon highlight
  vec3 warmCream        = vec3(0.965, 0.953, 0.933); // #F6F3EE cream paper
  vec3 brightIvory      = vec3(1.000, 0.988, 0.965); // #FFFCF6 specular cream silk filament

  // Brand Palette: Dark Mode (Obsidian Crimson -> Ember Vermilion #E05A47 -> Warm Cream)
  vec3 deepBgDark       = vec3(0.075, 0.025, 0.028); // #130607
  vec3 midVermilionDark = vec3(0.52, 0.14, 0.10);
  vec3 hotCinnabarDark  = vec3(0.878, 0.353, 0.278); // #E05A47
  vec3 warmCreamDark    = vec3(0.93, 0.87, 0.79);
  vec3 brightIvoryDark  = vec3(0.99, 0.95, 0.90);

  vec3 cBg   = mix(deepBgLight, deepBgDark, uDark);
  vec3 cMid  = mix(midVermilion, midVermilionDark, uDark);
  vec3 cHot  = mix(hotCinnabar, hotCinnabarDark, uDark);
  vec3 cCream = mix(warmCream, warmCreamDark, uDark);
  vec3 cSpec = mix(brightIvory, brightIvoryDark, uDark);

  // Base solid lacquer radial gradient (velvety deep crimson eye behind card -> warm vermilion -> deep corners)
  float radialBg = smoothstep(1.25, 0.14, r);
  vec3 col = mix(cBg, cMid, radialBg * mix(0.84, 0.64, uDark));

  // Add swirling vermilion ribbons
  float redEnergy = (redStrand * 0.85 + redCoreHairline * 0.95) * energyMask * collapseBoost;
  col = mix(col, cMid * 1.15, clamp(redEnergy * 0.55, 0.0, 0.85));
  col += cHot * clamp(redEnergy * 0.62, 0.0, 0.95);

  // Add intertwined luminous cream silk ribbons
  float creamEnergy = (creamSilkGlow * 0.92 + creamSharpHighlight * 1.15) * energyMask * collapseBoost;
  col = mix(col, cCream, clamp(creamEnergy * 0.78, 0.0, 0.94));
  col += cSpec * clamp(creamSharpHighlight * energyMask * 0.55 * collapseBoost, 0.0, 0.65);

  // Calm deeper eye behind the floating card in idle; blooms into bright vortex halo when swirling into logo
  float calmCenter = smoothstep(eyeR * 1.15, eyeR * 0.18, r) * (1.0 - uCollapse);
  col = mix(col, cBg * 1.08, calmCenter * 0.68);

  // Glowing tight vortex halo hugging the center orb during collapse & logo stages
  float tightHalo = exp(-pow((r - eyeR * 1.06) / (0.048 + 0.035 * (1.0 - uCollapse)), 2.0));
  float haloRipple = 0.68 + 0.32 * cos(a * 4.0 - uSpin * 2.2 + warp * 3.0);
  col += mix(cHot, cCream, 0.58) * tightHalo * haloRipple * (0.14 + 0.72 * uCollapse);

  // Subtle inward-sucking energy filaments around center eye once login succeeds
  float innerSwirl = smoothstep(eyeR * 2.4, eyeR * 0.85, r) * smoothstep(eyeR * 0.72, eyeR * 1.02, r);
  float innerStrands = pow(clamp(0.5 + 0.5 * cos(a * 6.0 - log(r + 0.05) * 10.0 - uSpin * 1.8), 0.0, 1.0), 3.0);
  col += cSpec * innerSwirl * innerStrands * (0.08 + 0.72 * uCollapse);

  // Soft tone-mapping so cream highlights stay creamy and never clip harsh white
  col = col / (1.0 + col * 0.14);

  gl_FragColor = vec4(col, uFade);
}
`;

function compileShader(gl: WebGLRenderingContext, type: number, source: string) {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

export function LoginVortexCanvas({
  stage,
  isDark,
  dockOffsetX = 0,
  dockOffsetY = 0,
}: LoginVortexCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef({
    stage,
    isDark,
    dockOffsetX,
    dockOffsetY,
  });

  useEffect(() => {
    stateRef.current = {
      stage,
      isDark,
      dockOffsetX,
      dockOffsetY,
    };
  }, [stage, isDark, dockOffsetX, dockOffsetY]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const gl =
      (canvas.getContext('webgl', { alpha: true, antialias: true, premultipliedAlpha: false }) as WebGLRenderingContext | null) ||
      (canvas.getContext('experimental-webgl', { alpha: true, antialias: true }) as WebGLRenderingContext | null);

    if (!gl) {
      return;
    }

    const vs = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER);
    const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
    if (!vs || !fs) return;

    const program = gl.createProgram();
    if (!program) return;
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      gl.deleteProgram(program);
      return;
    }

    const posBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, posBuffer);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
      gl.STATIC_DRAW
    );

    const aPos = gl.getAttribLocation(program, 'aPos');
    const uResolution = gl.getUniformLocation(program, 'uResolution');
    const uTime = gl.getUniformLocation(program, 'uTime');
    const uSpin = gl.getUniformLocation(program, 'uSpin');
    const uFlow = gl.getUniformLocation(program, 'uFlow');
    const uCollapse = gl.getUniformLocation(program, 'uCollapse');
    const uIrisNorm = gl.getUniformLocation(program, 'uIrisNorm');
    const uDark = gl.getUniformLocation(program, 'uDark');
    const uFade = gl.getUniformLocation(program, 'uFade');
    const uEyeOffset = gl.getUniformLocation(program, 'uEyeOffset');

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.75);
      const w = Math.max(1, Math.floor(window.innerWidth * dpr));
      const h = Math.max(1, Math.floor(window.innerHeight * dpr));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      gl.viewport(0, 0, w, h);
    };

    resize();
    window.addEventListener('resize', resize);

    let rafId = 0;
    let lastTs = performance.now();
    let elapsed = 0;
    // Start at a balanced static composition angle
    let spinAccum = 0.65;
    let flowAccum = 0.4;
    let curCollapse = 0;
    let curIrisNorm = 0.21;
    let curDark = stateRef.current.isDark ? 1 : 0;
    let curFade = 1;
    let curEyeX = 0;
    let curEyeY = 0;

    const render = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;

      const s = stateRef.current;
      const minCssDim = Math.max(1, Math.min(window.innerWidth, window.innerHeight));
      const targetCollapse =
        s.stage === 'collapsing' || s.stage === 'logo' || s.stage === 'docking' ? 1 : 0;
      const targetIrisNorm =
        s.stage === 'collapsing' || s.stage === 'logo'
          ? 52 / minCssDim
          : s.stage === 'docking'
            ? 22 / minCssDim
            : 0.21;
      const targetDark = s.isDark ? 1 : 0;
      const targetFade = s.stage === 'docking' ? 0 : 1;

      // Completely STATIC in 'idle'; swirls inward only when authentication succeeds!
      const spinVel =
        s.stage === 'idle'
          ? 0
          : s.stage === 'confirmed'
            ? 1.8
            : s.stage === 'collapsing'
              ? 6.8
              : s.stage === 'logo'
                ? 3.2
                : 4.8;

      const flowVel =
        s.stage === 'idle'
          ? 0
          : s.stage === 'confirmed'
            ? 1.2
            : s.stage === 'collapsing'
              ? 5.2
              : s.stage === 'logo'
                ? 2.1
                : 3.8;

      if (s.stage !== 'idle') {
        elapsed += dt;
      }
      spinAccum += dt * spinVel;
      flowAccum += dt * flowVel;

      // Smooth exponential damping
      const kCollapse = s.stage === 'collapsing' ? 9.5 : 7.0;
      curCollapse += (targetCollapse - curCollapse) * (1 - Math.exp(-dt * kCollapse));
      curIrisNorm += (targetIrisNorm - curIrisNorm) * (1 - Math.exp(-dt * (s.stage === 'collapsing' ? 9.5 : 7.5)));
      curDark += (targetDark - curDark) * (1 - Math.exp(-dt * 8.0));
      curFade += (targetFade - curFade) * (1 - Math.exp(-dt * 6.5));

      const targetEyeX = s.stage === 'docking' ? s.dockOffsetX / minCssDim : 0;
      const targetEyeY = s.stage === 'docking' ? -s.dockOffsetY / minCssDim : 0;
      curEyeX += (targetEyeX - curEyeX) * (1 - Math.exp(-dt * 7.5));
      curEyeY += (targetEyeY - curEyeY) * (1 - Math.exp(-dt * 7.5));

      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

      gl.useProgram(program);
      gl.bindBuffer(gl.ARRAY_BUFFER, posBuffer);
      gl.enableVertexAttribArray(aPos);
      gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

      gl.uniform2f(uResolution, canvas.width, canvas.height);
      gl.uniform1f(uTime, elapsed);
      gl.uniform1f(uSpin, spinAccum);
      gl.uniform1f(uFlow, flowAccum);
      gl.uniform1f(uCollapse, curCollapse);
      gl.uniform1f(uIrisNorm, curIrisNorm);
      gl.uniform1f(uDark, curDark);
      gl.uniform1f(uFade, curFade);
      gl.uniform2f(uEyeOffset, curEyeX, curEyeY);

      gl.drawArrays(gl.TRIANGLES, 0, 6);
      rafId = window.requestAnimationFrame(render);
    };

    rafId = window.requestAnimationFrame(render);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      gl.deleteBuffer(posBuffer);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      gl.deleteProgram(program);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      data-login-vortex={stage}
      className="pointer-events-none fixed inset-0 h-full w-full"
    />
  );
}

export default LoginVortexCanvas;
