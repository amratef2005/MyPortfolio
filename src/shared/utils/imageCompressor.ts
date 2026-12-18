/**
 * Compresses an image file client-side using WebP (preserving transparency) with
 * automatic progressive resizing/quality reduction so it:
 * 1. Fits comfortably within localStorage quota (~5MB total)
 * 2. Uploads quickly under Vercel's 4.5MB serverless request body limit
 * 3. Stores compactly in PostgreSQL
 * 4. Maintains crisp visual fidelity on Retina displays
 */
function hasAlphaTransparency(ctx: CanvasRenderingContext2D, width: number, height: number): boolean {
  try {
    const data = ctx.getImageData(0, 0, width, height).data;
    // Sample every 16th pixel for fast alpha detection
    const step = 4 * 16;
    for (let i = 3; i < data.length; i += step) {
      if (data[i] < 250) return true;
    }
  } catch {
    // ignore tainted/unsupported canvas read
  }
  return false;
}

function encodeCanvas(
  canvas: HTMLCanvasElement,
  isTransparent: boolean,
  quality: number
): string {
  // WebP preserves transparency and is typically 5-10x smaller than PNG
  const webp = canvas.toDataURL('image/webp', quality);
  if (webp.startsWith('data:image/webp')) {
    return webp;
  }
  // Fallback for browsers that do not support WebP encoding
  return isTransparent
    ? canvas.toDataURL('image/png')
    : canvas.toDataURL('image/jpeg', quality);
}

export const compressImageFile = (
  file: File,
  maxDimension = 720,
  quality = 0.86,
  maxBase64Length = 450_000
): Promise<string> => {
  return new Promise((resolve) => {
    if (!file.type.startsWith('image/')) {
      const reader = new FileReader();
      reader.onload = (e) => resolve((e.target?.result as string) || '');
      reader.onerror = () => resolve('');
      reader.readAsDataURL(file);
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const dataUrl = event.target?.result as string;
      if (!dataUrl) {
        resolve('');
        return;
      }

      const img = new Image();
      img.onload = () => {
        let targetMax = maxDimension;
        let currentQuality = quality;
        let result = '';

        // Progressively reduce quality/dimensions until within size budget
        for (let attempt = 0; attempt < 5; attempt++) {
          let { width, height } = img;
          if (width > height) {
            if (width > targetMax) {
              height = Math.round((height * targetMax) / width);
              width = targetMax;
            }
          } else if (height > targetMax) {
            width = Math.round((width * targetMax) / height);
            height = targetMax;
          }

          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1, width);
          canvas.height = Math.max(1, height);

          const ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve(dataUrl);
            return;
          }

          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = 'high';
          ctx.clearRect(0, 0, canvas.width, canvas.height);
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

          const isTransparent =
            (file.type === 'image/png' || file.type === 'image/webp' || file.type === 'image/gif') &&
            hasAlphaTransparency(ctx, canvas.width, canvas.height);

          result = encodeCanvas(canvas, isTransparent, currentQuality);
          if (result.length <= maxBase64Length) {
            resolve(result);
            return;
          }

          currentQuality = Math.max(0.55, currentQuality - 0.1);
          targetMax = Math.max(160, Math.round(targetMax * 0.78));
        }

        resolve(result || dataUrl);
      };

      img.onerror = () => resolve(dataUrl);
      img.src = dataUrl;
    };

    reader.onerror = () => resolve('');
    reader.readAsDataURL(file);
  });
};
