/* Linear-space ambience, with a direct rendering fallback for small GPUs. */
import { Box3, Vector2, Vector3 } from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { GTAOPass } from "three/addons/postprocessing/GTAOPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { BokehPass } from "three/addons/postprocessing/BokehPass.js";
import { ShaderPass } from "three/addons/postprocessing/ShaderPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";

export function createTourEffects(renderer, scene, camera) {
  if (!renderer.extensions.has("EXT_color_buffer_float")) return null;
  const composer = new EffectComposer(renderer);
  const size = new Vector2();
  const ao = new GTAOPass(scene, camera, 1, 1, undefined, { radius: 0.22, samples: 8 });
  ao.setSceneClipBox(new Box3(new Vector3(-6.72, 0, -9.48), new Vector3(3.49, 7, 3.28)));
  ao.blendIntensity = 0.23;
  const bloom = new UnrealBloomPass(size.set(1, 1), 0.28, 0.42, 1.22);
  const bokeh = new BokehPass(scene, camera, { focus: 2.1, aperture: 0.0038, maxblur: 0.0042 });
  // Transparent panes must not occlude what is visible outside in the depth passes.
  for (const pass of [ao, bokeh]) {
    const run = pass.render.bind(pass);
    pass.render = (...buffers) => {
      const translucent = [];
      scene.traverseVisible((object) => {
        if (object.isMesh && object.material.transparent) {
          translucent.push(object);
          object.visible = false;
        }
      });
      try {
        run(...buffers);
      } finally {
        for (const object of translucent) object.visible = true;
      }
    };
  }
  const grade = new ShaderPass({
    uniforms: { tDiffuse: { value: null }, night: { value: 0 } },
    vertexShader: `
      varying vec2 paperUV;
      void main() {
        paperUV = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }`,
    fragmentShader: `
      varying vec2 paperUV;
      uniform sampler2D tDiffuse;
      uniform float night;
      void main() {
        vec4 sceneColor = texture2D(tDiffuse, paperUV);
        float noise = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056,.00583715)))) - .5;
        float vignette = smoothstep(.22, .74, length(paperUV - .5));
        vec3 tone = mix(vec3(1.02,1.,.963), vec3(.977,1.,1.028), night);
        float grain = (.012 + .014 * night) * noise * sqrt(max(.0, sceneColor.g));
        float pools = smoothstep(.07, 1.4, max(sceneColor.r, max(sceneColor.g, sceneColor.b)));
        float nightGrade = mix(1., mix(.62, .91, pools), night);
        gl_FragColor = vec4(max(vec3(0.), sceneColor.rgb * tone * nightGrade * (1. - vignette * (.11 + .19 * night)) + grain), sceneColor.a);
      }`,
  });
  const output = new OutputPass();
  [new RenderPass(scene, camera), ao, bokeh, bloom, grade, output].forEach((pass) =>
    composer.addPass(pass),
  );
  return {
    resize(width, height, ratio) {
      composer.setPixelRatio(Math.min(1.25, ratio));
      composer.setSize(width, height);
      // Occlusion reads the room's normal/depth prepass at half the canvas resolution.
      ao.setSize(Math.max(1, Math.floor(width * 0.52)), Math.max(1, Math.floor(height * 0.52)));
    },
    render({ quality, interior, focus, night }) {
      if (quality === "low") {
        renderer.render(scene, camera);
        return;
      }
      ao.enabled = quality === "high" && interior;
      bokeh.enabled = quality === "high" && focus > 0;
      if (bokeh.enabled) {
        bokeh.uniforms.focus.value = focus;
        bokeh.uniforms.aspect.value = camera.aspect;
      }
      bloom.strength = 0.25 + 0.05 * night;
      bloom.threshold = 1.22 + 0.6 * night;
      grade.uniforms.night.value = night;
      composer.render();
    },
    dispose() {
      composer.passes.forEach((pass) => pass.dispose());
      composer.dispose();
    },
  };
}
