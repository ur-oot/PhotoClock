import React from 'react';
import { Heart, Download, ArrowUpRight } from 'lucide-react';
import type { UnsplashPhoto } from '../types/unsplash';
import { useTranslation } from '../hooks/useTranslation';
import type { LanguageMode } from '../locales';
import {
  UNSPLASH_HOME_URL,
  getUnsplashUserUrl,
  getUnsplashPhotoUrl,
} from '../utils/unsplash';

interface PhotoCreditProps {
  photo: UnsplashPhoto | null;
  isVisible: boolean;
  isFavorite?: boolean;
  onToggleFavorite?: () => void;
  language?: LanguageMode;
}

export const PhotoCredit: React.FC<PhotoCreditProps> = ({
  photo,
  isVisible,
  isFavorite = false,
  onToggleFavorite,
  language = 'auto',
}) => {
  const { t, resolvedLanguage } = useTranslation(language);

  if (!photo) return null;

  const user = photo.user;
  const userProfileUrl = getUnsplashUserUrl(user.username);
  const photoPageUrl = getUnsplashPhotoUrl(photo.id, photo.links?.html);

  return (
    <aside
      aria-label="Photo attribution"
      className={`min-w-0 max-w-full overflow-hidden backdrop-blur-md bg-white/70 hover:bg-white/90 transition-all duration-300 rounded-full pl-2.5 pr-1.5 sm:pl-3.5 sm:pr-2 py-1.5 shadow-[0_4px_16px_rgba(0,0,0,0.15)] flex items-center gap-1.5 sm:gap-2.5 text-xs text-stone-700 ${
        isVisible ? 'opacity-100 translate-y-0 pointer-events-auto' : 'opacity-0 -translate-y-2 pointer-events-none'
      }`}
    >
      <span className="hidden sm:inline shrink-0 text-stone-500">{t('photoCredit.by')}</span>

      {user.profile_image?.small && (
        <a href={userProfileUrl} target="_blank" rel="noopener noreferrer" className="hidden sm:block shrink-0">
          <img
            src={user.profile_image.small}
            alt={user.name}
            className="w-6 h-6 rounded-full object-cover shadow-sm hover:ring-2 hover:ring-stone-400 transition-all"
          />
        </a>
      )}

      <div className="min-w-0 flex items-center gap-1 font-medium">
        <a
          href={userProfileUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="min-w-0 truncate hover:underline text-stone-900 font-semibold"
        >
          {user.name}
        </a>
        <span className="hidden sm:inline shrink-0 text-stone-400">{t('photoCredit.on')}</span>
        <span className="sm:hidden shrink-0 text-stone-400" aria-hidden="true">/</span>
        <a
          href={UNSPLASH_HOME_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="shrink-0 hover:underline text-stone-900 font-semibold"
        >
          Unsplash
        </a>
      </div>

      <div className="shrink-0 flex items-center gap-0.5 sm:gap-1 pl-1 border-l border-stone-300/80">
        {/* お気に入り（Like）ボタン */}
        {onToggleFavorite && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleFavorite();
            }}
            title={isFavorite ? t('photoCredit.removeFavorite') : t('photoCredit.addFavorite')}
            aria-label={isFavorite ? t('photoCredit.removeFavorite') : t('photoCredit.addFavorite')}
            className="p-1 rounded-full hover:bg-stone-200/70 transition-colors"
          >
            <Heart
              className={`w-3.5 h-3.5 transition-colors ${
                isFavorite
                  ? 'fill-rose-500 text-rose-500 scale-110'
                  : 'text-stone-500 hover:text-rose-500'
              }`}
            />
          </button>
        )}

        {/* Unsplash個別写真ページリンク */}
        <a
          href={photoPageUrl}
          target="_blank"
          rel="noopener noreferrer"
          title={t('photoCredit.viewOnUnsplash')}
          aria-label={t('photoCredit.viewOnUnsplash')}
          className="p-1 text-stone-500 hover:text-stone-900 rounded-full hover:bg-stone-200/70 transition-colors"
        >
          <ArrowUpRight className="w-3.5 h-3.5" />
        </a>

        {/* 元画像ダウンロード/表示リンク */}
        <a
          href={photo.urls.full}
          target="_blank"
          rel="noopener noreferrer"
          download
          title={
            resolvedLanguage === 'ja'
              ? '高解像度オリジナル写真を開く'
              : 'Open original high-res photo'
          }
          aria-label={
            resolvedLanguage === 'ja'
              ? '高解像度オリジナル写真を開く'
              : 'Open original high-res photo'
          }
          className="p-1 text-stone-500 hover:text-stone-900 rounded-full hover:bg-stone-200/70 transition-colors"
        >
          <Download className="w-3.5 h-3.5" />
        </a>
      </div>
    </aside>
  );
};
