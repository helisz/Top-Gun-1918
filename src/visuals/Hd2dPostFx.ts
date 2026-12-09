import Phaser from 'phaser';

export const HD2D_POSTFX_KEY = 'Hd2dWorldPostFx';

/**
 * Single-pass Pure-2D HD-2D PostFX Shader attached ONLY to WorldCamera:
 * - Miniature Tilt-Shift DoF blur on top 13% and bottom 11% of the world backdrop
 * - Warm 1918 filmic vignette & subtle golden highlight bloom lift
 * Never attached to ActionCamera or HudScene, so bullets, biplanes, and UI text stay 100% razor sharp!
 */
const FRAG_SHADER = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif

uniform sampler2D uMainSampler;
uniform vec2 uResolution;
uniform float uBlurStrength;
uniform float uVignetteStrength;
uniform vec3 uTintColor;
uniform float uTime;
uniform float uScrollY;
uniform float uWaterShimmer;
uniform float uMagmaPulse;

varying vec2 outTexCoord;

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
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

void main() {
  vec2 uv = outTexCoord;

  // Tilt-Shift band: crisp center [0.14 .. 0.88], gentle miniature blur at top/bottom edges
  float topBand = smoothstep(0.15, 0.0, uv.y);
  float botBand = smoothstep(0.87, 1.0, uv.y);
  float blurFactor = max(topBand, botBand) * uBlurStrength;

  vec4 color;
  if (blurFactor > 0.01) {
    vec2 px = (1.0 / max(uResolution, vec2(1.0))) * (1.8 * blurFactor);
    vec4 sum = texture2D(uMainSampler, uv) * 0.28;
    sum += texture2D(uMainSampler, uv + vec2(-px.x, -px.y)) * 0.12;
    sum += texture2D(uMainSampler, uv + vec2( px.x, -px.y)) * 0.12;
    sum += texture2D(uMainSampler, uv + vec2(-px.x,  px.y)) * 0.12;
    sum += texture2D(uMainSampler, uv + vec2( px.x,  px.y)) * 0.12;
    sum += texture2D(uMainSampler, uv + vec2(0.0, -px.y * 1.6)) * 0.12;
    sum += texture2D(uMainSampler, uv + vec2(0.0,  px.y * 1.6)) * 0.12;
    color = sum;
  } else {
    color = texture2D(uMainSampler, uv);
  }

  // HD-2D Ghibli Watercolor Ocean Shimmer (world-scroll synced, luminance-masked, organic wave-crest glints)
  if (uWaterShimmer > 0.01) {
    vec2 wp = vec2(uv.x, uv.y + uScrollY);
    float swell = vnoise(wp * vec2(4.5, 9.0) + vec2(uTime * 0.22, -uTime * 0.14));
    float rippleA = vnoise(vec2(wp.x * 11.0 + swell * 1.6 + uTime * 0.35, wp.y * 42.0 - swell * 1.1));
    float rippleB = vnoise(vec2(wp.x * 23.0 - swell * 1.3 - uTime * 0.52, wp.y * 78.0 + uTime * 0.25));

    float crestSheen = smoothstep(0.64, 0.90, rippleA * 0.62 + rippleB * 0.38);
    float pinpoint = smoothstep(0.76, 0.96, rippleA * rippleB * 1.45);

    // Mask by painted watercolor ocean brightness so dark troughs stay deep & combat stays readable
    float waterLuma = dot(color.rgb, vec3(0.299, 0.587, 0.114));
    float foamMask = smoothstep(0.16, 0.52, waterLuma);

    // Subtle diagonal sunlit corridor (top-left to bottom-right) matching sky shafts
    float sunAxis = abs((uv.x - 0.44) - (1.0 - uv.y) * 0.36);
    float sunBand = 0.45 + 0.55 * smoothstep(0.58, 0.06, sunAxis);

    vec3 shimmerCol = mix(vec3(0.60, 0.84, 0.96), vec3(0.98, 0.95, 0.86), pinpoint);
    float shimmerAmt = (crestSheen * 0.14 + pinpoint * 0.28) * foamMask * sunBand * uWaterShimmer;
    color.rgb += shimmerCol * shimmerAmt;
  }

  // Pulsing Volcano magma highlight lift (Stage 7 Apennine Volcano)
  if (uMagmaPulse > 0.01) {
    float pulse = 0.75 + 0.25 * sin(uTime * 3.1 + uv.y * 6.0);
    float redness = max(0.0, color.r - max(color.g, color.b) * 0.85);
    color.rgb += vec3(0.95, 0.32, 0.08) * redness * pulse * uMagmaPulse * 0.55;
  }

  // Subtle warm bloom lift on bright highlights (puddles, magma cracks, streetlights)
  float luma = dot(color.rgb, vec3(0.299, 0.587, 0.114));
  float highlight = smoothstep(0.62, 0.96, luma);
  color.rgb += color.rgb * highlight * 0.07;

  // Subtle biome color grading tint & contrast darkening so action-layer aircraft pop
  color.rgb = mix(color.rgb, color.rgb * uTintColor, 0.24) * 0.86;

  // Soft 1918 filmic vignette
  vec2 centered = uv - 0.5;
  float dist = length(centered * vec2(1.15, 1.0));
  float vig = smoothstep(0.40, 0.86, dist) * uVignetteStrength;
  color.rgb *= (1.0 - vig);

  gl_FragColor = color;
}
`;

export class Hd2dWorldPostFx extends Phaser.Renderer.WebGL.Pipelines.PostFXPipeline {
  public blurStrength = 1.0;
  public vignetteStrength = 0.2;
  public tintR = 1.04;
  public tintG = 0.98;
  public tintB = 0.9;
  public scrollY = 0.0;
  public waterShimmer = 0.0;
  public magmaPulse = 0.0;

  constructor(game: Phaser.Game) {
    super({
      game,
      name: HD2D_POSTFX_KEY,
      fragShader: FRAG_SHADER,
    });
  }

  public setBiomeTint(hex: number, biome?: string): void {
    const c = Phaser.Display.Color.IntegerToColor(hex);
    this.tintR = 0.72 + (c.red / 255) * 0.45;
    this.tintG = 0.72 + (c.green / 255) * 0.45;
    this.tintB = 0.72 + (c.blue / 255) * 0.45;
    this.waterShimmer = biome === 'ocean' ? 1.0 : 0.0;
    this.magmaPulse = biome === 'volcano' ? 1.0 : 0.0;
  }

  public onPreRender(): void {
    this.set2f('uResolution', this.renderer.width, this.renderer.height);
    this.set1f('uBlurStrength', this.blurStrength);
    this.set1f('uVignetteStrength', this.vignetteStrength);
    this.set3f('uTintColor', this.tintR, this.tintG, this.tintB);
    this.set1f('uTime', (this.game.loop.time * 0.001) % 628.3185);
    this.set1f('uScrollY', this.scrollY);
    this.set1f('uWaterShimmer', this.waterShimmer);
    this.set1f('uMagmaPulse', this.magmaPulse);
  }
}
