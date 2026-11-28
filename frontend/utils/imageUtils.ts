// Image Optimization Utilities

/**
 * Get thumbnail URL from original image URL
 * Backend should generate thumbnails with _thumb suffix
 */
export const getThumbnailUrl = (originalUrl: string): string => {
  return originalUrl.replace(/(\.\w+)$/, '_thumb$1');
};

/**
 * Preload critical images
 * Use for above-the-fold images
 */
export const preloadImage = (url: string): Promise<void> => {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve();
    img.onerror = reject;
    img.src = url;
  });
};

/**
 * Preload multiple images in parallel
 */
export const preloadImages = async (urls: string[]): Promise<void> => {
  await Promise.all(urls.map(url => preloadImage(url)));
};

/**
 * Add cache busting query param (only if needed)
 * Use when image content changes but URL stays same
 */
export const bustCache = (url: string): string => {
  const separator = url.includes('?') ? '&' : '?';
  return `${url}${separator}v=${Date.now()}`;
};

/**
 * Check if image is cached in browser
 */
export const isImageCached = async (url: string): Promise<boolean> => {
  try {
    const response = await fetch(url, { method: 'HEAD' });
    return response.ok;
  } catch {
    return false;
  }
};

/**
 * Get optimized image URL based on viewport
 * Useful if backend supports responsive images
 */
export const getResponsiveImageUrl = (
  baseUrl: string, 
  width: number
): string => {
  // If backend supports width parameter
  const separator = baseUrl.includes('?') ? '&' : '?';
  return `${baseUrl}${separator}w=${width}`;
};

/**
 * Image loading states for better UX
 */
export const useImageLoader = (src: string) => {
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState(false);

  React.useEffect(() => {
    const img = new Image();
    img.onload = () => {
      setLoading(false);
      setError(false);
    };
    img.onerror = () => {
      setLoading(false);
      setError(true);
    };
    img.src = src;
  }, [src]);

  return { loading, error };
};

/**
 * Intersection Observer for lazy loading
 * More control than native loading="lazy"
 */
export const useLazyImage = (ref: React.RefObject<HTMLImageElement>) => {
  const [isVisible, setIsVisible] = React.useState(false);

  React.useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIsVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: '50px' } // Load 50px before visible
    );

    if (ref.current) {
      observer.observe(ref.current);
    }

    return () => observer.disconnect();
  }, [ref]);

  return isVisible;
};

// React import for hooks
import React from 'react';
