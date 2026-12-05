const UNSPLASH_UTM_PARAMS = 'utm_source=photoclock&utm_medium=referral';

export const UNSPLASH_HOME_URL = `https://unsplash.com/?${UNSPLASH_UTM_PARAMS}`;

export function appendUnsplashUtm(url: string): string {
  const separator = url.includes('?') ? '&' : '?';
  return `${url}${separator}${UNSPLASH_UTM_PARAMS}`;
}

export function getUnsplashUserUrl(username: string): string {
  return `https://unsplash.com/@${username}?${UNSPLASH_UTM_PARAMS}`;
}

export function getUnsplashPhotoUrl(id: string, htmlUrl?: string): string {
  const baseUrl = htmlUrl || `https://unsplash.com/photos/${id}`;
  return appendUnsplashUtm(baseUrl);
}
