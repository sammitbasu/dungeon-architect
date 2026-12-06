// The colour grade after tone mapping: brightness, contrast around mid-grey, then saturation.
// One pass instead of two, and clamped at zero: contrast pushes near-black pixels negative,
// and a negative value turns into NaN in the next colour-space conversion (drawn white on some
// GPUs). Works on sRGB values, like the library effects it replaces.

import { Uniform, SRGBColorSpace } from 'three';
import { Effect } from 'postprocessing';

const fragment = /* glsl */ `
uniform float brightness;
uniform float contrast;
uniform float saturation;

void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
  vec3 c = inputColor.rgb + brightness - 0.5;
  c = contrast > 0.0 ? c / (1.0 - contrast) : c * (1.0 + contrast);
  c = max(c + 0.5, 0.0);
  float avg = (c.r + c.g + c.b) / 3.0;
  float k = saturation > 0.0 ? 1.0 - 1.0 / (1.001 - saturation) : -saturation;
  c += (avg - c) * k;
  outputColor = vec4(clamp(c, 0.0, 1.0), inputColor.a);
}
`;

export class GradeEffect extends Effect {
  constructor({ brightness = 0, contrast = 0, saturation = 0 } = {}) {
    super('GradeEffect', fragment, {
      uniforms: new Map([
        ['brightness', new Uniform(brightness)],
        ['contrast', new Uniform(contrast)],
        ['saturation', new Uniform(saturation)],
      ]),
    });
    this.inputColorSpace = SRGBColorSpace;
  }
}
