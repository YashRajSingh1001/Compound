import { writeFile } from "node:fs/promises";
import { ImageResponse } from "next/og";

function Icon({ size, padding }: { size: number; padding: number }) {
  const inner = size - padding * 2;
  const k = inner / 88;
  const ring = (r: number, w: number, color: string) => (
    <div
      style={{
        position: "absolute",
        width: r * 2 * k,
        height: r * 2 * k,
        left: (size - r * 2 * k) / 2,
        top: (size - r * 2 * k) / 2,
        borderRadius: 9999,
        border: `${w * k}px solid ${color}`,
      }}
    />
  );
  return (
    <div style={{ width: size, height: size, display: "flex", position: "relative", background: "#1B1530" }}>
      {ring(33.5, 7, "#6A3DFF")}
      {ring(22.5, 7, "#FF4F8B")}
      <div
        style={{
          position: "absolute",
          width: 16 * k,
          height: 16 * k,
          left: (size - 16 * k) / 2,
          top: (size - 16 * k) / 2,
          borderRadius: 9999,
          background: "#FFD23F",
        }}
      />
    </div>
  );
}

async function main() {
  const outputs: { file: string; size: number; padding?: number }[] = [
    { file: "public/icon-192.png", size: 192 },
    { file: "public/icon-512.png", size: 512 },
    { file: "public/icon-maskable-512.png", size: 512, padding: 64 },
    { file: "app/apple-icon.png", size: 180 },
    { file: "app/icon.png", size: 64 },
  ];
  for (const { file, size, padding = 0 } of outputs) {
    const image = new ImageResponse(<Icon size={size} padding={padding} />, { width: size, height: size });
    await writeFile(file, Buffer.from(await image.arrayBuffer()));
    console.log(`wrote ${file}`);
  }
}

main();
