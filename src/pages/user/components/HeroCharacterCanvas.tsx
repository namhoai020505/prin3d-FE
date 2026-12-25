import { useEffect, useRef, useState } from 'react';

interface HeroCharacterCanvasProps {
  videoSrc: string;
  backgroundSrc?: string;
  className?: string;
}

// Empirically measured from hero_character.mp4 (4.04s, 1920x1080).
// t = 0.00s looks far left; t = 1.73s looks dead straight at camera; t = 3.85s looks far right.
const MIN_TIME = 0.0;
const STRAIGHT_TIME = 1.73;
const MAX_TIME = 3.85;

const VERTEX_SHADER = `
  attribute vec2 a_pos;
  varying vec2 v_uv;
  void main() {
    v_uv = vec2(a_pos.x * 0.5 + 0.5, 0.5 - a_pos.y * 0.5);
    gl_Position = vec4(a_pos, 0.0, 1.0);
  }
`;

// Pure 1D horizontal turnaround composited cleanly over the custom Starry Night backdrop.
// Zero eye/face warping so the original 3D character render stays 100% crisp and undistorted.
const FRAGMENT_SHADER = `
  precision mediump float;
  varying vec2 v_uv;
  uniform sampler2D u_video;
  uniform sampler2D u_bg;
  uniform vec2 u_resolution;
  uniform vec2 u_videoSize;
  uniform vec2 u_bgSize;
  uniform float u_bgReady;

  vec3 sampleBackdrop(vec2 uv) {
    if (u_bgReady > 0.5 && u_bgSize.x > 1.0 && u_bgSize.y > 1.0) {
      float canvasAspect = u_resolution.x / max(u_resolution.y, 1.0);
      float bgAspect = u_bgSize.x / max(u_bgSize.y, 1.0);
      vec2 buv = uv;
      if (canvasAspect > bgAspect) {
        float scale = canvasAspect / bgAspect;
        buv.y = (buv.y - 0.5) / scale + 0.5;
      } else {
        float scale = bgAspect / canvasAspect;
        // Center the swirling sky & moon cleanly behind the character
        // while naturally cropping the far bottom-right corner edge.
        buv.x = (buv.x - 0.5) / scale + 0.50;
      }
      return texture2D(u_bg, clamp(buv, 0.0, 1.0)).rgb;
    }

    // Warm cream-clay fallback while background image decodes
    float dist = length((uv - vec2(0.50, 0.43)) * vec2(1.05, 0.95));
    vec3 studioCenter = vec3(0.953, 0.925, 0.886);
    vec3 studioEdge   = vec3(0.886, 0.831, 0.765);
    return mix(studioCenter, studioEdge, smoothstep(0.08, 0.92, dist));
  }

  void main() {
    vec3 bg = sampleBackdrop(v_uv);

    // Map stage UV -> 16:9 video UV centered cleanly on the character head (u = 0.745)
    float canvasAspect = u_resolution.x / max(u_resolution.y, 1.0);
    float videoAspect = u_videoSize.x / max(u_videoSize.y, 1.0);
    vec2 uv = v_uv;

    if (canvasAspect > videoAspect) {
      float scale = canvasAspect / videoAspect;
      uv.y = (uv.y - 0.5) / scale + 0.5;
    } else {
      float scale = videoAspect / canvasAspect;
      uv.x = (uv.x - 0.5) / (scale * 0.94) + 0.745;
      uv.y = (uv.y - 0.5) / 0.94 + 0.50;
    }

    if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) {
      gl_FragColor = vec4(bg, 1.0);
      return;
    }

    vec3 col = texture2D(u_video, uv).rgb;
    float maxRG = max(col.r, col.g);
    float blueDiff = col.b - maxRG;
    float lum = dot(col, vec3(0.299, 0.587, 0.114));

    // Relative blue dominance keys both mid-navy and ultra-dark vignette corners cleanly
    float relBlue = blueDiff / max(col.b, 0.015);
    float isNavy = smoothstep(0.03, 0.18, relBlue) * smoothstep(0.001, 0.012, blueDiff);
    float isDarkNavyCorner = (1.0 - smoothstep(0.025, 0.105, lum)) * smoothstep(-0.008, 0.010, col.b - col.r);
    float isNotBrightEye = 1.0 - smoothstep(0.54, 0.72, lum);

    float rawBgMask = clamp(max(isNavy * isNotBrightEye, isDarkNavyCorner), 0.0, 1.0);
    float bgMask = smoothstep(0.10, 0.55, rawBgMask);
    float fgAlpha = 1.0 - bgMask;

    // Suppress blue spill and recover warm hair silhouette edges against dark navy
    float spill = max(0.0, blueDiff);
    vec3 despilled = col;
    despilled.b -= spill * 0.95;
    despilled.r += spill * 0.18;
    despilled.g += spill * 0.10;

    float edgeZone = fgAlpha * (1.0 - fgAlpha) * 4.0;
    vec3 navyEst = vec3(0.025, 0.075, 0.145);
    vec3 unpremult = clamp((despilled - bgMask * navyEst) / max(fgAlpha, 0.35), 0.0, 1.0);
    vec3 cleanFg = mix(despilled, unpremult, edgeZone * 0.75);

    vec3 composed = mix(bg, cleanFg, fgAlpha);
    gl_FragColor = vec4(composed, 1.0);
  }
`;

export default function HeroCharacterCanvas({
  videoSrc,
  backgroundSrc,
  className = '',
}: HeroCharacterCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  // Character-centered 1D horizontal target:
  // nx = 0 when cursor is directly on the character's face -> looks dead straight!
  // nx in [-1, 1] (left..right)
  const targetNxRef = useRef<number>(0);
  const currentNxRef = useRef<number>(0);
  const isSeekingRef = useRef<boolean>(false);
  const [webglReady, setWebglReady] = useState(true);

  // Character-centered 1D horizontal cursor tracking
  useEffect(() => {
    const handlePointerMove = (e: PointerEvent) => {
      const el = containerRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0) return;

      // Anchor neutral straight-ahead gaze strictly at the character's horizontal center
      const characterCenterX = rect.left + rect.width * 0.5;
      const dx = e.clientX - characterCenterX;

      // Asymmetric horizontal spans because the card sits in the right column:
      // pointing at the character's face gives nx = 0 (straight ahead),
      // while moving across either the left column or right edge smoothly reaches full turn.
      const leftSpan = Math.max(260, characterCenterX * 0.72);
      const rightSpan = Math.max(170, (window.innerWidth - characterCenterX) * 0.92);
      const rawNx = dx < 0 ? dx / leftSpan : dx / rightSpan;

      targetNxRef.current = Math.max(
        -1,
        Math.min(1, Math.tanh(rawNx * 1.25) / Math.tanh(1.25)),
      );
    };

    const handleMouseLeave = () => {
      targetNxRef.current = 0;
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    document.addEventListener('mouseleave', handleMouseLeave);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      document.removeEventListener('mouseleave', handleMouseLeave);
    };
  }, []);

  // WebGL chroma-backdrop replacement + 1D horizontal turnaround loop
  useEffect(() => {
    const canvas = canvasRef.current;
    const video = videoRef.current;
    if (!canvas || !video) return;

    const gl = canvas.getContext('webgl', {
      alpha: false,
      antialias: true,
      powerPreference: 'high-performance',
    });

    if (!gl) {
      setWebglReady(false);
      return;
    }

    const compile = (type: number, src: string) => {
      const shader = gl.createShader(type);
      if (!shader) return null;
      gl.shaderSource(shader, src);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        gl.deleteShader(shader);
        return null;
      }
      return shader;
    };

    const vs = compile(gl.VERTEX_SHADER, VERTEX_SHADER);
    const fs = compile(gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
    if (!vs || !fs) {
      setWebglReady(false);
      return;
    }

    const program = gl.createProgram();
    if (!program) {
      setWebglReady(false);
      return;
    }
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      setWebglReady(false);
      return;
    }

    gl.useProgram(program);

    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
      gl.STATIC_DRAW,
    );

    const posLoc = gl.getAttribLocation(program, 'a_pos');
    gl.enableVertexAttribArray(posLoc);
    gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

    // Texture 0: video stream
    const videoTex = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, videoTex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

    // Texture 1: custom background image (demdaysao)
    const bgTex = gl.createTexture();
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, bgTex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    // 1x1 warm cream placeholder until image finishes decoding
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RGBA,
      1,
      1,
      0,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      new Uint8Array([243, 236, 226, 255]),
    );

    const videoUni = gl.getUniformLocation(program, 'u_video');
    const bgUni = gl.getUniformLocation(program, 'u_bg');
    const resLoc = gl.getUniformLocation(program, 'u_resolution');
    const vidSizeLoc = gl.getUniformLocation(program, 'u_videoSize');
    const bgSizeLoc = gl.getUniformLocation(program, 'u_bgSize');
    const bgReadyLoc = gl.getUniformLocation(program, 'u_bgReady');

    gl.uniform1i(videoUni, 0);
    gl.uniform1i(bgUni, 1);

    let rafId = 0;
    let isVisible = true;
    let lastTextureTime = -1;
    let bgReady = false;
    let bgWidth = 1;
    let bgHeight = 1;
    let disposed = false;

    const mapNxToVideoTime = (nx: number, duration: number) => {
      const clampedMax = Math.min(MAX_TIME, Math.max(STRAIGHT_TIME + 0.1, duration - 0.04));
      if (nx < 0) {
        return STRAIGHT_TIME + nx * (STRAIGHT_TIME - MIN_TIME);
      }
      return STRAIGHT_TIME + nx * (clampedMax - STRAIGHT_TIME);
    };

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = canvas.getBoundingClientRect();
      const targetW = Math.max(1, Math.round(rect.width * dpr));
      const targetH = Math.max(1, Math.round(rect.height * dpr));
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
        lastTextureTime = -1;
      }
      gl.viewport(0, 0, canvas.width, canvas.height);
    };

    const drawFrame = (force = false) => {
      if (video.readyState < 2 || video.videoWidth === 0) return;

      const vidTime = video.currentTime;
      const videoChanged = Math.abs(vidTime - lastTextureTime) > 0.001;
      if (!force && !videoChanged) return;

      resize();
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, videoTex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, video);
      lastTextureTime = vidTime;

      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, bgTex);

      gl.uniform2f(resLoc, canvas.width, canvas.height);
      gl.uniform2f(vidSizeLoc, video.videoWidth, video.videoHeight);
      gl.uniform2f(bgSizeLoc, bgWidth, bgHeight);
      gl.uniform1f(bgReadyLoc, bgReady ? 1.0 : 0.0);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    };

    // Load custom Starry Night backdrop image into TEXTURE1
    if (backgroundSrc) {
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => {
        if (disposed) return;
        bgWidth = img.naturalWidth || 1;
        bgHeight = img.naturalHeight || 1;
        bgReady = true;
        gl.activeTexture(gl.TEXTURE1);
        gl.bindTexture(gl.TEXTURE_2D, bgTex);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
        drawFrame(true);
      };
      img.src = backgroundSrc;
    }

    const syncVideoSeek = () => {
      if (isSeekingRef.current || video.readyState < 2) return;
      if (!Number.isFinite(video.duration) || video.duration <= 0) return;

      const desired = mapNxToVideoTime(currentNxRef.current, video.duration);
      if (Math.abs(desired - video.currentTime) > 0.022) {
        isSeekingRef.current = true;
        video.currentTime = desired;
      }
    };

    const handleLoadedData = () => {
      const startT = Math.min(STRAIGHT_TIME, Math.max(0, (video.duration || 4.04) - 0.05));
      isSeekingRef.current = true;
      video.currentTime = startT;
      drawFrame(true);
    };

    const handleSeeked = () => {
      isSeekingRef.current = false;
      drawFrame(true);
      syncVideoSeek();
    };

    const observer = new IntersectionObserver(
      ([entry]) => {
        isVisible = entry.isIntersecting;
      },
      { threshold: 0.05 },
    );
    observer.observe(canvas);

    const ro = new ResizeObserver(() => {
      resize();
      drawFrame(true);
    });
    ro.observe(canvas);

    video.addEventListener('loadeddata', handleLoadedData);
    video.addEventListener('seeked', handleSeeked);

    if (video.readyState >= 2) {
      handleLoadedData();
    }

    const tick = () => {
      rafId = requestAnimationFrame(tick);
      if (!isVisible) return;

      const dx = targetNxRef.current - currentNxRef.current;
      if (Math.abs(dx) > 0.0015) {
        currentNxRef.current += dx * 0.16;
      } else {
        currentNxRef.current = targetNxRef.current;
      }

      syncVideoSeek();
      drawFrame(false);
    };
    rafId = requestAnimationFrame(tick);

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      observer.disconnect();
      ro.disconnect();
      video.removeEventListener('loadeddata', handleLoadedData);
      video.removeEventListener('seeked', handleSeeked);
      gl.deleteTexture(videoTex);
      gl.deleteTexture(bgTex);
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
    };
  }, [backgroundSrc]);

  return (
    <div ref={containerRef} className={`relative overflow-hidden bg-[#ECE4D8] ${className}`}>
      <video
        ref={videoRef}
        src={videoSrc}
        muted
        playsInline
        preload="auto"
        className={
          webglReady
            ? 'sr-only pointer-events-none'
            : 'h-full w-full object-cover pointer-events-none select-none'
        }
      />
      {webglReady && (
        <canvas
          ref={canvasRef}
          className="block h-full w-full pointer-events-none select-none"
          aria-label="Mô hình nhân vật 3D xoay ngang theo con trỏ chuột"
        />
      )}
    </div>
  );
}
