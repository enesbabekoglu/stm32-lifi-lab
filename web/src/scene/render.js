import * as T from 'three'
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js'

// One full-screen pass for contact shading, outlines and display conversion.
// Paired depth samples cancel linear slopes on the work mat.
export async function rendererFor(canvas, scene, camera) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
  const dpr = Math.min(2, devicePixelRatio)
  renderer.setPixelRatio(dpr)
  renderer.toneMapping = T.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.05
  renderer.outputColorSpace = T.SRGBColorSpace
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFShadowMap
  renderer.shadowMap.autoUpdate = false
  renderer.transmissionResolutionScale = 0.5
  // Polyhaven studio_small_09 (CC0) HDRI, 0,0432 ölçekle sRGB JPEG'e indirildi (enerjinin %88'i korunur).
  // JPEG, barındırmanın dosya incelemesinden geçer; yoğunluk ölçeği geri çarpılarak eski aydınlatma korunur.
  const studio = await new T.TextureLoader().loadAsync(import.meta.env.BASE_URL + 'textures/studio_small_09_2k_env.jpg')
  studio.colorSpace = T.SRGBColorSpace
  studio.mapping = T.EquirectangularReflectionMapping
  const pmrem = new T.PMREMGenerator(renderer)
  scene.environment = pmrem.fromEquirectangular(studio).texture
  studio.dispose()
  pmrem.dispose()
  scene.environmentIntensity = 0.64 / 0.04317 / 0.88
  const sun = new T.DirectionalLight(0xfff2df, 1.62)
  sun.position.set(-540, 840, -400)
  sun.castShadow = true
  sun.shadow.mapSize.set(4096, 2048)
  Object.assign(sun.shadow.camera, { left: -690, right: 690, bottom: -420, top: 420, near: 1, far: 1900 })
  sun.shadow.normalBias = 0.065
  sun.shadow.bias = -0.00008
  sun.shadow.radius = 5
  const fill = new T.DirectionalLight(0xd7eaff, 0.38)
  fill.position.set(20, 25, 60)
  scene.add(sun, fill)
  const target = new T.WebGLRenderTarget(1, 1, {
    type: T.HalfFloatType,
    depthTexture: new T.DepthTexture(1, 1),
    samples: 4,
  })
  const mask = new T.WebGLRenderTarget(1, 1, { depthBuffer: false })
  const white = new T.MeshBasicMaterial({ color: 0xffffff, side: T.DoubleSide })
  const u = {
    img: { value: target.texture },
    depthMap: { value: target.depthTexture },
    maskMap: { value: mask.texture },
    px: { value: new T.Vector2() },
    clip: { value: new T.Vector2(camera.near, camera.far) },
    outline: { value: false },
    scale: { value: 1 },
    dpr: { value: dpr },
  }
  const quad = new FullScreenQuad(
    new T.ShaderMaterial({
      uniforms: u,
      vertexShader: 'varying vec2 v; void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader: `
    varying vec2 v;
    uniform sampler2D img,depthMap,maskMap;
    uniform vec2 px,clip;
    uniform float scale,dpr;
    uniform bool outline;
    float dist(vec2 p){return clip.x*clip.y/(clip.y-texture2D(depthMap,p).r*(clip.y-clip.x));}
    float horizon(float dz,float r){return dz*inversesqrt(dz*dz+r*r)*(1.-smoothstep(.7,5.,abs(dz)));}
    void main(){
      vec3 c=texture2D(img,v).rgb;
      float z=dist(v),ao=0.;
      vec2 a=vec2(1.,0.);
      for(int i=0;i<8;i++){
        float r=0.23+float(i)*.23;
        vec2 offset=a*px*max(1.5,scale*r/z);
        float h=horizon(z-dist(v+offset),r)+horizon(z-dist(v-offset),r);
        ao+=max(0.,h-.045);
        a=mat2(.362,.932,-.932,.362)*a;
      }
      c*=clamp(1.-.075*ao,.43,1.)*(1.-.65*dot(v-.5,v-.5));
      if(outline){
        float center=texture2D(maskMap,v).r;
        float edge=0.;
        for(int i=0;i<8;i++){
          float t=float(i)*.785398;
          edge=max(edge,texture2D(maskMap,v+px*vec2(cos(t),sin(t))*2.*dpr).r);
        }
        c=mix(c,vec3(.015,1.6,1.45),edge-center*edge);
      }
      gl_FragColor=vec4(c,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
    }),
  )
  const detail = new T.PerspectiveCamera(27, 2, 1, 130)
  let highlighted
  return {
    anisotropy: renderer.capabilities.getMaxAnisotropy(),
    illuminance(lux) {
      // Approximate camera adaptation, keeping the bench legible at zero room light.
      const brightness = 0.065 + 0.935 * Math.pow(lux / 400, 0.32)
      sun.intensity = 1.62 * brightness
      fill.intensity = 0.38 * brightness
      scene.environmentIntensity = (0.64 / 0.04317 / 0.88) * brightness
    },
    resize(w, h) {
      renderer.setSize(w, h, false)
      const s = renderer.getDrawingBufferSize(new T.Vector2())
      target.setSize(s.x, s.y)
      mask.setSize(w, h)
      u.px.value.set(1 / s.x, 1 / s.y)
      u.scale.value = (s.y * 0.5) / Math.tan((camera.fov * Math.PI) / 360)
    },
    // Reuse the main WebGL context for the guide's close-up. Copy just
    // the small viewport before the normal scene pass covers it again.
    boardDetail(output, board, connecting) {
      const target = board.localToWorld(new T.Vector3(connecting ? -15 : -7, 4, connecting ? 0 : 4))
      detail.position.copy(board.localToWorld(new T.Vector3(connecting ? -15 : -7, connecting ? 59 : 34, 8)))
      detail.lookAt(target)
      const size = renderer.getSize(new T.Vector2())
      const w = Math.min(360, size.x, size.y * 2), h = w / 2
      renderer.setViewport(0, 0, w, h)
      renderer.setScissor(0, 0, w, h)
      renderer.setScissorTest(true)
      renderer.render(scene, detail)
      output.getContext('2d').drawImage(canvas, 0, canvas.height - h * dpr, w * dpr, h * dpr,
        0, 0, output.width, output.height)
      renderer.setScissorTest(false)
      renderer.setViewport(0, 0, size.x, size.y)
    },
    draw(focus, shadows) {
      u.clip.value.set(camera.near, camera.far)
      if (shadows) renderer.shadowMap.needsUpdate = true
      renderer.setRenderTarget(target)
      renderer.render(scene, camera)
      if (highlighted !== focus || (focus && !focus.children[0].layers.isEnabled(3))) {
        highlighted?.traverse((o) => o.layers.disable(3))
        focus?.traverse((o) => o.layers.enable(3))
        highlighted = focus
      }
      u.outline.value = !!focus
      if (focus) {
        camera.layers.set(3)
        scene.overrideMaterial = white
        renderer.setRenderTarget(mask)
        renderer.render(scene, camera)
        scene.overrideMaterial = null
        camera.layers.set(0)
      }
      renderer.setRenderTarget(null)
      quad.render(renderer)
    },
  }
}
