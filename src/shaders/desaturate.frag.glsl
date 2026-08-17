#define SHADER_NAME CHROMARIFT_DESATURATE

precision mediump float;

uniform sampler2D uMainSampler;
uniform vec2 uResolution;
uniform float uTime;
/** Position du front du Gris en pixels écran. */
uniform float uFrontX;
/** Largeur de la zone de transition (dégradé de désaturation). */
uniform float uFeather;
/** Désaturation globale appliquée partout (menus, agonie, fin de partie). */
uniform float uGlobalFade;

varying vec2 outTexCoord;

float grain(vec2 uv, float t) {
  return fract(sin(dot(uv * uResolution + t, vec2(12.9898, 78.233))) * 43758.5453);
}

void main() {
  vec4 color = texture2D(uMainSampler, outTexCoord);
  float x = outTexCoord.x * uResolution.x;

  // 1 = totalement gris (derrière le front), 0 = couleur intacte
  float contamination = 1.0 - clamp((x - uFrontX) / max(uFeather, 1.0), 0.0, 1.0);
  contamination = max(contamination, clamp(uGlobalFade, 0.0, 1.0));

  float lum = dot(color.rgb, vec3(0.2126, 0.7152, 0.0722));
  vec3 grayed = vec3(lum);

  // grain photographique, uniquement dans la zone contaminée
  float g = (grain(outTexCoord, floor(uTime * 12.0)) - 0.5) * 0.16 * contamination;
  grayed += g;

  // léger crush de contraste : le Gris aplatit le monde
  grayed = mix(grayed, vec3(0.5), 0.12 * contamination);

  vec3 outRgb = mix(color.rgb, grayed, contamination);

  // liseré lumineux sur la frontière du Gris
  float edge = 1.0 - smoothstep(0.0, 26.0, abs(x - uFrontX));
  outRgb += vec3(0.55, 0.52, 0.62) * edge * 0.55 * (1.0 - uGlobalFade);

  gl_FragColor = vec4(outRgb, color.a);
}
