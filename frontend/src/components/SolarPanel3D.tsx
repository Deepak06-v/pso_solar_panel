import React, { useRef, useMemo } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls, Text } from '@react-three/drei';
import * as THREE from 'three';

interface SolarPanel3DProps {
  tilt: number;
  azimuth: number;
  sunElevation?: number;
  sunAzimuth?: number;
}

// Convert spherical solar coordinates to 3D Cartesian coordinates
function solarToCartesian(elevationDeg: number, azimuthDeg: number, distance: number = 10): [number, number, number] {
  const elevRad = (elevationDeg * Math.PI) / 180;
  // 0=N (-Z), 90=E (+X), 180=S (+Z), 270=W (-X)
  const azRad = (azimuthDeg * Math.PI) / 180;
  const x = distance * Math.cos(elevRad) * Math.sin(azRad);
  const y = distance * Math.sin(elevRad);
  const z = -distance * Math.cos(elevRad) * Math.cos(azRad);
  return [x, y, z];
}

// Monochromatic Solar Panel Mechanism
function PanelAssembly({ tilt, azimuth }: { tilt: number; azimuth: number }) {
  const azimuthGroupRef = useRef<THREE.Group>(null);
  const tiltGroupRef = useRef<THREE.Group>(null);

  // Smooth lerp to target angles
  useFrame((_, delta) => {
    if (azimuthGroupRef.current) {
      const targetAzimuthRad = -((azimuth - 180) * Math.PI) / 180;
      azimuthGroupRef.current.rotation.y = THREE.MathUtils.damp(
        azimuthGroupRef.current.rotation.y,
        targetAzimuthRad,
        6,
        delta
      );
    }
    if (tiltGroupRef.current) {
      const targetTiltRad = (tilt * Math.PI) / 180;
      tiltGroupRef.current.rotation.x = THREE.MathUtils.damp(
        tiltGroupRef.current.rotation.x,
        targetTiltRad,
        6,
        delta
      );
    }
  });

  // Generate 6 x 10 cells
  const cells = useMemo(() => {
    const list = [];
    const rows = 10;
    const cols = 6;
    const cellW = 0.28;
    const cellH = 0.28;
    const gap = 0.02;
    const totalW = cols * (cellW + gap);
    const totalH = rows * (cellH + gap);
    const startX = -totalW / 2 + cellW / 2;
    const startY = -totalH / 2 + cellH / 2;

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        list.push({
          id: `${r}-${c}`,
          x: startX + c * (cellW + gap),
          y: startY + r * (cellH + gap),
        });
      }
    }
    return list;
  }, []);

  return (
    <group position={[0, 0, 0]}>
      {/* Ground circular mounting plate */}
      <mesh position={[0, 0.02, 0]}>
        <cylinderGeometry args={[1.5, 1.6, 0.05, 48]} />
        <meshStandardMaterial color="#EAEAEA" roughness={0.8} metalness={0.2} />
      </mesh>

      {/* Main vertical mounting post */}
      <mesh position={[0, 0.75, 0]} castShadow>
        <cylinderGeometry args={[0.08, 0.1, 1.4, 24]} />
        <meshStandardMaterial color="#888888" roughness={0.4} metalness={0.6} />
      </mesh>

      {/* Azimuth rotating assembly */}
      <group ref={azimuthGroupRef} position={[0, 1.45, 0]}>
        {/* Swivel collar */}
        <mesh position={[0, 0, 0]} castShadow>
          <cylinderGeometry args={[0.12, 0.12, 0.2, 24]} />
          <meshStandardMaterial color="#555555" roughness={0.3} metalness={0.7} />
        </mesh>

        {/* Mounting fork uprights */}
        <mesh position={[-0.45, 0.35, 0]} castShadow>
          <boxGeometry args={[0.06, 0.7, 0.07]} />
          <meshStandardMaterial color="#666666" roughness={0.4} metalness={0.6} />
        </mesh>
        <mesh position={[0.45, 0.35, 0]} castShadow>
          <boxGeometry args={[0.06, 0.7, 0.07]} />
          <meshStandardMaterial color="#666666" roughness={0.4} metalness={0.6} />
        </mesh>

        {/* Horizontal pivot axle */}
        <mesh position={[0, 0.65, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.045, 0.045, 1.05, 24]} />
          <meshStandardMaterial color="#333333" roughness={0.2} metalness={0.8} />
        </mesh>

        {/* Subtle ground heading arrow */}
        <group position={[0, -1.4, 1.15]}>
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <coneGeometry args={[0.09, 0.28, 16]} />
            <meshStandardMaterial color="#111111" />
          </mesh>
        </group>

        {/* Tilt rotating group */}
        <group ref={tiltGroupRef} position={[0, 0.65, 0]}>
          {/* Back chassis frame */}
          <mesh position={[0, 0, -0.05]} castShadow>
            <boxGeometry args={[1.86, 3.12, 0.04]} />
            <meshStandardMaterial color="#2B2B2B" roughness={0.6} metalness={0.4} />
          </mesh>

          {/* Anodized aluminum outer frame */}
          <mesh position={[0, 0, 0.01]} castShadow>
            <boxGeometry args={[1.92, 3.18, 0.05]} />
            <meshStandardMaterial color="#B0B0B0" roughness={0.3} metalness={0.8} />
          </mesh>

          {/* Protective glass sheet */}
          <mesh position={[0, 0, 0.032]}>
            <boxGeometry args={[1.84, 3.1, 0.01]} />
            <meshPhysicalMaterial
              color="#222222"
              roughness={0.15}
              metalness={0.1}
              transmission={0.3}
              reflectivity={0.6}
            />
          </mesh>

          {/* Monocrystalline Silicon Cells Grid */}
          <group position={[0, 0, 0.038]}>
            {cells.map((cell) => (
              <group key={cell.id} position={[cell.x, cell.y, 0]}>
                {/* Silicon cell wafer */}
                <mesh>
                  <planeGeometry args={[0.28, 0.28]} />
                  <meshStandardMaterial color="#1A1A1A" roughness={0.3} metalness={0.4} />
                </mesh>
                {/* Busbar contacts */}
                <mesh position={[0, 0, 0.001]}>
                  <planeGeometry args={[0.008, 0.28]} />
                  <meshStandardMaterial color="#E0E0E0" roughness={0.2} metalness={0.9} />
                </mesh>
                <mesh position={[-0.07, 0, 0.001]}>
                  <planeGeometry args={[0.005, 0.28]} />
                  <meshStandardMaterial color="#E0E0E0" roughness={0.2} metalness={0.9} />
                </mesh>
                <mesh position={[0.07, 0, 0.001]}>
                  <planeGeometry args={[0.005, 0.28]} />
                  <meshStandardMaterial color="#E0E0E0" roughness={0.2} metalness={0.9} />
                </mesh>
              </group>
            ))}
          </group>

          {/* Panel Surface Normal Vector */}
          <group position={[0, 0, 0.2]}>
            <mesh rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.01, 0.01, 0.35, 12]} />
              <meshBasicMaterial color="#111111" />
            </mesh>
            <mesh position={[0, 0, 0.2]} rotation={[Math.PI / 2, 0, 0]}>
              <coneGeometry args={[0.035, 0.09, 12]} />
              <meshBasicMaterial color="#111111" />
            </mesh>
          </group>
        </group>
      </group>
    </group>
  );
}

// Minimal Compass Rose
function CompassRose() {
  return (
    <group position={[0, 0.01, 0]}>
      {/* Outer thin ring */}
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[2.7, 2.73, 64]} />
        <meshBasicMaterial color="#D1D5DB" side={THREE.DoubleSide} />
      </mesh>

      {/* Axis lines */}
      <mesh position={[0, 0.015, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[0.015, 5.4]} />
        <meshBasicMaterial color="#E5E7EB" />
      </mesh>
      <mesh position={[0, 0.015, 0]} rotation={[-Math.PI / 2, 0, Math.PI / 2]}>
        <planeGeometry args={[0.015, 5.4]} />
        <meshBasicMaterial color="#E5E7EB" />
      </mesh>

      {/* Cardinal text labels */}
      <Text position={[0, 0.03, -3.0]} rotation={[-Math.PI / 2, 0, 0]} fontSize={0.3} color="#111111" fontWeight="600">
        N
      </Text>
      <Text position={[3.1, 0.03, 0]} rotation={[-Math.PI / 2, 0, -Math.PI / 2]} fontSize={0.3} color="#666666" fontWeight="600">
        E
      </Text>
      <Text position={[0, 0.03, 3.0]} rotation={[-Math.PI / 2, 0, Math.PI]} fontSize={0.3} color="#111111" fontWeight="600">
        S
      </Text>
      <Text position={[-3.1, 0.03, 0]} rotation={[-Math.PI / 2, 0, Math.PI / 2]} fontSize={0.3} color="#666666" fontWeight="600">
        W
      </Text>
    </group>
  );
}

// Minimal Sun Sphere & Rays
function SunVisual({ elevation = 52, azimuth = 180 }: { elevation?: number; azimuth?: number }) {
  const sunPos = useMemo(() => solarToCartesian(elevation, azimuth, 9.5), [elevation, azimuth]);

  return (
    <group position={sunPos}>
      <mesh>
        <sphereGeometry args={[0.4, 24, 24]} />
        <meshBasicMaterial color="#333333" />
      </mesh>

      <directionalLight
        position={[0, 0, 0]}
        target-position={[0, 1.8, 0]}
        intensity={2.2}
        color="#FFFFFF"
        castShadow
        shadow-mapSize={[1024, 1024]}
      />
    </group>
  );
}

export const SolarPanel3D: React.FC<SolarPanel3DProps> = ({
  tilt,
  azimuth,
  sunElevation = 52,
  sunAzimuth = 180,
}) => {
  return (
    <div className="relative w-full h-[420px] sm:h-[480px] rounded-lg overflow-hidden bg-[#FBFBFB] border border-[#E5E5E5]">
      <Canvas
        camera={{ position: [4.2, 3.6, 4.6], fov: 44 }}
        shadows
        gl={{ antialias: true }}
      >
        <color attach="background" args={['#FBFBFB']} />
        <ambientLight intensity={0.9} color="#FFFFFF" />

        <OrbitControls
          enablePan={false}
          minDistance={3.5}
          maxDistance={11}
          maxPolarAngle={Math.PI / 2 - 0.05}
          makeDefault
        />

        {/* Minimal ground grid */}
        <gridHelper args={[12, 24, '#E5E5E5', '#F0F0F0']} position={[0, 0, 0]} />

        {/* Sun and Lighting */}
        <SunVisual elevation={sunElevation} azimuth={sunAzimuth} />

        {/* Compass & Panel Assembly */}
        <CompassRose />
        <PanelAssembly tilt={tilt} azimuth={azimuth} />
      </Canvas>

      {/* Minimal Top-Left Overlay Badges */}
      <div className="absolute top-4 left-4 flex flex-col gap-2 pointer-events-none">
        <div className="bg-white/95 px-3 py-1.5 rounded-md border border-[#E5E5E5] text-xs shadow-xs flex items-center gap-2">
          <span className="text-[#666666]">Tilt:</span>
          <span className="font-mono font-medium text-[#111111]">{tilt.toFixed(1)}°</span>
        </div>
        <div className="bg-white/95 px-3 py-1.5 rounded-md border border-[#E5E5E5] text-xs shadow-xs flex items-center gap-2">
          <span className="text-[#666666]">Azimuth:</span>
          <span className="font-mono font-medium text-[#111111]">{azimuth.toFixed(1)}°</span>
          <span className="text-[11px] text-[#888888]">
            ({azimuth === 180 ? 'South' : azimuth < 180 ? 'SE' : 'SW'})
          </span>
        </div>
      </div>

      <div className="absolute bottom-3 right-3 text-[11px] text-[#888888] bg-white/90 px-2.5 py-1 rounded border border-[#E5E5E5] pointer-events-none">
        Drag to rotate view • Scroll to zoom
      </div>
    </div>
  );
};
