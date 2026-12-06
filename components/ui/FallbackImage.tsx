"use client";

import { useEffect, useState } from "react";

type FallbackImageProps = {
  src?: string | null;
  alt: string;
  className?: string;
  fallback?: string;
  loading?: "lazy" | "eager";
};

const DEFAULT_FALLBACK = "/images/item-digital.svg";

export default function FallbackImage({
  src,
  alt,
  className,
  fallback = DEFAULT_FALLBACK,
  loading,
}: FallbackImageProps) {
  const [current, setCurrent] = useState(src || fallback);

  useEffect(() => {
    setCurrent(src || fallback);
  }, [src, fallback]);

  return (
    <img
      src={current}
      alt={alt}
      className={className}
      loading={loading}
      decoding="async"
      onError={() => setCurrent(fallback)}
    />
  );
}
