"use client";

import Image from "next/image";
import { useState } from "react";
import { ArrowLeft, ArrowRight, ImageIcon, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import type { Project } from "@/lib/portfolio";
import { isDownloadUrl, repositoryAvailable, validExternalUrl, validMediaUrl } from "@/lib/urls";
import Modal from "./modal";
import BrandLogo from "./brand-logo";
import DownloadConfirm from "./download-confirm";
import ImagePreview from "./image-preview";
import { REEL_PREVIEW_SIZES, resolveLocalMedia } from "./project-media";

function Gallery({ images }: { images: NonNullable<Project["details"]["gallery"]> }) {
  const [index, setIndex] = useState(0);
  const [failed, setFailed] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const image = images[index];
  const localImage = resolveLocalMedia(image.url);
  function select(next: number) { setFailed(false); setIndex(next); }

  return <section className="case-gallery" aria-label="Project media gallery">
    <h3>Gallery</h3>
    <figure>{failed ? <div className="gallery-unavailable"><ImageIcon size={24} /><p>Image unavailable</p></div> : <button type="button" className="gallery-image-button" onClick={() => setExpanded(true)} aria-label={`Open full-size image: ${image.alt}`}>{image.url.startsWith("/") ? <Image key={image.url} src={localImage ?? image.url} alt={image.alt} width={1200} height={800} sizes={REEL_PREVIEW_SIZES} loading="eager" placeholder={localImage ? "blur" : "empty"} style={{ width: "100%", height: "auto", maxHeight: "420px", objectFit: "contain" }} onError={() => setFailed(true)} /> : <img key={image.url} src={image.url} alt={image.alt} loading="eager" decoding="async" onError={() => setFailed(true)} />}</button>}{image.caption && <figcaption>{image.caption}</figcaption>}</figure>
    {images.length > 1 && <div className="gallery-navigation"><button type="button" className="icon-button" disabled={index === 0} onClick={() => select(index - 1)} aria-label="Previous screenshot"><ArrowLeft size={18} /></button><span aria-live="polite">{index + 1} / {images.length}</span><button type="button" className="icon-button" disabled={index === images.length - 1} onClick={() => select(index + 1)} aria-label="Next screenshot"><ArrowRight size={18} /></button></div>}
    {expanded && <ImagePreview image={image} onClose={() => setExpanded(false)} />}
  </section>;
}

export default function ProjectDetails({ project, onClose }: { project: Project; onClose: () => void }) {
  const [downloadOpen, setDownloadOpen] = useState(false);
  const details = project.details;
  const gallery = details.gallery?.filter((image) => validMediaUrl(image.url)) ?? [];
  const validLive = validExternalUrl(project.live_url) || Boolean(project.download_via_email);
  const needsDownloadModal = isDownloadUrl(project.live_url) || Boolean(project.download_via_email);
  return <><Modal kind="details" labelId="details-title" onClose={onClose}>
    <motion.section className="details-panel" initial={{ y: 30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 20, opacity: 0 }}>
      <button type="button" className="icon-button details-close" onClick={onClose} aria-label="Close details"><X size={20} /></button>
      <h2 id="details-title">{project.title}</h2>
      {project.description && <><h3>Overview</h3><p>{project.description}</p></>}
      {details.problem && <><h3>Problem</h3><p>{details.problem}</p></>}
      {details.solution && <><h3>Solution</h3><p>{details.solution}</p></>}
      {details.features.length > 0 && <><h3>Key features</h3><ul>{details.features.map((feature) => <li key={feature}>{feature}</li>)}</ul></>}
      {project.tech_stack.length > 0 && <><h3>Technology stack</h3><div className="tag-list">{project.tech_stack.map((tag) => <span className="tag" key={tag}><BrandLogo name={tag} size={13} />{tag}</span>)}</div></>}
      {details.architecture && <><h3>System architecture</h3><p>{details.architecture}</p></>}
      {details.process && <><h3>Development process</h3><p>{details.process}</p></>}
      {details.challenges && <><h3>Challenges & solutions</h3><p>{details.challenges}</p></>}
      {Boolean(details.outcomes?.length) && <><h3>Results & outcomes</h3><ul>{details.outcomes!.map((outcome) => <li key={outcome}>{outcome}</li>)}</ul></>}
      {gallery.length > 0 && <Gallery images={gallery} />}
      {(validLive || repositoryAvailable(project)) && <div className="details-links">
        {validLive && (needsDownloadModal
          ? <button type="button" onClick={() => setDownloadOpen(true)}>Live View <ArrowRight size={15} /></button>
          : <a href={project.live_url!} target="_blank" rel="noopener noreferrer">Live View <ArrowRight size={15} /></a>)}
        {repositoryAvailable(project) && <a href={project.repository_url!} target="_blank" rel="noopener noreferrer">Source Code <ArrowRight size={15} /></a>}
      </div>}
    </motion.section>
  </Modal><AnimatePresence>{downloadOpen && <DownloadConfirm project={project} onClose={() => setDownloadOpen(false)} />}</AnimatePresence></>;
}
