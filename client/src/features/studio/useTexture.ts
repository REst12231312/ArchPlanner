import { useEffect, useState } from 'react';
import { RepeatWrapping, SRGBColorSpace, TextureLoader, type Texture } from 'three';

/** Загружает только выбранную текстуру (lazy-load) и освобождает память при смене. */
export const useTexture = (url: string | null) => {
  const [result, setResult] = useState<{ url: string; texture: Texture | null }>();

  useEffect(() => {
    if (!url) return;
    let cancelled = false;
    let loaded: Texture | undefined;
    new TextureLoader().load(
      url,
      (texture) => {
        if (cancelled) {
          texture.dispose();
          return;
        }
        texture.wrapS = RepeatWrapping;
        texture.wrapT = RepeatWrapping;
        texture.colorSpace = SRGBColorSpace;
        texture.anisotropy = 8;
        loaded = texture;
        setResult({ url, texture });
      },
      undefined,
      () => !cancelled && setResult({ url, texture: null }),
    );
    return () => {
      cancelled = true;
      loaded?.dispose();
    };
  }, [url]);

  const current = url && result?.url === url ? result : undefined;
  return {
    texture: current?.texture ?? null,
    loading: Boolean(url) && !current,
    failed: current !== undefined && current.texture === null,
  };
};
