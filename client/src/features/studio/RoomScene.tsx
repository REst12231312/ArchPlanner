import { OrbitControls } from '@react-three/drei';
import { Canvas, useThree } from '@react-three/fiber';
import { useEffect, useLayoutEffect, useMemo } from 'react';
import { PlaneGeometry, type Texture } from 'three';
import type { RoomSize } from '../../shared/room';
import type { Product } from '../catalog/model';
import type { Design } from './design';
import { buildWalls, textureTransform, tileSize } from './geometry';
import { useTexture } from './useTexture';

const PLAIN_FLOOR = '#cfc8bc';

/** Отодвигает камеру так, чтобы комната целиком помещалась и в узком окне. */
const FitCamera = ({ length, width, height }: RoomSize) => {
  const camera = useThree((state) => state.camera);
  const aspect = useThree((state) => state.size.width / state.size.height);
  const invalidate = useThree((state) => state.invalidate);

  useLayoutEffect(() => {
    if (!Number.isFinite(aspect) || aspect <= 0) return;
    const radius = Math.hypot(length, width, height) / 2;
    const halfFov = (22.5 * Math.PI) / 180;
    const narrowest = Math.min(halfFov, Math.atan(Math.tan(halfFov) * aspect));
    camera.position.setLength((1.1 * radius) / Math.sin(narrowest));
    camera.lookAt(0, height / 4, 0);
    invalidate();
  }, [camera, aspect, invalidate, length, width, height]);

  return null;
};

interface FloorProps {
  length: number;
  width: number;
  texture: Texture | null;
  product: Product | null;
  floor: Design['floor'];
}

const Floor = ({ length, width, texture, product, floor }: FloorProps) => {
  const invalidate = useThree((state) => state.invalidate);
  const geometry = useMemo(() => {
    const plane = new PlaneGeometry(length, width);
    const uv = plane.getAttribute('uv');
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * length, uv.getY(i) * width);
    return plane;
  }, [length, width]);
  useEffect(() => () => geometry.dispose(), [geometry]);

  useLayoutEffect(() => {
    if (texture && product && floor) {
      const tile = tileSize(product, texture.image as { width: number; height: number });
      const { repeat, rotation } = textureTransform(tile, floor.textureScale, floor.rotationDeg);
      texture.repeat.set(...repeat);
      texture.rotation = rotation;
    }
    invalidate();
  }, [texture, product, floor, invalidate]);

  return (
    <mesh rotation-x={-Math.PI / 2} geometry={geometry}>
      <meshStandardMaterial
        key={texture?.uuid ?? 'plain'}
        map={texture}
        color={texture ? '#ffffff' : PLAIN_FLOOR}
        roughness={0.75}
      />
    </mesh>
  );
};

export interface SceneProps {
  design: Design;
  product: Product | null;
}

const RoomScene = ({ design, product }: SceneProps) => {
  const { room, floor, walls } = design;
  const { texture, loading, failed } = useTexture(floor ? (product?.texture?.url ?? null) : null);

  return (
    <>
      {/* frameloop="demand": кадры рисуются только при изменениях. Камера не сохраняется. */}
      <Canvas frameloop="demand" dpr={[1, 2]} camera={{ position: [6, 7.5, 9], fov: 45, far: 500 }}>
        <color attach="background" args={['#e9edf1']} />
        <FitCamera {...room} />
        <ambientLight intensity={1.4} />
        <directionalLight position={[3, 8, 5]} intensity={1.2} />
        <Floor
          length={room.length}
          width={room.width}
          texture={texture}
          product={product}
          floor={floor}
        />
        {buildWalls(room).map((wall) => (
          <mesh key={wall.id} position={wall.position} rotation-y={wall.rotationY}>
            <planeGeometry args={wall.size} />
            <meshStandardMaterial color={walls.color} />
          </mesh>
        ))}
        <OrbitControls
          makeDefault
          target={[0, room.height / 4, 0]}
          maxPolarAngle={Math.PI / 2 - 0.05}
          minDistance={1}
          maxDistance={200}
        />
      </Canvas>
      {(loading || failed) && (
        <p className="overlay" role="status">
          {loading ? 'Загружаем текстуру…' : 'Не удалось загрузить текстуру'}
        </p>
      )}
    </>
  );
};

export default RoomScene;
