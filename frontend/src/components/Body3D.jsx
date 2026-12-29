// 3D muscle map: an anatomical figure you can turn with a finger, each muscle group coloured
// by how hard it was worked (same four levels as the 2D map, same lib/muscles.js load).
//
// Geometry: public/models/body.glb, built from BodyParts3D (© The Database Center for Life
// Science, CC BY-SA 2.1 JP) — superficial muscles merged into one mesh per app muscle slug,
// plus "_muscle" (neck/face, never coloured) and "_bone" (skull, hands, feet, frame).
// three.js and the model are loaded only when this view is opened, so the 2D map keeps
// costing nothing. Rendering runs only while the canvas is on screen and something moves.
import { useEffect, useRef, useState } from 'react'
import { MUSCLE_NAME, levelsOf } from '../lib/muscles.js'
import { t } from '../lib/i18n.js'

const MODEL_URL = 'models/body.glb'
// Untrained muscle, bones, and the four "worked" steps (light → deep muscle red).
const SKIN = '#cfd0d5', BONE = '#b8b8bd', OTHER = '#c3c4c9'
const LEVEL = [null, '#f2a990', '#e8744f', '#d64b2b', '#b92e18']

let THREE_P = null
function loadThree() {
  THREE_P = THREE_P || Promise.all([
    import('three'),
    import('three/addons/loaders/GLTFLoader.js'),
    import('three/addons/controls/OrbitControls.js'),
    import('three/addons/libs/meshopt_decoder.module.js'),
  ]).then(([THREE, { GLTFLoader }, { OrbitControls }, { MeshoptDecoder }]) => ({ THREE, GLTFLoader, OrbitControls, MeshoptDecoder }))
  return THREE_P
}

export const webglOK = () => {
  try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')) }
  catch (e) { return false }
}

export default function Body3D({ load = {}, selected, onMuscle, onError }) {
  const box = useRef(null)
  const api = useRef(null)          // { paint(levels, selected), dispose() }
  const [ready, setReady] = useState(false)
  const levels = levelsOf(load)

  useEffect(() => {
    let dead = false
    loadThree().then(({ THREE, GLTFLoader, OrbitControls, MeshoptDecoder }) => {
      if (dead || !box.current) return
      const el = box.current
      const W = () => el.clientWidth, H = () => el.clientHeight
      const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
      renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1))
      renderer.setSize(W(), H())
      renderer.outputColorSpace = THREE.SRGBColorSpace
      renderer.toneMapping = THREE.ACESFilmicToneMapping
      renderer.toneMappingExposure = 1.05
      el.appendChild(renderer.domElement)

      const scene = new THREE.Scene()
      const camera = new THREE.PerspectiveCamera(28, W() / H(), 0.05, 20)
      camera.position.set(0, 0.84, 4.0)
      // Studio light: soft sky/ground fill, a warm key from upper left, a cool rim from behind.
      scene.add(new THREE.HemisphereLight('#ffffff', '#3a3a40', 1.15))
      const key = new THREE.DirectionalLight('#fff4ea', 2.2); key.position.set(-1.6, 2.6, 2.2); scene.add(key)
      const rim = new THREE.DirectionalLight('#cfe0ff', 1.3); rim.position.set(1.8, 1.6, -2.4); scene.add(rim)
      const fill = new THREE.DirectionalLight('#ffffff', 0.5); fill.position.set(1.5, 0.6, 2); scene.add(fill)

      const controls = new OrbitControls(camera, renderer.domElement)
      controls.target.set(0, 0.82, 0)
      controls.enablePan = false
      controls.enableDamping = true
      controls.dampingFactor = 0.08
      controls.minDistance = 1.2
      controls.maxDistance = 5
      // Turn around the vertical axis only: a vertical swipe over the figure must still scroll
      // the page (touch-action pan-y), and a pinch still zooms.
      controls.minPolarAngle = controls.maxPolarAngle = Math.PI * 0.47
      renderer.domElement.style.touchAction = 'pan-y'
      controls.autoRotate = true
      controls.autoRotateSpeed = 1.2
      controls.update()

      const mats = {}
      const groups = {}                 // slug -> mesh
      const mat = (color, opts = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.62, metalness: 0.02, ...opts })

      let running = false, visible = true, idleTimer = null
      const frame = () => {
        const moving = controls.update()
        renderer.render(scene, camera)
        if (!moving && !controls.autoRotate) { renderer.setAnimationLoop(null); running = false }
      }
      const kick = () => { if (!running && visible) { running = true; renderer.setAnimationLoop(frame) } }
      controls.addEventListener('start', () => {
        controls.autoRotate = false; clearTimeout(idleTimer); kick()
      })
      controls.addEventListener('end', () => {
        clearTimeout(idleTimer)
        idleTimer = setTimeout(() => { controls.autoRotate = true; kick() }, 6000)  // resume a slow turn when left alone
      })
      controls.addEventListener('change', kick)

      // Tap (not drag) on a muscle selects it.
      const ray = new THREE.Raycaster(), ptr = new THREE.Vector2()
      let down = null
      const onDown = e => { down = { x: e.clientX, y: e.clientY } }
      const onUp = e => {
        if (!down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 6 || !onMuscle) return
        const r = renderer.domElement.getBoundingClientRect()
        ptr.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1)
        ray.setFromCamera(ptr, camera)
        const hit = ray.intersectObjects(Object.values(groups), false)[0]
        const slug = hit && hit.object.userData.slug
        if (slug && MUSCLE_NAME[slug]) onMuscle(slug)
      }
      renderer.domElement.addEventListener('pointerdown', onDown)
      renderer.domElement.addEventListener('pointerup', onUp)

      const io = new IntersectionObserver(([en]) => {
        visible = en.isIntersecting
        if (visible) kick(); else { renderer.setAnimationLoop(null); running = false }
      })
      io.observe(el)
      const ro = new ResizeObserver(() => {
        renderer.setSize(W(), H()); camera.aspect = W() / H(); camera.updateProjectionMatrix(); kick()
      })
      ro.observe(el)

      const paint = (lv, sel) => {
        for (const slug in groups) {
          const m = groups[slug].material
          if (slug === '_bone' || slug === '_muscle') continue
          const l = lv[slug] || 0
          m.color.set(l ? LEVEL[l] : SKIN)
          m.emissive.set(sel === slug ? '#5a2a18' : l ? '#2a0904' : '#000000')
          m.emissiveIntensity = sel === slug ? 1 : 0.35
        }
        kick()
      }

      const loader = new GLTFLoader()
      loader.setMeshoptDecoder(MeshoptDecoder)
      loader.load(MODEL_URL, gltf => {
        if (dead) return
        gltf.scene.traverse(o => {
          if (!o.isMesh) return
          const slug = o.name || o.parent?.name
          o.geometry.computeVertexNormals()
          o.userData.slug = slug
          o.material = slug === '_bone' ? mat(BONE, { roughness: 0.75 })
            : slug === '_muscle' ? mat(OTHER)
            : mat(SKIN)
          mats[slug] = o.material
          groups[slug] = o
        })
        scene.add(gltf.scene)
        api.current.loaded = true
        paint(api.current.levels, api.current.selected)
        setReady(true)
      }, undefined, () => { if (!dead) onError && onError() })

      api.current = {
        levels, selected, loaded: false,
        paint: (lv, sel) => { api.current.levels = lv; api.current.selected = sel; if (api.current.loaded) paint(lv, sel) },
        dispose: () => {
          clearTimeout(idleTimer); io.disconnect(); ro.disconnect()
          renderer.setAnimationLoop(null); controls.dispose()
          renderer.domElement.removeEventListener('pointerdown', onDown)
          renderer.domElement.removeEventListener('pointerup', onUp)
          scene.traverse(o => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose() } })
          renderer.dispose(); renderer.domElement.remove()
        },
      }
      kick()
    }).catch(() => { if (!dead) onError && onError() })
    return () => { dead = true; api.current?.dispose?.(); api.current = null }
  }, [])

  // Re-colour when the window, the hard-set filter or the selection changes.
  const key = JSON.stringify(levels) + '|' + (selected || '')
  useEffect(() => { api.current?.paint?.(levels, selected) }, [key])

  return <div className="b3d">
    <div ref={box} className="b3d-c" />
    {!ready && <div className="b3d-load">{t('Loading 3D model…')}</div>}
    <div className="b3d-hint dim">{t('Swipe sideways to turn · pinch to zoom · tap a muscle')}</div>
  </div>
}
