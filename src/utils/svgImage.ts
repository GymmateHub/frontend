/**
 * Draws an <svg> on the page onto a square PNG with a white background and
 * downloads it. Used for QR codes, so pixels stay sharp (no smoothing).
 */
export async function downloadSvgAsPng(svg: SVGSVGElement, fileName: string, size = 1024): Promise<void> {
  const markup = new XMLSerializer().serializeToString(svg);
  const image = new Image();
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(markup)}`;
  await image.decode();

  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("This browser can't draw images.");
  context.imageSmoothingEnabled = false;
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, size, size);
  context.drawImage(image, 0, 0, size, size);

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
  if (!blob) throw new Error("This browser couldn't make the image.");

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  // Revoke after the download has started; revoking at once can cancel it.
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
