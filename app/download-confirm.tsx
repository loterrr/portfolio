"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Code2, Copy, Download, Mail, X } from "lucide-react";
import { motion } from "motion/react";
import { profile, type Project } from "@/lib/portfolio";
import { downloadFilename, repositoryAvailable } from "@/lib/urls";
import Modal from "./modal";

export default function DownloadConfirm({ project, onClose }: { project: Project; onClose: () => void }) {
  const [copied, setCopied] = useState(false);
  const copyTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => {
    if (copyTimer.current) clearTimeout(copyTimer.current);
  }, []);

  async function copyEmail() {
    if (!profile.email) return;
    try {
      await navigator.clipboard.writeText(profile.email);
      setCopied(true);
      if (copyTimer.current) clearTimeout(copyTimer.current);
      copyTimer.current = setTimeout(() => setCopied(false), 2000);
    } catch {
      window.location.href = `mailto:${profile.email}`;
    }
  }

  if (project.download_via_email) {
    const subject = encodeURIComponent(`${project.title} APK Download Request`);
    const body = encodeURIComponent(`Hi Luther,\n\nI'd like to request the Google Drive APK download link for ${project.title}.\n\nThanks!`);
    const mailtoHref = `mailto:${profile.email}?subject=${subject}&body=${body}`;
    return <Modal kind="details" labelId="download-confirm-title" onClose={onClose}>
      <motion.section className="details-panel contact-panel download-panel" initial={{ y: 25, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 20, opacity: 0 }}>
        <button type="button" className="icon-button details-close" onClick={onClose} aria-label="Close download dialog"><X size={20} /></button>
        <h2 id="download-confirm-title">Request {project.title} APK</h2>
        <p className="download-note">{project.download_note || "Send me an email and I'll reply with a Google Drive link to download the Android APK."}</p>
        <div className="download-actions">
          <a className="button button-primary" href={mailtoHref} onClick={onClose}>
            <Mail size={16} aria-hidden="true" />
            <span>{profile.email}</span>
          </a>
          <button type="button" className="button button-outline" onClick={() => void copyEmail()} aria-label={copied ? "Email copied" : `Copy ${profile.email}`}>
            {copied ? <Check size={15} aria-hidden="true" /> : <Copy size={15} aria-hidden="true" />}
            <span>{copied ? "Copied" : "Copy"}</span>
          </button>
          <button type="button" className="button button-outline" onClick={onClose}>Cancel</button>
          <span className="sr-only" role="status" aria-live="polite">{copied ? "Email copied to clipboard." : ""}</span>
        </div>
      </motion.section>
    </Modal>;
  }

  const url = project.live_url;
  if (!url) return null;
  const filename = downloadFilename(url);
  const hasRepo = repositoryAvailable(project);

  return <Modal kind="details" labelId="download-confirm-title" onClose={onClose}>
    <motion.section className="details-panel contact-panel download-panel" initial={{ y: 25, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 20, opacity: 0 }}>
      <button type="button" className="icon-button details-close" onClick={onClose} aria-label="Close download dialog"><X size={20} /></button>
      <h2 id="download-confirm-title">Download {project.title}</h2>
      <p className="contact-subtitle">This Live View link downloads an installer file directly instead of opening a web app.</p>
      <p className="download-file"><code>{filename}</code></p>
      {project.download_note && <p className="download-note">{project.download_note}</p>}
      <div className="download-actions">
        <a
          className="button button-primary"
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          onClick={onClose}
        >
          <Download size={16} aria-hidden="true" />
          <span>Download</span>
        </a>
        {hasRepo && (
          <a className="button button-outline" href={project.repository_url!} target="_blank" rel="noopener noreferrer">
            <Code2 size={16} aria-hidden="true" />
            <span>Source Code</span>
          </a>
        )}
        <button type="button" className="button button-outline" onClick={onClose}>Cancel</button>
      </div>
    </motion.section>
  </Modal>;
}
