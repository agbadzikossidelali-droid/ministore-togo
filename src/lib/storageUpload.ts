import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { storage } from './firebase';

/**
 * Upload an image file (File or Blob) to Firebase Storage.
 * Falls back to base64 DataURL if storage upload fails or is offline,
 * ensuring no merchant or buyer workflow is ever blocked.
 */
export async function uploadImageToFirebase(
  file: File | Blob,
  folderPath: string,
  fileNamePrefix: string = 'img'
): Promise<string> {
  const safeName = `${fileNamePrefix}_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
  const storagePath = `${folderPath}/${safeName}`;

  try {
    const storageRef = ref(storage, storagePath);
    const snapshot = await uploadBytes(storageRef, file, {
      contentType: file.type || 'image/jpeg'
    });
    const downloadUrl = await getDownloadURL(snapshot.ref);
    return downloadUrl;
  } catch (err) {
    console.warn(`Firebase Storage upload direct non disponible pour ${storagePath}, fallback vers Data URL:`, err);
    return convertBlobToDataUrl(file);
  }
}

/**
 * Utility to convert file/blob into base64 Data URL
 */
export function convertBlobToDataUrl(file: File | Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Erreur de conversion de fichier'));
      }
    };
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}
