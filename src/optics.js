import * as THREE from 'three';

// All scene shaders emit light in linear space. Keep very bright highlights
// through the blur passes so even a single small bulb can light its surroundings.
export function createOptics(renderer) {
  const hdr = renderer.extensions.has('EXT_color_buffer_float');
  const type = hdr ? THREE.HalfFloatType : THREE.UnsignedByteType;
  const frame = new THREE.WebGLRenderTarget(1, 1, { type });
  const levels = Array.from({length: 6}, () =>
    new THREE.WebGLRenderTarget(1, 1, { type, depthBuffer: false }));

  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 2);
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  quad.frustumCulled = false;
  const pass = (uniforms, fragmentShader) => new THREE.ShaderMaterial({
    uniforms, depthTest: false, depthWrite: false,
    vertexShader: `
      varying vec2 st;
      void main() {
        st = uv;
        gl_Position = vec4(position.xy, 0., 1.);
      }`,
    fragmentShader: 'varying vec2 st;\n' + fragmentShader
  });
  const blur = pass({ src: {value: null}, stepUV: {value: new THREE.Vector2()} }, `
    uniform sampler2D src;
    uniform vec2 stepUV;
    void main(){
      vec2 d = stepUV * 0.85;
      vec3 c = texture2D(src, st).rgb * 4.;
      c += texture2D(src, st + d).rgb;
      c += texture2D(src, st - d).rgb;
      c += texture2D(src, st + vec2(-d.x,d.y)).rgb;
      c += texture2D(src, st + vec2(d.x,-d.y)).rgb;
      gl_FragColor = vec4(min(c * .125, vec3(12.)), 1.);
    }`);
  const composite = pass({
    src: {value: frame.texture}, layers: {value: levels.map(l => l.texture)},
    gain: {value: hdr ? 1 : 1.65}
  }, `
    uniform sampler2D src;
    uniform sampler2D layers[6];
    uniform float gain;
    void main() {
      vec3 glow = texture2D(layers[0], st).rgb * .51
                + texture2D(layers[1], st).rgb * .22
                + texture2D(layers[2], st).rgb * .145
                + texture2D(layers[3], st).rgb * .105
                + texture2D(layers[4], st).rgb * .067
                + texture2D(layers[5], st).rgb * .038;
      vec3 c = texture2D(src, st).rgb * .58 + gain * glow;
      c *= 1.0 - .28 * dot(st-.5, st-.5);
      c = min(c, .57) + .44 * (1. - exp(-max(c-.57, 0.) * 2.2));
      c = max(sqrt(max(c, 0.)) * 1.018 - .014, vec3(0.));
      float noise = fract(52.982 * fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))));
      gl_FragColor = vec4(c + (noise - .5) * .009, 1.);
    }`);
  return {
    resize(width, height) {
      renderer.setSize(width, height, false);
      frame.setSize(width, height);
      for (const target of levels) {
        width = Math.max(1, width >> 1);
        height = Math.max(1, height >> 1);
        target.setSize(width, height);
      }
    },
    draw(scene, view) {
      renderer.setRenderTarget(frame);
      renderer.render(scene, view);
      let src = frame;
      quad.material = blur;
      for (const target of levels) {
        blur.uniforms.src.value = src.texture;
        blur.uniforms.stepUV.value.set(1 / src.width, 1 / src.height);
        renderer.setRenderTarget(target);
        renderer.render(quad, camera);
        src = target;
      }
      quad.material = composite;
      renderer.setRenderTarget(null);
      renderer.render(quad, camera);
    }
  };
}
