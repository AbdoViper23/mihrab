'use client'

import { useEffect, useMemo, useState, useTransition } from 'react'
import dynamic from 'next/dynamic'
import { useRouter } from 'next/navigation'
import { useForm } from 'react-hook-form'
import { useTranslations } from 'next-intl'
import { Compass, MapPin } from 'lucide-react'
import { toast } from 'sonner'
import { createMosqueAction } from '@/features/mosques/actions'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { isValidTimeZone } from '@/core/schedule'
import { TimezoneDatalist } from './timezone-datalist'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { Textarea } from '@/components/ui/textarea'

const MosqueMap = dynamic(
  () => import('@/features/map/components/mosque-map').then((mod) => mod.MosqueMap),
  { ssr: false, loading: () => <Skeleton className="h-full w-full rounded-xl" /> },
)

interface CreateMosqueFormValues {
  name: string
  address: string
  city: string
  country_code: string
  timezone: string
  lat: string
  lng: string
  description: string
}

export function CreateMosqueForm() {
  const router = useRouter()
  const t = useTranslations('mosques')
  const [isPending, startTransition] = useTransition()
  const [locating, setLocating] = useState(false)

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors },
  } = useForm<CreateMosqueFormValues>({
    defaultValues: {
      name: '',
      address: '',
      city: '',
      country_code: '',
      timezone: 'UTC',
      lat: '30.0444',
      lng: '31.2357',
      description: '',
    },
  })

  const latValue = Number(watch('lat'))
  const lngValue = Number(watch('lng'))
  const pinValid =
    Number.isFinite(latValue) &&
    Number.isFinite(lngValue) &&
    Math.abs(latValue) <= 90 &&
    Math.abs(lngValue) <= 180
  const pinMarkers = useMemo(
    () =>
      pinValid
        ? [{ id: 'new-mosque', lat: latValue, lng: lngValue, label: '', status: 'claimed' as const }]
        : [],
    [pinValid, latValue, lngValue],
  )

  function handlePickOnMap(lat: number, lng: number) {
    setValue('lat', lat.toFixed(6), { shouldValidate: true })
    setValue('lng', lng.toFixed(6), { shouldValidate: true })
  }

  useEffect(() => {
    try {
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone
      if (tz) {
        setValue('timezone', tz)
      }
    } catch {
      // keep UTC fallback
    }
  }, [setValue])

  function handleUseMyLocation() {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      toast.error(t('create.locationDenied'))
      return
    }
    setLocating(true)
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setValue('lat', pos.coords.latitude.toFixed(6), { shouldValidate: true })
        setValue('lng', pos.coords.longitude.toFixed(6), { shouldValidate: true })
        setLocating(false)
      },
      () => {
        setLocating(false)
        toast.error(t('create.locationDenied'))
      },
      { enableHighAccuracy: false, timeout: 10000 },
    )
  }

  function onSubmit(values: CreateMosqueFormValues) {
    const lat = Number(values.lat)
    const lng = Number(values.lng)

    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      toast.error('Please enter valid latitude and longitude values.')
      return
    }

    startTransition(async () => {
      const res = await createMosqueAction({
        name: values.name,
        address: values.address,
        city: values.city,
        country_code: values.country_code,
        timezone: values.timezone.trim(),
        lat,
        lng,
        description: values.description,
      })

      if (!res.ok) {
        toast.error(res.error)
        return
      }

      toast.success(t('create.success'))
      router.push(`/manage/mosques/${res.data.id}`)
    })
  }

  return (
    <Card>
      <CardHeader className="text-start">
        <CardTitle className="text-xl">{t('create.title')}</CardTitle>
        <CardDescription>{t('create.subtitle')}</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="mosque-name">{t('fields.name')} *</Label>
            <Input
              id="mosque-name"
              placeholder={t('fields.namePlaceholder')}
              {...register('name', { required: true, minLength: 2, maxLength: 160 })}
            />
            {errors.name && (
              <p className="text-xs text-destructive">{t('fields.name')} (2–160)</p>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="mosque-city">{t('fields.city')}</Label>
              <Input
                id="mosque-city"
                placeholder={t('fields.cityPlaceholder')}
                {...register('city')}
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="mosque-country">{t('fields.countryCode')}</Label>
              <Input
                id="mosque-country"
                maxLength={2}
                placeholder={t('fields.countryCodePlaceholder')}
                {...register('country_code')}
              />
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="mosque-address">{t('fields.address')}</Label>
            <Input
              id="mosque-address"
              placeholder={t('fields.addressPlaceholder')}
              {...register('address')}
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="mosque-timezone">{t('fields.timezone')} *</Label>
            <Input
              id="mosque-timezone"
              list="mosque-timezone-options"
              autoComplete="off"
              dir="ltr"
              aria-invalid={Boolean(errors.timezone)}
              {...register('timezone', {
                required: true,
                validate: (v) => isValidTimeZone(v.trim()) || t('fields.timezoneInvalid'),
              })}
            />
            <TimezoneDatalist id="mosque-timezone-options" />
            {errors.timezone?.message ? (
              <p className="text-xs text-destructive">{errors.timezone.message}</p>
            ) : (
              <p className="text-xs text-muted-foreground">{t('fields.timezoneHint')}</p>
            )}
          </div>

          <div className="flex flex-col gap-3 rounded-xl border border-dashed border-border bg-secondary/40 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-medium text-foreground">
                <MapPin className="size-4 text-primary" />
                <span>
                  {t('fields.lat')} / {t('fields.lng')}
                </span>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleUseMyLocation}
                disabled={locating}
              >
                <Compass className="size-4" />
                <span>{t('create.useMyLocation')}</span>
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">{t('create.mapHint')}</p>
            <div className="h-64 overflow-hidden rounded-xl border border-border sm:h-72">
              <MosqueMap
                markers={pinMarkers}
                center={{ lat: 30.0444, lng: 31.2357 }}
                zoom={11}
                onMapClick={handlePickOnMap}
                className="h-full w-full"
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="mosque-lat">{t('fields.lat')} *</Label>
                <Input
                  id="mosque-lat"
                  type="number"
                  step="any"
                  {...register('lat', { required: true })}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="mosque-lng">{t('fields.lng')} *</Label>
                <Input
                  id="mosque-lng"
                  type="number"
                  step="any"
                  {...register('lng', { required: true })}
                />
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="mosque-description">{t('fields.description')}</Label>
            <Textarea
              id="mosque-description"
              rows={3}
              placeholder={t('fields.descriptionPlaceholder')}
              {...register('description')}
            />
          </div>

          <div className="flex justify-end pt-2">
            <Button type="submit" disabled={isPending}>
              {isPending ? t('create.submitting') : t('create.submit')}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  )
}
