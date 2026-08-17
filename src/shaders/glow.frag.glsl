#define SHADER_NAME CHROMARIFT_GLOW

precision mediump float;

uniform sampler2D uMainSampler;
uniform vec2 uResolution;
uniform float uStrength;
uniform float uThreshold;

varying vec2 outTexCoord;

/** Bloom radial : on additionne les pixels lumineux voisins. */
vec3 bloom(vec2 uv, vec2 texel) {
  vec3 sum = vec3(0.0);
  float total = 0.0;
  for (int i = -3; i <= 3; i++) {
    for (int j = -3; j <= 3; j++) {
      vec2 offset = vec2(float(i), float(j)) * texel * 2.0;
      vec3 s = texture2D(uMainSampler, uv + offset).rgb;
      float lum = dot(s, vec3(0.2126, 0.7152, 0.0722));
      float w = 1.0 / (1.0 + float(i * i + j * j));
      sum += max(s - uThreshold, 0.0) * w * step(uThreshold, lum);
      total += w;
    }
  }
  return sum / max(total, 0.0001);
}

void main() {
  vec4 color = texture2D(uMainSampler, outTexCoord);
  vec2 texel = 1.0 / uResolution;
  vec3 halo = bloom(outTexCoord, texel);
  gl_FragColor = vec4(color.rgb + halo * uStrength, color.a);
}
