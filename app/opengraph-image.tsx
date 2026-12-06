import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { profile, projects } from "@/lib/portfolio";

export const alt = `${profile.name} — ${profile.role}`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const editorialFont = readFile(join(process.cwd(), "public/fonts/instrument-serif-latin.woff"));
const avatarFile = readFile(join(process.cwd(), "public/media/luther-profile.png"), "base64");

export default async function OpenGraphImage() {
  const [fontData, avatarBase64] = await Promise.all([editorialFont, avatarFile]);
  const publishedCount = projects.filter((project) => project.status === "published").length;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "56px 64px",
          background: "#101010",
          color: "#f5f5f2",
          fontFamily: "sans-serif",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            borderBottom: "1px solid #3d3d3d",
            paddingBottom: "28px",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "18px" }}>
            <img
              src={`data:image/png;base64,${avatarBase64}`}
              width={72}
              height={72}
              style={{ borderRadius: "999px", objectFit: "cover", border: "1px solid #3d3d3d" }}
            />
            <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
              <span style={{ fontSize: 22, fontWeight: 700, letterSpacing: "-0.03em" }}>LOTER</span>
              <span style={{ fontSize: 18, color: "#c2c2c2" }}>{profile.handle}</span>
            </div>
          </div>
          <span
            style={{
              fontSize: 18,
              color: "#c2c2c2",
              border: "1px solid #3d3d3d",
              borderRadius: "999px",
              padding: "8px 18px",
            }}
          >
            {publishedCount} published projects
          </span>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
          <div
            style={{
              fontFamily: "Instrument Serif",
              fontSize: 78,
              lineHeight: 1.04,
              letterSpacing: "-0.02em",
              color: "#ffffff",
            }}
          >
            {profile.name}
          </div>
          <div style={{ fontSize: 28, color: "#c2c2c2" }}>{profile.role}</div>
        </div>

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            borderTop: "1px solid #3d3d3d",
            paddingTop: "24px",
            fontSize: 18,
            color: "#aaaaaa",
          }}
        >
          <span>Full-stack web · Mobile · Offline AI</span>
          <span>Project reels &amp; case studies</span>
        </div>
      </div>
    ),
    {
      ...size,
      fonts: [
        {
          name: "Instrument Serif",
          data: fontData,
          style: "normal",
          weight: 400,
        },
      ],
    },
  );
}
