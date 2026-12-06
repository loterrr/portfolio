"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowUpRight, Check, Copy, Globe2, Mail, X } from "lucide-react";
import { motion } from "motion/react";
import { profile } from "@/lib/portfolio";
import { validExternalUrl, validMediaUrl } from "@/lib/urls";
import Modal from "./modal";
import BrandLogo from "./brand-logo";

export default function ContactPanel({ onClose }: { onClose: () => void }) {
  const [copied, setCopied] = useState(false);
  const copyTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const links = [
    { label: "GitHub", href: profile.socialLinks.github },
    { label: "LinkedIn", href: profile.socialLinks.linkedin },
    { label: "Website", href: profile.socialLinks.website },
  ].filter((link) => validExternalUrl(link.href));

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

  return <Modal kind="details" labelId="contact-title" onClose={onClose}>
    <motion.section className="details-panel contact-panel" initial={{ y: 25, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 20, opacity: 0 }}>
      <button type="button" className="icon-button details-close" onClick={onClose} aria-label="Close contact"><X size={20} /></button>
      <h2 id="contact-title">Get in touch</h2>
      {profile.email ? <>
        <p className="contact-subtitle">Open to junior roles, internships, and freelance work · Philippines (UTC+8).</p>
        <div className="contact-primary">
          <a className="button button-primary contact-email" href={`mailto:${profile.email}`}><Mail size={16} aria-hidden="true" /><span>{profile.email}</span></a>
          <button type="button" className="button button-outline contact-copy" onClick={() => void copyEmail()} aria-label={copied ? "Email copied" : `Copy ${profile.email}`}>
            {copied ? <Check size={15} aria-hidden="true" /> : <Copy size={15} aria-hidden="true" />}
            <span>{copied ? "Copied" : "Copy"}</span>
          </button>
          <span className="sr-only" role="status" aria-live="polite">{copied ? "Email copied to clipboard." : ""}</span>
        </div>
      </> : <p className="contact-subtitle">Contact details have not been published yet.</p>}
      {(links.length > 0 || validMediaUrl(profile.resumeUrl)) && <div className="contact-footer">
        {links.length > 0 && <div className="contact-links">{links.map(({ label, href }) => <a key={label} href={href} target="_blank" rel="noopener noreferrer"><BrandLogo name={label} size={16} fallback={<Globe2 size={16} />} /><span>{label}</span><ArrowUpRight size={13} aria-hidden="true" /></a>)}</div>}
        {validMediaUrl(profile.resumeUrl) ? <a className="button button-outline contact-resume" href={profile.resumeUrl} download>Download CV</a> : <p className="muted-empty">Résumé unavailable.</p>}
      </div>}
    </motion.section>
  </Modal>;
}
