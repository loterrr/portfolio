"use client";

import Image from "next/image";
import { useId } from "react";
import { X } from "lucide-react";
import Modal from "./modal";
import { resolveLocalMedia } from "./project-media";

export default function ImagePreview({ image, onClose }: { image: { url: string; alt: string; caption?: string }; onClose: () => void }) {
  const labelId = useId();
  const localImage = resolveLocalMedia(image.url);
  return <Modal kind="image" labelId={labelId} onClose={onClose}>
    <button type="button" className="icon-button image-viewer-close" onClick={onClose} aria-label="Close image preview"><X size={22} /></button>
    <figure className="image-viewer">
      <span id={labelId} className="sr-only">{image.alt}</span>
      <div className="image-viewer-stage">
        {image.url.startsWith("/")
          ? <Image src={localImage ?? image.url} alt={image.alt} fill sizes="100vw" loading="eager" placeholder={localImage ? "blur" : "empty"} style={{ objectFit: "contain" }} />
          : <img src={image.url} alt={image.alt} loading="eager" decoding="async" />}
      </div>
      {image.caption && <figcaption>{image.caption}</figcaption>}
    </figure>
  </Modal>;
}
