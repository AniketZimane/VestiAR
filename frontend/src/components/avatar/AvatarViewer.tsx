import { Canvas } from '@react-three/fiber'
import { OrbitControls, Environment } from '@react-three/drei'
import { SMPLXAvatar } from './SMPLXAvatar'
import type { SMPLXMeshData } from './SMPLXAvatar'
import type { BodyProfile } from '@/types'

interface AvatarViewerProps {
  profile?: BodyProfile | null
  garmentColor?: string
  showMeasurements?: boolean
  showSkeleton?: boolean
  autoRotate?: boolean
  pose?: 'standing' | 'walking' | 'arms_raised'
  meshData?: SMPLXMeshData | null
}

export function AvatarViewer({
  profile,
  garmentColor,
  showMeasurements = false,
  showSkeleton = false,
  autoRotate = false,
  pose = 'standing',
  meshData = null,
}: AvatarViewerProps) {
  return (
    <div className="relative w-full h-full min-h-[400px] rounded-2xl overflow-hidden">
      <Canvas
        shadows
        camera={{ position: [0, 1.2, 3.5], fov: 35, near: 0.01, far: 100 }}
        gl={{ antialias: true, alpha: false }}
      >
        <color attach="background" args={['#e9edf2']} />

        <ambientLight intensity={1.2} />
        <directionalLight position={[3, 5, 4]} intensity={2} castShadow />
        <directionalLight position={[-3, 2, -2]} intensity={0.7} />

        <Environment preset="city" />

        <SMPLXAvatar
          profile={profile}
          meshData={meshData}
          garmentColor={garmentColor}
          pose={pose}
          showSkeleton={showSkeleton}
          showApproximation={true}
        />

        {/* Shadow receiver plane */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 0]} receiveShadow>
          <planeGeometry args={[10, 10]} />
          <shadowMaterial opacity={0.12} />
        </mesh>

        <OrbitControls
          autoRotate={autoRotate}
          autoRotateSpeed={1}
          enablePan={false}
          minDistance={1.2}
          maxDistance={5}
          minPolarAngle={Math.PI / 6}
          maxPolarAngle={Math.PI / 1.5}
          target={[0, 0.85, 0]}
        />
      </Canvas>

      {showMeasurements && profile?.measurements && (
        <div className="absolute top-4 right-4 flex flex-col gap-1 pointer-events-none">
          {(['height_cm', 'chest_cm', 'waist_cm', 'hips_cm'] as const).map(key => {
            const m = profile.measurements[key]
            if (!m) return null
            const label = key.replace('_cm', '').replace('_', ' ')
            const confColor = m.confidence === 'high' ? '#00d4ff' : m.confidence === 'medium' ? '#a78bfa' : '#f59e0b'
            return (
              <span key={key} className="text-xs bg-black/50 px-2 py-0.5 rounded font-mono"
                style={{ color: confColor }}>
                {label}: {m.value}cm
              </span>
            )
          })}
        </div>
      )}
    </div>
  )
}
