/**
 * Redimensiona y comprime una imagen en el navegador mediante HTML5 Canvas.
 * Esto reduce drásticamente el peso de imágenes pesadas (ej: 4MB -> 60KB),
 * evitando el error HTTP 413 (Request Entity Too Large) de Nginx y acelerando la subida.
 */
export async function compressImage(
  file: File,
  maxDimension = 512,
  quality = 0.85
): Promise<File> {
  return new Promise((resolve) => {
    // Si la imagen es SVG o no es imagen, retornar directo
    if (!file.type.startsWith('image/') || file.type === 'image/svg+xml') {
      return resolve(file);
    }

    const img = new Image();
    const objectUrl = URL.createObjectURL(file);

    img.onload = () => {
      URL.revokeObjectURL(objectUrl);

      let width = img.width;
      let height = img.height;

      // Escalar proporcionalmente al tamaño máximo
      if (width > height) {
        if (width > maxDimension) {
          height = Math.round((height * maxDimension) / width);
          width = maxDimension;
        }
      } else {
        if (height > maxDimension) {
          width = Math.round((width * maxDimension) / height);
          height = maxDimension;
        }
      }

      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;

      const ctx = canvas.getContext('2d');
      if (!ctx) {
        return resolve(file);
      }

      // Rellenar fondo blanco para mantener compatibilidad con transparencias
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, width, height);
      ctx.drawImage(img, 0, 0, width, height);

      canvas.toBlob(
        (blob) => {
          if (!blob) {
            return resolve(file);
          }
          const fileName = file.name.replace(/\.[^.]+$/, '') + '.jpg';
          const compressed = new File([blob], fileName, {
            type: 'image/jpeg',
            lastModified: Date.now(),
          });
          resolve(compressed);
        },
        'image/jpeg',
        quality
      );
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(file);
    };

    img.src = objectUrl;
  });
}
