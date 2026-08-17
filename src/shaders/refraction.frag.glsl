#define SHADER_NAME CHROMARIFT_REFRACTION

precision mediump float;

uniform sampler2D uMainSampler;
uniform vec2 uResolution;
uniform float uTime;
uniform float uAmount;

varying vec2 outTexCoord;

void main() {
  vec2 uv = outTexCoord;

  // ondulation prismatique
  float wave = sin(uv.y * 26.0 + uTime * 2.2) * 0.004 * uAmount;
  vec2 warped = uv + vec2(wave, 0.0);

  // dispersion chromatique : chaque canal traverse le cristal différemment
  float d = 0.0035 * uAmount;
  float r = texture2D(uMainSampler, warped + vec2(d, 0.0)).r;
  float g = texture2D(uMainSampler, warped).g;
  float b = texture2D(uMainSampler, warped - vec2(d, 0.0)).b;
  float a = texture2D(uMainSampler, warped).a;

  gl_FragColor = vec4(r, g, b, a);
}
