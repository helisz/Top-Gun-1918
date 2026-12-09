import Phaser from 'phaser';

export const HD2D_POSTFX_KEY = 'Hd2dWorldPostFx';

/**
 * Single-pass Pure-2D HD-2D PostFX Shader attached ONLY to WorldCamera:
 * - Miniature Tilt-Shift DoF blur on top 13% and bottom 11% of the world backdrop
 * - Warm 1918 filmic vignette & subtle golden highlight bloom lift
 * Never attached to ActionCamera or HudScene, so bullets, biplanes, and UI text stay 100% razor sharp!
 */
const FRAG_SHADER = `
precision mediump float;

uniform sampler2D uMainSampler;
uniform vec2 uResolution;
uniform float uBlurStrength;
uniform float uVignetteStrength;
uniform vec3 uTintColor;
uniform float uTime;
uniform float uWaterShimmer;
uniform float uMagmaPulse;

varying vec2 outTexCoord;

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

  // Animated Ocean UV wave shimmer (Stage 2 Dover Ocean)
  if (uWaterShimmer > 0.01) {
    float waveA = sin(uv.y * 58.0 - uTime * 2.6 + sin(uv.x * 16.0 + uTime * 1.2) * 1.4);
    float waveB = sin(uv.y * 34.0 - uTime * 1.8 - uv.x * 22.0);
    float glint = smoothstep(0.82, 0.99, (waveA + waveB) * 0.5) * uWaterShimmer;
    color.rgb += vec3(0.45, 0.72, 0.88) * glint * 0.28;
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
  public vignetteStrength = 0.34;
  public tintR = 1.04;
  public tintG = 0.98;
  public tintB = 0.9;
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
    this.set1f('uTime', this.game.loop.time * 0.001);
    this.set1f('uWaterShimmer', this.waterShimmer);
    this.set1f('uMagmaPulse', this.magmaPulse);
  }
}
