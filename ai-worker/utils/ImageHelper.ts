import * as fs from 'fs';
import * as path from 'path';
import { CDN_URL, STORAGE_PATH } from '../config';

export const resolveHashToBase64 = async (
    hash: string
): Promise<{ mimeType: string; imgBase64: string } | null> => {
    if (!hash || hash.length < 4) {
        return null;
    }

    const h1 = hash.substring(0, 2);
    const h2 = hash.substring(2, 4);

    const img = await hashToBase64(hash);
    if (img) {
        return img;
    }

    for (const ext of ['.png', '.jpg']) {
        const imgUrl = `${CDN_URL}/${h1}/${h2}/${hash}${ext}`;
        const result = await urlToBase64(imgUrl);
        if (result) {
            return result;
        }
    }
    return null;
};

export const hashToBase64 = async (
    hash: string
): Promise<{ mimeType: string; imgBase64: string } | null> => {
    if (!hash || hash.length < 4) {
        return null;
    }

    const h1 = hash.substring(0, 2);
    const h2 = hash.substring(2, 4);
    const folderPath = path.join(STORAGE_PATH, h1, h2);

    for (const ext of ['.png', '.jpg']) {
        const filePath = `${folderPath}/${hash}${ext}`;
        try {
            if (fs.existsSync(filePath)) {
                const buffer = fs.readFileSync(filePath);
                const imgBase64 = buffer.toString('base64');
                const mimeType = ext === '.png' ? 'image/png' : 'image/jpeg';
                return {mimeType, imgBase64};
            }
        } catch (err) {
            console.error(`Error reading file ${filePath}:`, err);
        }
    }

    return null;
}

export const extractUrlToHash = (url: string): string | null => {
    if (!url || typeof url !== 'string') return null;
    try {
        const parsed = new URL(url);
        const filename = parsed.pathname.split('/').pop();
        if (!filename) return null;

        const hash = filename.split('.')[0];
        if (!/^[a-f0-9]{64}$/i.test(hash)) return null;

        return hash;
    } catch {
        console.log(`url: ${url} not correct format`);
    }
    return null;
};

export const resolveUrlToBase64 = async (
    url: string
): Promise<{ mimeType: string; imgBase64: string } | null> => {
    if (!url || typeof url !== 'string') return null;

    // Đã là data URL thì parse và return
    if (url.startsWith('data:')) {
        const [meta, imgBase64] = url.split(',');
        const mimeType = meta.split(':')[1].split(';')[0];
        return { mimeType, imgBase64 };
    }

    // Thử resolve từ filesystem qua hash
    const hash = extractUrlToHash(url);
    if (hash) {
        const result = await hashToBase64(hash);
        if (result) {
            return result;
        }
    }

    return urlToBase64(url);
};

export const urlToBase64 = async (
    url: string
): Promise<{ mimeType: string; imgBase64: string } | null> => {
    if (!url || typeof url !== 'string') {
        return null;
    }

    // Fallback: fetch từ URL
    if (url.startsWith('http://') || url.startsWith('https://')) {
        try {
            const response = await fetch(url);
            if (!response.ok) {
                console.error('Lỗi khi fetch ảnh trang phục cho url: ', url, response.status);
                return null;
            }
            const arrayBuffer = await response.arrayBuffer();
            const imgBase64 = Buffer.from(arrayBuffer).toString('base64');
            const mimeType = response.headers.get('content-type') || 'image/png';
            return { mimeType, imgBase64 };
        } catch (error) {
            console.error('Lỗi khi fetch ảnh trang phục cho url: ', url, error);
        }
    }

    return null;
}