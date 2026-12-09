import { useTranslation } from 'react-i18next'
import { Skeleton, SkeletonBlock, SkeletonCard } from '../components/Skeleton'

/** First load of the cart: the shape of the two-column page. */
export function CartSkeleton() {
  const { t } = useTranslation()
  return (
    <Skeleton label={t('cart.loading')} className="min-h-96" testId="cart-skeleton">
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-8">
        <div className="grid min-w-0 gap-4">
          <SkeletonCard>
            <SkeletonBlock className="h-6 w-40" />
            {[1, 2].map(line => <div key={line} className="flex items-center gap-4">
              <SkeletonBlock className="size-16 shrink-0" />
              <SkeletonBlock className="h-6 min-w-0 flex-1" />
              <SkeletonBlock className="h-12 w-32 shrink-0" />
            </div>)}
          </SkeletonCard>
          <SkeletonCard>
            <SkeletonBlock className="h-6 w-56" />
            <div className="grid gap-3 sm:grid-cols-2"><SkeletonBlock className="h-14" /><SkeletonBlock className="h-14" /></div>
          </SkeletonCard>
        </div>
        <SkeletonCard>
          <SkeletonBlock className="h-6 w-40" />
          <SkeletonBlock className="h-6" />
          <SkeletonBlock className="h-6" />
          <SkeletonBlock className="h-14" />
        </SkeletonCard>
      </div>
    </Skeleton>
  )
}
