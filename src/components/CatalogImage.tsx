import { useState } from 'react'
import { useTranslation } from 'react-i18next'

type CatalogImageProps = {
  imageUrl?: string | null
  alt: string
  className?: string
  loading?: 'eager' | 'lazy'
}

export function CatalogImage({ imageUrl, alt, className = '', loading = 'lazy' }: CatalogImageProps) {
  const { t } = useTranslation()
  const [failedUrl, setFailedUrl] = useState<string | null>(null)
  const src = imageUrl?.trim() ?? ''
  const failed = !src || failedUrl === src

  return (
    <div
      className={`catalog-image ${className}`.trim()}
      role={failed ? 'img' : undefined}
      aria-label={failed ? (alt || t('product.noImage')) : undefined}
    >
      {failed ? (
        <svg aria-hidden="true" viewBox="0 0 48 48" fill="none">
          <rect x="5.5" y="7.5" width="37" height="33" rx="5.5" stroke="currentColor" strokeWidth="2.5" />
          <circle cx="17" cy="18" r="3.5" fill="currentColor" />
          <path d="m9 35 10-10 6 6 5-5 9 9" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      ) : (
        <img
          src={src}
          alt={alt}
          loading={loading}
          decoding="async"
          onError={() => setFailedUrl(src)}
        />
      )}
    </div>
  )
}
