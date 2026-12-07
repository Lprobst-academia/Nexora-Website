import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { PointerLockControls, Text, useTexture } from '@react-three/drei'
import { SVGLoader } from 'three/examples/jsm/loaders/SVGLoader.js'
import logoSvg from './nexora-mark.svg?raw'
import { Suspense, useEffect, useMemo, useRef, useState } from 'react'
import type { MutableRefObject, PointerEvent as ReactPointerEvent } from 'react'
import * as THREE from 'three'
import type { Game } from './data'

type Props = {
  games: Game[]
  storeName: string
  primary: string
  theme: string
  onSelect: (game: Game) => void
  interactive?: boolean
  logo?: string
}
type MoveInput = { forward: number; strafe: number }
type LookInput = { x: number; y: number }
type Spot = { p: THREE.Vector3; g: Game }

function positionFor(index: number, count: number): [number, number, number] {
  const angle = (Math.PI * 2 * index) / Math.max(count, 1)
  const radius = count > 8 ? 8.5 : 7.2
  return [Math.sin(angle) * radius, 0, Math.cos(angle) * radius]
}

function Floor({ primary }: { primary: string }) {
  const { wallTexture, floorTexture } = useMemo(() => {
    // Textures.com free "Scifi Panel" is the visual reference for this light,
    // modular showroom finish. These lightweight canvas maps keep the scene
    // self-contained until licensed downloaded PBR maps are added.
    const wallCanvas = document.createElement('canvas')
    wallCanvas.width = 512; wallCanvas.height = 512
    const wall = wallCanvas.getContext('2d')!
    wall.fillStyle = '#aeb8b5'
    wall.fillRect(0, 0, 512, 512)
    const panelW = 128, panelH = 128
    for (let y = 0; y < 512; y += panelH) {
      for (let x = 0; x < 512; x += panelW) {
        const shade = ((x / panelW + y / panelH) % 2) ? '#aeb9b5' : '#bac3bf'
        wall.fillStyle = shade
        wall.fillRect(x + 4, y + 4, panelW - 8, panelH - 8)
        wall.fillStyle = 'rgba(255,255,255,.48)'
        wall.fillRect(x + 7, y + 7, panelW - 14, 3)
        wall.fillStyle = 'rgba(35,54,47,.20)'
        wall.fillRect(x + 7, y + panelH - 10, panelW - 14, 3)
        wall.fillStyle = 'rgba(37,58,49,.28)'
        wall.fillRect(x + 7, y + 7, 2, panelH - 14)
        wall.fillStyle = 'rgba(255,255,255,.5)'
        wall.fillRect(x + panelW - 9, y + 7, 2, panelH - 14)
        // Small recessed fasteners make each panel read as a physical surface.
        for (const [bx, by] of [[x + 14, y + 14], [x + panelW - 14, y + 14], [x + 14, y + panelH - 14], [x + panelW - 14, y + panelH - 14]]) {
          wall.fillStyle = 'rgba(37,53,48,.34)'
          wall.beginPath(); wall.arc(bx, by, 2.3, 0, Math.PI * 2); wall.fill()
          wall.fillStyle = 'rgba(255,255,255,.52)'
          wall.beginPath(); wall.arc(bx - .6, by - .6, .8, 0, Math.PI * 2); wall.fill()
        }
      }
    }
    for (let i = 0; i < 1500; i++) {
      const x = Math.random() * 512, y = Math.random() * 512
      wall.fillStyle = i % 2 ? 'rgba(20,38,31,.035)' : 'rgba(255,255,255,.08)'
      wall.fillRect(x, y, 1, 1)
    }

    const floorCanvas = document.createElement('canvas')
    floorCanvas.width = 512; floorCanvas.height = 512
    const floor = floorCanvas.getContext('2d')!
    floor.fillStyle = '#343d3a'
    floor.fillRect(0, 0, 512, 512)
    const tile = 128
    for (let y = 0; y < 512; y += tile) {
      for (let x = 0; x < 512; x += tile) {
        floor.fillStyle = ((x + y) / tile) % 2 ? '#3c4642' : '#343e3a'
        floor.fillRect(x + 3, y + 3, tile - 6, tile - 6)
        floor.fillStyle = 'rgba(255,255,255,.12)'
        floor.fillRect(x + 6, y + 6, tile - 12, 2)
        floor.fillStyle = 'rgba(0,0,0,.3)'
        floor.fillRect(x + 6, y + tile - 8, tile - 12, 2)
        floor.fillStyle = 'rgba(114,229,193,.20)'
        floor.fillRect(x + 9, y + 9, 20, 2)
      }
    }
    for (let i = 0; i < 2600; i++) {
      const x = Math.random() * 512, y = Math.random() * 512
      floor.fillStyle = i % 2 ? 'rgba(0,0,0,.07)' : 'rgba(255,255,255,.045)'
      floor.fillRect(x, y, 1, 1)
    }

    const wallMap = new THREE.CanvasTexture(wallCanvas)
    wallMap.wrapS = wallMap.wrapT = THREE.RepeatWrapping
    wallMap.repeat.set(2, 1)
    wallMap.colorSpace = THREE.SRGBColorSpace
    wallMap.anisotropy = 4

    const floorMap = new THREE.CanvasTexture(floorCanvas)
    floorMap.wrapS = floorMap.wrapT = THREE.RepeatWrapping
    floorMap.repeat.set(4, 4)
    floorMap.colorSpace = THREE.SRGBColorSpace
    floorMap.anisotropy = 4
    return { wallTexture: wallMap, floorTexture: floorMap }
  }, [])

  return <group>
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.08, 0]} receiveShadow>
      <planeGeometry args={[34, 34]} />
      <meshStandardMaterial map={floorTexture} color="#ffffff" roughness={0.68} metalness={0.16} />
    </mesh>
    <gridHelper args={[34, 34, '#527d69', '#53635b']} position={[0, -0.065, 0]} />
    {[-16, 16].map(x => <mesh key={`wx${x}`} position={[x, 3, 0]}><boxGeometry args={[.16, 6, 34]}/><meshStandardMaterial map={wallTexture} roughness={.72} metalness={.12}/></mesh>)}
    {[-16, 16].map(z => <mesh key={`wz${z}`} position={[0, 3, z]}><boxGeometry args={[34, 6, .16]}/><meshStandardMaterial map={wallTexture} roughness={.72} metalness={.12}/></mesh>)}
    {[-12,-8,-4,0,4,8,12].map(x => <mesh key={`panel-${x}`} position={[x,3, -15.88]}><boxGeometry args={[.045,5.5,.035]}/><meshStandardMaterial color="#6f8279" metalness={.72} roughness={.3}/></mesh>)}
    <mesh position={[0, 6, 0]}><boxGeometry args={[32, .16, 32]}/><meshStandardMaterial color="#aab7b1" roughness={.78}/></mesh>
    {[-12, -6, 0, 6, 12].map(x => <mesh key={`lx${x}`} position={[x, 5.91, 0]}><boxGeometry args={[.025, .02, 31]}/><meshBasicMaterial color={primary}/></mesh>)}
    {[-12, -6, 0, 6, 12].map(z => <mesh key={`lz${z}`} position={[0, 5.91, z]}><boxGeometry args={[31, .02, .025]}/><meshBasicMaterial color="#7d9789"/></mesh>)}
  </group>
}
function GameDisplay({ game, position, primary, onSelect }: { game: Game; position: [number, number, number]; primary: string; onSelect: () => void }) {
  const cover = useTexture(game.cover)
  const angle = Math.atan2(-position[0], -position[2])
  const group = useRef<THREE.Group>(null)
  const [hover, setHover] = useState(false)
  return <group ref={group} position={position} rotation={[0, angle, 0]} onClick={(event) => { event.stopPropagation(); onSelect() }} onPointerOver={() => setHover(true)} onPointerOut={() => setHover(false)}>
    {/* A generous invisible hit target makes the display reliably tappable on touchscreens. */}
    <mesh position={[0, .98, .17]}>
      <planeGeometry args={[1.82, 1.92]} />
      <meshBasicMaterial transparent opacity={0} depthWrite={false} side={THREE.DoubleSide} />
    </mesh>
    <mesh position={[0, .14, 0]} castShadow receiveShadow>
      <cylinderGeometry args={[1.12, 1.2, .28, 32]} />
      <meshStandardMaterial color="#e9eee9" roughness={.62} />
    </mesh>
    <mesh position={[0, .30, 0]}>
      <cylinderGeometry args={[1.07, 1.07, .035, 32]} />
      <meshStandardMaterial color={game.accent || primary} roughness={.45} />
    </mesh>
    <mesh position={[0, .92, -.08]} castShadow>
      <boxGeometry args={[1.42, 1.55, .13]} />
      <meshStandardMaterial color="#ffffff" roughness={.4} />
    </mesh>
    <mesh position={[0, 1.30, .002]}>
      <planeGeometry args={[1.25, .70]} />
      <meshBasicMaterial map={cover} toneMapped={false} />
    </mesh>
    <Text position={[0, .82, .012]} fontSize={.125} maxWidth={1.25} color="#183323" anchorX="center" anchorY="middle" textAlign="center" fontWeight="bold">
      {game.title.toUpperCase()}
    </Text>
    <Text position={[0, .62, .012]} fontSize={.085} color="#607267" anchorX="center" anchorY="middle">
      {`${game.genre}  ·  €${game.price.toFixed(2)}`}
    </Text>
    <mesh position={[0, .43, .014]}>
      <planeGeometry args={[.82, .20]} />
      <meshBasicMaterial color={hover ? '#17683e' : primary} />
    </mesh>
    <Text position={[0, .43, .022]} fontSize={.082} color="#ffffff" anchorX="center" anchorY="middle" fontWeight="bold">
      VIEW GAME
    </Text>
    <mesh position={[-.72, .90, -.1]} rotation={[0, 0, -.13]}><boxGeometry args={[.07, 1.25, .07]}/><meshStandardMaterial color={game.accent}/></mesh>
    <mesh position={[.72, .90, -.1]} rotation={[0, 0, .13]}><boxGeometry args={[.07, 1.25, .07]}/><meshStandardMaterial color={game.accent}/></mesh>
    <pointLight position={[0, 1.5, .4]} color={game.accent || primary} intensity={hover ? .8 : .25} distance={2.8} />
  </group>
}

function Centrepiece({ primary }: { primary: string }) {
  const group = useRef<THREE.Group>(null)
  const logoMeshes = useMemo(() => {
    const parsed = new SVGLoader().parse(logoSvg)
    const geometries = parsed.paths.flatMap((path) => SVGLoader.createShapes(path).map((shape) => {
      const geometry = new THREE.ExtrudeGeometry(shape, {
        depth: 24,
        bevelEnabled: true,
        bevelSegments: 3,
        steps: 1,
        bevelSize: 2.2,
        bevelThickness: 2.2,
        curveSegments: 10,
      })
      geometry.scale(0.00235, -0.00235, 0.00235)
      geometry.computeBoundingBox()
      return geometry
    }))
    // Centre every letter/component together so the original wordmark spacing is preserved.
    const bounds = new THREE.Box3()
    geometries.forEach((geometry) => {
      geometry.computeBoundingBox()
      if (geometry.boundingBox) bounds.union(geometry.boundingBox)
    })
    const center = bounds.getCenter(new THREE.Vector3())
    return geometries.map((geometry) => {
      geometry.translate(-center.x, -center.y, -center.z)
      geometry.computeBoundingBox()
      geometry.computeVertexNormals()
      const box = geometry.boundingBox
      const hue = box ? THREE.MathUtils.mapLinear(box.min.x, -2.4, 2.4, 0.77, 0.54) : 0.65
      const material = new THREE.MeshPhysicalMaterial({
        color: new THREE.Color().setHSL(hue, 0.72, 0.68),
        metalness: 0.48,
        roughness: 0.2,
        clearcoat: 1,
        clearcoatRoughness: 0.14,
        emissive: new THREE.Color().setHSL(hue, 0.8, 0.16),
        emissiveIntensity: 0.22,
        side: THREE.DoubleSide,
      })
      return new THREE.Mesh(geometry, material)
    })
  }, [])

  useFrame((state, delta) => {
    if (!group.current) return
    group.current.rotation.y += delta * 0.10
    group.current.position.y = 3.35 + Math.sin(state.clock.elapsedTime * 0.65) * 0.045
  })

  return <group ref={group} position={[0, 3.35, -1.1]}>
    {/* The ring is a separate architectural accent; the NEXORA wordmark itself is extruded 3D geometry. */}
    <mesh rotation={[0, 0, 0]} position={[0, 0, -0.16]}>
      <torusGeometry args={[2.05, 0.045, 16, 128]} />
      <meshStandardMaterial color={primary} metalness={0.85} roughness={0.22} emissive={primary} emissiveIntensity={0.12} />
    </mesh>
    <group position={[0, 0, 0.02]} scale={[0.92, 0.92, 1]}>
      {logoMeshes.map((mesh, index) => <primitive key={index} object={mesh} />)}
    </group>
    <pointLight position={[0, 0, 0.8]} color={primary} intensity={1.2} distance={6} />
    <pointLight position={[-2, 0.4, -0.5]} color="#9c72ff" intensity={0.65} distance={4} />
    <pointLight position={[2, -0.3, -0.5]} color="#55bfff" intensity={0.65} distance={4} />
  </group>
}

function Player({ onNear, onSelect, spots, moveInput, lookInput, touchMode }: {
  onNear: (game: Game | null) => void
  onSelect: (game: Game) => void
  spots: Spot[]
  moveInput: MutableRefObject<MoveInput>
  lookInput: MutableRefObject<LookInput>
  touchMode: boolean
}) {
  const { camera } = useThree()
  const keys = useRef<Record<string, boolean>>({})
  const velocity = useRef(new THREE.Vector3())
  const desired = useRef(new THREE.Vector3())
  const forward = useRef(new THREE.Vector3())
  const right = useRef(new THREE.Vector3())
  const nearRef = useRef<Game | null>(null)
  const cameraInitialized = useRef(false)

  useEffect(() => {
    // Canvas already supplies the spawn position. Only initialize the view once;
    // remounting keyboard handlers must never snap a player back to the entrance.
    if (!cameraInitialized.current) {
      camera.position.set(0, 1.7, 0.7)
      camera.rotation.set(0, 0, 0)
      camera.rotation.order = 'YXZ'
      cameraInitialized.current = true
    }
    const down = (event: KeyboardEvent) => {
      if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.code)) keys.current[event.code] = true
      if (event.code === 'KeyE' && nearRef.current) {
        event.preventDefault()
        onSelect(nearRef.current)
      }
    }
    const up = (event: KeyboardEvent) => { keys.current[event.code] = false }
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up) }
  }, [camera, onSelect])

  useFrame((_, delta) => {
    const dt = Math.min(delta, .035)
    if (touchMode) {
      camera.rotation.y -= lookInput.current.x * .0024
      camera.rotation.x = THREE.MathUtils.clamp(camera.rotation.x - lookInput.current.y * .0024, -1.30, 1.30)
      lookInput.current.x = 0
      lookInput.current.y = 0
    }
    forward.current.set(0, 0, -1).applyQuaternion(camera.quaternion); forward.current.y = 0; forward.current.normalize()
    right.current.set(1, 0, 0).applyQuaternion(camera.quaternion); right.current.y = 0; right.current.normalize()
    const f = (keys.current.KeyW || keys.current.ArrowUp ? 1 : 0) - (keys.current.KeyS || keys.current.ArrowDown ? 1 : 0) + moveInput.current.forward
    const s = (keys.current.KeyD || keys.current.ArrowRight ? 1 : 0) - (keys.current.KeyA || keys.current.ArrowLeft ? 1 : 0) + moveInput.current.strafe
    desired.current.set(0, 0, 0)
    if (f || s) desired.current.addScaledVector(forward.current, f).addScaledVector(right.current, s)
    if (desired.current.lengthSq() > 1) desired.current.normalize()
    desired.current.multiplyScalar(4.0)
    velocity.current.lerp(desired.current, 1 - Math.exp(-(desired.current.lengthSq() ? 10 : 13) * dt))
    const next = camera.position.clone().addScaledVector(velocity.current, dt)
    const blocked = (x: number, z: number) => spots.some(spot => Math.hypot(x - spot.p.x, z - spot.p.z) < 1.55)
    let moved = false
    // Resolve each axis separately so the player can glide along a display instead of vibrating against it.
    if (Math.abs(next.x) < 14.8 && !blocked(next.x, camera.position.z)) { camera.position.x = next.x; moved = true }
    if (Math.abs(next.z) < 14.8 && !blocked(camera.position.x, next.z)) { camera.position.z = next.z; moved = true }
    if (!moved && desired.current.lengthSq() > 0) velocity.current.multiplyScalar(.25)
    camera.position.y = 1.7
    const nearest = spots.map(spot => ({ game: spot.g, distance: Math.hypot(camera.position.x - spot.p.x, camera.position.z - spot.p.z) }))
      .filter(item => item.distance < 3.8).sort((a, b) => a.distance - b.distance)[0]?.game ?? null
    if (nearest?.id !== nearRef.current?.id) { nearRef.current = nearest; onNear(nearest) }
  })
  return null
}


export default function Store3D({ games, storeName, primary, theme, onSelect, interactive = true }: Props) {
  const spots = useMemo(() => games.map((game, index) => ({ p: new THREE.Vector3(...positionFor(index, games.length)), g: game })), [games])
  const [near, setNear] = useState<Game | null>(null)
  const [touchMode, setTouchMode] = useState(false)
  const moveInput = useRef<MoveInput>({ forward: 0, strafe: 0 })
  const lookInput = useRef<LookInput>({ x: 0, y: 0 })
  const activeTouch = useRef<number | null>(null)
  const lastTouch = useRef<{ x: number; y: number } | null>(null)

  // One-finger, full-screen iPad control: horizontal drag turns the camera;
  // vertical drag looks up/down and also walks forward/back. UI controls are excluded. Interactive UI elements are excluded.
  const onTouchPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.pointerType === 'mouse' || !touchMode) return
    const target = event.target
    if (target instanceof Element && target.closest('button,a,input,textarea,select,[role="button"],.near-card,.store-topbar,.store-controls,.store-bottom,.store-welcome')) return
    activeTouch.current = event.pointerId
    try { event.currentTarget.setPointerCapture(event.pointerId) } catch { /* Safari may already own the pointer */ }
    lastTouch.current = { x: event.clientX, y: event.clientY }
    moveInput.current = { forward: 0, strafe: 0 }
  }
  const onTouchPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (activeTouch.current !== event.pointerId || !lastTouch.current) return
    const dx = event.clientX - lastTouch.current.x
    const dy = event.clientY - lastTouch.current.y
    // Turning follows horizontal finger movement; vertical swipes walk.
    lookInput.current.x += dx * 1.05
    // Vertical finger movement now controls camera pitch as well as walking.
    // Drag down looks toward the floor; drag up looks toward the ceiling.
    lookInput.current.y += dy * 1.05
    moveInput.current = { forward: THREE.MathUtils.clamp(-dy * 0.028, -1, 1), strafe: 0 }
    lastTouch.current = { x: event.clientX, y: event.clientY }
    event.preventDefault()
  }
  const onTouchPointerUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (activeTouch.current !== event.pointerId) return
    try { event.currentTarget.releasePointerCapture(event.pointerId) } catch { /* capture may already be released */ }
    activeTouch.current = null
    lastTouch.current = null
    moveInput.current = { forward: 0, strafe: 0 }
  }
  useEffect(() => {
    const query = window.matchMedia('(pointer: coarse)')
    const update = () => setTouchMode(query.matches || navigator.maxTouchPoints > 0)
    update(); query.addEventListener?.('change', update)
    return () => query.removeEventListener?.('change', update)
  }, [])
  const dark = theme === 'dark'
  return <div className={`store-canvas ${touchMode ? 'touch-enabled' : ''}`} onPointerDown={onTouchPointerDown} onPointerMove={onTouchPointerMove} onPointerUp={onTouchPointerUp} onPointerCancel={onTouchPointerUp}>
    <Canvas shadows={!touchMode} camera={{ position: [0, 1.7, .7], fov: touchMode ? 76 : 70 }} dpr={touchMode ? [1, 1.25] : [1, 1.5]} gl={{ antialias: !touchMode, alpha: false, powerPreference: 'high-performance' }} style={{ touchAction: 'none' }}>
      <color attach="background" args={[dark ? '#eaf1eb' : '#f1f7f2']} />
      <fog attach="fog" args={['#f1f7f2', 22, 36]} />
      <ambientLight intensity={1.4} />
      <directionalLight position={[5, 10, 4]} intensity={1.7} castShadow={!touchMode} shadow-mapSize={[512, 512]} />
      <pointLight position={[0, 4, 0]} color={primary} intensity={.8} distance={18} />
      <Suspense fallback={null}>
        <Floor primary={primary} />
        <Centrepiece primary={primary} />
        <group position={[0, 0, -13]}>
          <Text position={[0, 4.3, 0]} fontSize={.42} color="#1b3b28" anchorX="center" anchorY="middle" fontWeight="bold">{storeName || 'YOUR GAME STORE'}</Text>
          <Text position={[0, 3.85, 0]} fontSize={.14} color="#668071" anchorX="center" anchorY="middle" letterSpacing={.12}>DISCOVER YOUR NEXT WORLD</Text>
        </group>
        {games.map((game, index) => <GameDisplay key={game.id} game={game} position={positionFor(index, games.length)} primary={primary} onSelect={() => onSelect(game)} />)}
      </Suspense>
      {interactive && <>
        <Player onNear={setNear} onSelect={onSelect} spots={spots} moveInput={moveInput} lookInput={lookInput} touchMode={touchMode} />
        {!touchMode && <PointerLockControls />}
      </>}
    </Canvas>
    {interactive && <>
      <div className="interaction-hud">{near ? <div className="near-card"><span className="keycap">{touchMode ? 'TAP' : 'E'}</span><span>{touchMode ? 'TAP TO OPEN' : 'PRESS E TO OPEN'} <b>{near.title}</b></span><button onClick={() => onSelect(near)} type="button">OPEN ↗</button></div> : !touchMode ? <div className="aim-dot" /> : null}</div>
      {touchMode && <div className="touch-fullscreen-hint" aria-hidden="true">DRAG ANYWHERE · UP/DOWN TO WALK · LEFT/RIGHT TO TURN</div>}
    </>}
  </div>
}
