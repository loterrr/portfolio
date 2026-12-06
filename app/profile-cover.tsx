"use client";

import Image from "next/image";
import { profile } from "@/lib/portfolio";

export default function ProfileCover() {
  const banner = profile.bannerUrl || "/media/cover-banner.png";

  return (
    <div className="profile-cover-wrap" aria-label="Personal cover banner">
      {banner.startsWith("/") ? (
        <Image
          src={banner}
          alt={`${profile.name} cover banner`}
          className="profile-cover-img"
          fill
          preload={true}
          sizes="(max-width: 699px) 100vw, (max-width: 1023px) 760px, 330px"
        />
      ) : (
        <img
          src={banner}
          alt={`${profile.name} cover banner`}
          className="profile-cover-img"
          width={1200}
          height={320}
          loading="eager"
          decoding="async"
        />
      )}
    </div>
  );
}
