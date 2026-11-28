import BackendAPI from "./backendAPI";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:3000";
const API_KEY = import.meta.env.VITE_API_KEY || "dev-api-key-change-me";
const CDN_URL = import.meta.env.VITE_CDN_URL || "http://localhost:8081";
const SCHEMA = import.meta.env.VITE_SCHEMA || "default";

const api = new BackendAPI(API_URL, API_KEY, SCHEMA);

export const storageService = {
    /**
     * Uploads a Base64 image string to the backend CDN.
     * @param base64Data The base64 string (can include 'data:image/png;base64,' prefix or not)
     * @param folderPath Optional folder path (not used by backend, kept for compatibility)
     * @returns The public CDN URL of the uploaded image.
     */
    async uploadImage(base64Data: string, folderPath: string = ""): Promise<string> {
        try {
            // 1. Clean Base64 string
            const base64Clean = base64Data.replace(/^data:image\/\w+;base64,/, "");

            // 2. Convert Base64 to Blob with proper type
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

            // 3. Create File object with proper name and extension
            const file = new File([blob], `upload_${Date.now()}.${ext}`, { type: mimeType });

            // 4. Upload using BackendAPI
            const data = await api.uploadImage(file);

            // Backend returns: { id, filename, size, url }
            // url is the full CDN URL: http://localhost:8081/images/ab/cd/hash.jpg
            return data.url;

        } catch (error) {
            console.error("Storage Upload Error:", error);
            throw error;
        }
    }
};
