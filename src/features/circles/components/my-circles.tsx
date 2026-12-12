import Link from 'next/link'
import { getLocale, getTranslations } from 'next-intl/server'
import { ChevronRight, MessageSquare, Plus, Users } from 'lucide-react'
import { createClient, isSupabaseConfigured } from '@/lib/supabase/server'
import { getMyCircles } from '@/core/circles'
import { formatSurahRange } from '@/core/progress'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'

/**
 * Compact circles summary for /me (owned by Track B).
 */
export async function MyCircles() {
  const t = await getTranslations('circles')
  const locale = await getLocale()

  if (!isSupabaseConfigured()) {
    return (
      <Card>
        <CardHeader className="text-start">
          <CardTitle>{t('myCirclesTitle')}</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">{t('notConfigured.description')}</p>
        </CardContent>
      </Card>
    )
  }

  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return null
  }

  const { teaching, children, member } = await getMyCircles(supabase, user.id)
  const isEmpty = teaching.length === 0 && children.length === 0 && member.length === 0

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-2 text-start">
        <CardTitle className="flex items-center gap-2 text-base">
          <Users className="size-4 text-primary" />
          <span>{t('myCirclesTitle')}</span>
        </CardTitle>
        <div className="flex items-center gap-1.5">
          <Button asChild variant="ghost" size="sm" className="h-8 px-2 text-xs">
            <Link href="/circles">{t('viewAll')}</Link>
          </Button>
          <Button asChild variant="outline" size="sm" className="h-8 px-2.5 text-xs">
            <Link href="/circles/new">
              <Plus className="size-3.5" />
              <span>{t('createCircle')}</span>
            </Link>
          </Button>
        </div>
      </CardHeader>

      <CardContent className="flex flex-col gap-3">
        {isEmpty ? (
          <p className="text-start text-sm text-muted-foreground">{t('stubEmpty')}</p>
        ) : (
          <ul className="flex flex-col divide-y">
            {children.map((child) => (
              <li key={`child-${child.studentId}`} className="py-2.5 first:pt-0 last:pb-0">
                <Link
                  href={`/circles/${child.circleId}/students/${child.studentId}`}
                  className="group flex items-center justify-between gap-2 text-start"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="truncate text-sm font-medium text-foreground group-hover:text-primary">
                        {child.studentName}
                      </span>
                      <Badge variant="secondary" className="text-[11px]">
                        {t('roles.parent')}
                      </Badge>
                      {child.unreadMessages > 0 && (
                        <Badge variant="default" className="gap-1 text-[11px]">
                          <MessageSquare className="size-3" />
                          <span>{child.unreadMessages}</span>
                        </Badge>
                      )}
                    </div>
                    <p className="truncate text-xs text-muted-foreground">
                      {t('list.childInCircle', { circle: child.circleName })}
                      {child.lastProgress
                        ? ` · ${t('list.lastProgress', {
                            range: formatSurahRange(child.lastProgress, locale),
                          })}`
                        : ''}
                    </p>
                  </div>
                  <ChevronRight className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:text-primary rtl:rotate-180" />
                </Link>
              </li>
            ))}

            {teaching.map((item) => (
              <li key={`teach-${item.circle.id}`} className="py-2.5 first:pt-0 last:pb-0">
                <Link
                  href={`/circles/${item.circle.id}`}
                  className="group flex items-center justify-between gap-2 text-start"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="truncate text-sm font-medium text-foreground group-hover:text-primary">
                        {item.circle.name}
                      </span>
                      <Badge variant="default" className="text-[11px]">
                        {t(`roles.${item.role}`)}
                      </Badge>
                    </div>
                    {item.mosqueName && (
                      <p className="truncate text-xs text-muted-foreground">{item.mosqueName}</p>
                    )}
                  </div>
                  <ChevronRight className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:text-primary rtl:rotate-180" />
                </Link>
              </li>
            ))}

            {member.map((item) => (
              <li key={`member-${item.circle.id}`} className="py-2.5 first:pt-0 last:pb-0">
                <Link
                  href={`/circles/${item.circle.id}`}
                  className="group flex items-center justify-between gap-2 text-start"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="truncate text-sm font-medium text-foreground group-hover:text-primary">
                        {item.circle.name}
                      </span>
                      <Badge variant="outline" className="text-[11px]">
                        {t(`roles.${item.role}`)}
                      </Badge>
                    </div>
                    {item.mosqueName && (
                      <p className="truncate text-xs text-muted-foreground">{item.mosqueName}</p>
                    )}
                  </div>
                  <ChevronRight className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:text-primary rtl:rotate-180" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  )
}
