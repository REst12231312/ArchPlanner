import { OrbitControls } from '@react-three/drei';
import { Canvas, useThree } from '@react-three/fiber';
import { useEffect, useLayoutEffect, useMemo } from 'react';
import { PerspectiveCamera, PlaneGeometry, Vector3, type Texture } from 'three';
import { t } from '../../i18n';
import type { RoomSize } from '../../shared/room';
import type { Product } from '../catalog/model';
import type { Design } from './design';
import { buildWalls, textureTransform, tileSize, type Wall } from './geometry';
import { useTexture } from './useTexture';
import { cameraFor, type ViewId } from './views';

const PLAIN_FLOOR = '#cfc8bc';
const SKIRTING = { height: 0.07, depth: 0.015 };

/** Ставит камеру в выбранный ракурс; дальше пользователь вращает свободно. */
const CameraRig = (props: { view: ViewId; reset: number; room: RoomSize }) => {
  const camera = useThree((state) => state.camera);
  const controls = useThree((state) => state.controls) as unknown as {
    target: Vector3;
    update: () => void;
  } | null;
  const aspect = useThree((state) => state.size.width / state.size.height);
  const invalidate = useThree((state) => state.invalidate);
  const { length, width, height } = props.room;

  useLayoutEffect(() => {
    if (!controls || !Number.isFinite(aspect) || aspect <= 0) return;
    const next = cameraFor(props.view, { length, width, height }, aspect);
    camera.position.set(...next.position);
    controls.target.set(...next.target);
    if (camera instanceof PerspectiveCamera) {
      camera.fov = next.fov;
      camera.updateProjectionMatrix();
    }
    controls.update();
    invalidate();
  }, [camera, controls, aspect, invalidate, props.view, props.reset, length, width, height]);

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

/** Стена с плинтусом. Плоскости смотрят внутрь, поэтому ближняя стена не закрывает обзор. */
const WallPanel = ({ wall, color }: { wall: Wall; color: string }) => (
  <group position={wall.position} rotation-y={wall.rotationY}>
    <mesh>
      <planeGeometry args={wall.size} />
      <meshStandardMaterial color={color} />
    </mesh>
    <mesh position={[0, -wall.size[1] / 2 + SKIRTING.height / 2, SKIRTING.depth / 2]}>
      <planeGeometry args={[wall.size[0], SKIRTING.height]} />
      <meshStandardMaterial color="#fbfaf7" />
    </mesh>
  </group>
);

export interface SceneProps {
  design: Design;
  product: Product | null;
  view: ViewId;
  /** Увеличивается при повторном выборе ракурса, чтобы вернуть камеру на место. */
  reset: number;
}

const RoomScene = ({ design, product, view, reset }: SceneProps) => {
  const { room, floor, walls } = design;
  const { texture, loading, failed } = useTexture(floor ? (product?.texture?.url ?? null) : null);

  return (
    <>
      {/* frameloop="demand": кадры рисуются только при изменениях. Камера не сохраняется. */}
      <Canvas frameloop="demand" dpr={[1, 2]} camera={{ position: [6, 7, 9], fov: 42, far: 500 }}>
        <ambientLight intensity={1.25} />
        <directionalLight position={[3, 8, 5]} intensity={1.1} />
        <directionalLight position={[-6, 4, -3]} intensity={0.35} />
        <Floor
          length={room.length}
          width={room.width}
          texture={texture}
          product={product}
          floor={floor}
        />
        {buildWalls(room).map((wall) => (
          <WallPanel key={wall.id} wall={wall} color={walls.color} />
        ))}
        <OrbitControls makeDefault maxPolarAngle={Math.PI / 2 - 0.02} maxDistance={200} />
        <CameraRig view={view} reset={reset} room={room} />
      </Canvas>
      {(loading || failed) && (
        <p className="overlay" role="status">
          {loading ? t('Загружаем текстуру…') : t('Не удалось загрузить текстуру')}
        </p>
      )}
    </>
  );
};

export default RoomScene;
