import { ImageResponse } from "next/og";

const ICON_SIZES = new Set(["48", "192", "512"]);

export const dynamicParams = false;

export function generateStaticParams() {
  return [{ size: "48" }, { size: "192" }, { size: "512" }];
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ size: string }> },
) {
  const { size } = await context.params;
  if (!ICON_SIZES.has(size)) {
    return new Response("Not found", { status: 404 });
  }

  const dim = Number(size);
  const response = new ImageResponse(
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
        <svg viewBox="0 0 32 32" width={dim} height={dim} fill="none">
          <rect width="32" height="32" rx="7" fill="#0d0e12" />
          <path d="M 11.5 11 L 6.5 16 L 11.5 21" stroke="#a1a1aa" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M 15 10 L 15 22 L 21 22" stroke="#ffffff" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M 20.5 11 L 25.5 16 L 20.5 21" stroke="#a1a1aa" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </div>
    ),
    { width: dim, height: dim },
  );

  response.headers.set("Cache-Control", "public, max-age=31536000, immutable");
  return response;
}
