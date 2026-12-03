import { OrbitControls } from '@react-three/drei';
import { Canvas, useThree } from '@react-three/fiber';
import { useEffect, useLayoutEffect, useMemo } from 'react';
import type { RoomSize } from '../../shared/room';
import { createFloorTexture } from './floorTexture';
import { buildWalls, textureRepeat } from './geometry';
import { TEXTURE_TILE, type FloorMaterial } from './materials';

/** Отодвигает камеру так, чтобы комната целиком помещалась и в узком окне. */
const FitCamera = ({ room }: { room: RoomSize }) => {
  const camera = useThree((state) => state.camera);
  const aspect = useThree((state) => state.size.width / state.size.height);
  const invalidate = useThree((state) => state.invalidate);

  useLayoutEffect(() => {
    const radius = Math.hypot(room.length, room.width, room.height) / 2;
    const halfFov = (22.5 * Math.PI) / 180;
    const narrowest = Math.min(halfFov, Math.atan(Math.tan(halfFov) * aspect));
    camera.position.setLength((1.1 * radius) / Math.sin(narrowest));
    camera.lookAt(0, room.height / 4, 0);
    invalidate();
  }, [camera, aspect, invalidate, room]);

  return null;
};

const Floor = ({ room, material }: { room: RoomSize; material: FloorMaterial }) => {
  const texture = useMemo(() => createFloorTexture(material), [material]);
  useEffect(() => () => texture.dispose(), [texture]);
  const [u, v] = textureRepeat(room, TEXTURE_TILE);
  texture.repeat.set(u, v);

  return (
    <mesh rotation-x={-Math.PI / 2}>
      <planeGeometry args={[room.length, room.width]} />
      <meshStandardMaterial key={texture.uuid} map={texture} roughness={0.75} />
    </mesh>
  );
};

export const RoomScene = ({ room, material }: { room: RoomSize; material: FloorMaterial }) => {
  return (
    // frameloop="demand": кадры рисуются только при изменениях — бережём офисные ноутбуки.
    <Canvas frameloop="demand" dpr={[1, 2]} camera={{ position: [6, 7.5, 9], fov: 45, far: 500 }}>
      <color attach="background" args={['#e9edf1']} />
      <FitCamera room={room} />
      <ambientLight intensity={1.4} />
      <directionalLight position={[3, 8, 5]} intensity={1.2} />
      <Floor room={room} material={material} />
      {buildWalls(room).map((wall) => (
        <mesh key={wall.id} position={wall.position} rotation-y={wall.rotationY}>
          <planeGeometry args={wall.size} />
          <meshStandardMaterial color="#f2f0ea" />
        </mesh>
      ))}
      <OrbitControls
        makeDefault
        target={[0, room.height / 4, 0]}
        maxPolarAngle={Math.PI / 2 - 0.05}
        minDistance={1}
        maxDistance={150}
      />
    </Canvas>
  );
};
