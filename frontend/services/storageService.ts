import BackendAPI from "./backendAPI";
import { API_URL, SCHEMA } from "./authService";

const api = new BackendAPI(API_URL, SCHEMA);

export const storageService = {
  /**
   * Uploads a Base64 image string to the backend CDN.
   */
  async uploadImage(base64Data: string, _folderPath: string = ""): Promise<string> {
    try {
      const base64Clean = base64Data.replace(/^data:image\/\w+;base64,/, "");
      const mimeMatch = base64Data.match(/^data:(image\/\w+);base64,/);
      const mimeType = mimeMatch ? mimeMatch[1] : 'image/png';
      const ext = mimeType.split('/')[1] || 'png';

      const byteCharacters = atob(base64Clean);
      const byteNumbers = new Array(byteCharacters.length);
      for (let i = 0; i < byteCharacters.length; i++) {
        byteNumbers[i] = byteCharacters.charCodeAt(i);
      }
      const byteArray = new Uint8Array(byteNumbers);
      const blob = new Blob([byteArray], { type: mimeType });
      const file = new File([blob], `upload_${Date.now()}.${ext}`, { type: mimeType });

      const data = await api.uploadImage(file);
      return data.url;
    } catch (error) {
      console.error("Storage Upload Error:", error);
      throw error;
    }
  },
};
