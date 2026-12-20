/**
 * Compresses and converts an image to WebP (with JPEG fallback on Safari/WebKit
 * where HTMLCanvasElement.toBlob does not support image/webp).
 *
 * Prioritizes sharpness and readable flyer/menu text:
 * - Preserves already-compact WebP/JPEG files within bounds without re-encoding
 * - Never writes mismatched MIME types (fixes Safari PNG fallback shrinking images to ~150px)
 * - Caps maximum dimension at 1920px and avoids shrinking readable dimensions below 1000px long edge
 *
 * @param file - The image file to optimize
 * @param targetSizeKB - Soft target file size in KB (default: 400)
 * @returns Optimized File object in WebP or JPEG format
 * @throws Error if file is not an image or compression fails
 */
export async function compressImageToWebP(
  file: File,
  targetSizeKB: number = 400
): Promise<File> {
  if (!file.type || !file.type.startsWith('image/')) {
    throw new Error(`Invalid file type: ${file.type || 'unknown'}. Please upload an image file.`);
  }

  return new Promise((resolve, reject) => {
    const img = new Image();
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');

    if (!ctx) {
      reject(new Error('Canvas context not available'));
      return;
    }

    const objectUrl = URL.createObjectURL(file);
    const cleanup = () => URL.revokeObjectURL(objectUrl);

    const buildOutputFile = (blob: Blob, mime: 'image/webp' | 'image/jpeg'): File => {
      const ext = mime === 'image/webp' ? '.webp' : '.jpg';
      const baseName = file.name.replace(/\.[^/.]+$/, '') || 'image';
      return new File([blob], `${baseName}${ext}`, {
        type: mime,
        lastModified: Date.now(),
      });
    };

    const detectPreferredMime = (): 'image/webp' | 'image/jpeg' => {
      try {
        const probe = document.createElement('canvas');
        probe.width = 2;
        probe.height = 2;
        if (probe.toDataURL('image/webp').startsWith('data:image/webp')) {
          return 'image/webp';
        }
      } catch {
        // Fallback to JPEG below
      }
      return 'image/jpeg';
    };

    const renderBlob = async (
      w: number,
      h: number,
      quality: number,
      mime: 'image/webp' | 'image/jpeg'
    ): Promise<{ blob: Blob; actualMime: 'image/webp' | 'image/jpeg'; sizeKB: number } | null> => {
      canvas.width = w;
      canvas.height = h;
      ctx.clearRect(0, 0, w, h);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';

      if (mime === 'image/jpeg') {
        ctx.fillStyle = '#000000';
        ctx.fillRect(0, 0, w, h);
      }

      ctx.drawImage(img, 0, 0, w, h);

      const blob = await new Promise<Blob | null>((resolveBlob) => {
        canvas.toBlob((result) => resolveBlob(result), mime, quality);
      });

      if (!blob) return null;

      // Safari/WebKit returns image/png when image/webp is requested; re-encode as JPEG
      if (blob.type !== mime) {
        if (mime === 'image/webp') {
          return renderBlob(w, h, quality, 'image/jpeg');
        }
        return null;
      }

      return { blob, actualMime: mime, sizeKB: blob.size / 1024 };
    };

    img.onload = async () => {
      try {
        let width = img.naturalWidth || img.width;
        let height = img.naturalHeight || img.height;
        const maxDimension = 1920;

        // If already reasonably sized WebP/JPEG within size budget, preserve original sharpness untouched
        const fileSizeKB = file.size / 1024;
        if (
          width <= maxDimension &&
          height <= maxDimension &&
          fileSizeKB <= targetSizeKB &&
          (file.type === 'image/webp' || file.type === 'image/jpeg')
        ) {
          cleanup();
          resolve(file);
          return;
        }

        if (width > maxDimension || height > maxDimension) {
          if (width > height) {
            height = Math.round((height / width) * maxDimension);
            width = maxDimension;
          } else {
            width = Math.round((width / height) * maxDimension);
            height = maxDimension;
          }
        }

        let preferredMime = detectPreferredMime();
        let bestCandidate: { blob: Blob; actualMime: 'image/webp' | 'image/jpeg'; sizeKB: number } | null =
          null;

        // Pass 1: Keep full target resolution up to 1920px with high quality
        for (const quality of [0.92, 0.86, 0.80, 0.74]) {
          const result = await renderBlob(width, height, quality, preferredMime);
          if (!result) continue;
          preferredMime = result.actualMime;
          bestCandidate = result;
          if (result.sizeKB <= targetSizeKB) {
            cleanup();
            console.log(
              `✓ Image compressed to ${result.sizeKB.toFixed(1)} KB (${result.actualMime}, q=${Math.round(
                quality * 100
              )}%, ${width}x${height})`
            );
            resolve(buildOutputFile(result.blob, result.actualMime));
            return;
          }
        }

        // Pass 2: Gentle downscale only if still larger than target, keeping long edge >= 1000px
        const minLongEdge = Math.min(1000, Math.max(width, height));
        let currentWidth = Math.round(width * 0.88);
        let currentHeight = Math.round(height * 0.88);

        while (Math.max(currentWidth, currentHeight) >= minLongEdge) {
          for (const quality of [0.86, 0.78, 0.70]) {
            const result = await renderBlob(currentWidth, currentHeight, quality, preferredMime);
            if (!result) continue;
            preferredMime = result.actualMime;
            bestCandidate = result;
            if (result.sizeKB <= targetSizeKB) {
              cleanup();
              console.log(
                `✓ Image compressed to ${result.sizeKB.toFixed(1)} KB (${result.actualMime}, q=${Math.round(
                  quality * 100
                )}%, ${currentWidth}x${currentHeight})`
              );
              resolve(buildOutputFile(result.blob, result.actualMime));
              return;
            }
          }
          currentWidth = Math.round(currentWidth * 0.88);
          currentHeight = Math.round(currentHeight * 0.88);
        }

        // Keep sharp high-resolution candidate instead of crushing into unreadable tiny dimensions
        if (bestCandidate) {
          cleanup();
          console.log(
            `✓ Using sharp image (${bestCandidate.sizeKB.toFixed(1)} KB, ${bestCandidate.actualMime})`
          );
          resolve(buildOutputFile(bestCandidate.blob, bestCandidate.actualMime));
          return;
        }

        cleanup();
        reject(new Error('Failed to compress image - unable to create output blob'));
      } catch (error) {
        cleanup();
        reject(error);
      }
    };

    img.onerror = () => {
      cleanup();
      reject(new Error('Failed to load image'));
    };

    img.src = objectUrl;
  });
}
