import { ImageResponse } from "next/og";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "netmekan — internetin ortak mekânı";

export default function OpenGraphImage() {
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        background: "linear-gradient(135deg, #0b1220 0%, #0f766e 100%)",
        color: "white",
        padding: "64px",
        fontFamily: "system-ui, sans-serif",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 18, fontSize: 32 }}>
        <div
          style={{
            width: 56,
            height: 56,
            borderRadius: 16,
            background: "#14b8a6",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontWeight: 800,
            fontSize: 40,
          }}
        >
          n
        </div>
        netmekan
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
        <div style={{ fontSize: 72, fontWeight: 800, lineHeight: 1.1, letterSpacing: -2 }}>
          İnternetin ortak mekânı
        </div>
        <div style={{ fontSize: 30, color: "#ccfbf1" }}>Forum · Sohbet · Kültür · Oyunlar</div>
      </div>
      <div style={{ fontSize: 24, color: "#99f6e4" }}>netmekan.local</div>
    </div>,
    size,
  );
}
