import { ImageResponse } from "next/og";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#0d0e12",
        }}
      >
        <svg viewBox="0 0 32 32" width="180" height="180" fill="none">
          <rect width="32" height="32" rx="7" fill="#0d0e12" />
          <path d="M 11.5 11 L 6.5 16 L 11.5 21" stroke="#a1a1aa" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M 15 10 L 15 22 L 21 22" stroke="#ffffff" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M 20.5 11 L 25.5 16 L 20.5 21" stroke="#a1a1aa" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </div>
    ),
    { ...size },
  );
}
