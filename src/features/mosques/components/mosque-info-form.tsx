'use client'

import { useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { useForm } from 'react-hook-form'
import { useTranslations } from 'next-intl'
import { toast } from 'sonner'
import type { MosqueRow } from '@/core/mosques'
import { updateMosqueInfoAction } from '@/features/mosques/actions'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { isValidTimeZone } from '@/core/schedule'
import { TimezoneDatalist } from './timezone-datalist'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'

interface MosqueInfoFormProps {
  mosque: MosqueRow
}

interface MosqueInfoFormValues {
  name: string
  description: string
  address: string
  city: string
  country_code: string
  timezone: string
  lat: string
  lng: string
  phone: string
  website: string
  whatsapp_url: string
  cover_url: string
}

export function MosqueInfoForm({ mosque }: MosqueInfoFormProps) {
  const router = useRouter()
  const t = useTranslations('mosques')
  const [isPending, startTransition] = useTransition()

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<MosqueInfoFormValues>({
    defaultValues: {
      name: mosque.name,
      description: mosque.description ?? '',
      address: mosque.address ?? '',
      city: mosque.city ?? '',
      country_code: mosque.country_code ?? '',
      timezone: mosque.timezone,
      lat: String(mosque.lat),
      lng: String(mosque.lng),
      phone: mosque.phone ?? '',
      website: mosque.website ?? '',
      whatsapp_url: mosque.whatsapp_url ?? '',
      cover_url: mosque.cover_url ?? '',
    },
  })

  function onSubmit(values: MosqueInfoFormValues) {
    const lat = Number(values.lat)
    const lng = Number(values.lng)

    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      toast.error('Please enter valid latitude and longitude values.')
      return
    }

    startTransition(async () => {
      const res = await updateMosqueInfoAction(mosque.id, {
        name: values.name,
        description: values.description,
        address: values.address,
        city: values.city,
        country_code: values.country_code,
        timezone: values.timezone.trim(),
        lat,
        lng,
        phone: values.phone,
        website: values.website,
        whatsapp_url: values.whatsapp_url,
        cover_url: values.cover_url,
      })

      if (!res.ok) {
        toast.error(res.error)
        return
      }

      toast.success(t('manage.info.saved'))
      router.refresh()
    })
  }

  return (
    <section className="border-b border-line last:border-b-0">
      <div className="flex flex-col gap-1 py-4 text-start">
        <h3 className="text-heading font-semibold leading-snug text-ink">{t('manage.info.title')}</h3>
        <p className="text-small text-ink-2">{t('manage.info.description')}</p>
      </div>
      <div className="pb-5">
        <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="info-name">{t('fields.name')} *</Label>
            <Input
              id="info-name"
              placeholder={t('fields.namePlaceholder')}
              {...register('name', { required: true })}
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="info-description">{t('fields.description')}</Label>
            <Textarea
              id="info-description"
              rows={3}
              placeholder={t('fields.descriptionPlaceholder')}
              {...register('description')}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="info-address">{t('fields.address')}</Label>
              <Input
                id="info-address"
                placeholder={t('fields.addressPlaceholder')}
                {...register('address')}
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="info-city">{t('fields.city')}</Label>
              <Input
                id="info-city"
                placeholder={t('fields.cityPlaceholder')}
                {...register('city')}
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="info-country">{t('fields.countryCode')}</Label>
              <Input
                id="info-country"
                maxLength={2}
                placeholder={t('fields.countryCodePlaceholder')}
                {...register('country_code')}
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="info-timezone">{t('fields.timezone')} *</Label>
              <Input
                id="info-timezone"
                list="info-timezone-options"
                autoComplete="off"
                dir="ltr"
                aria-invalid={Boolean(errors.timezone)}
                {...register('timezone', {
                  required: true,
                  validate: (v) => isValidTimeZone(v.trim()) || t('fields.timezoneInvalid'),
                })}
              />
              <TimezoneDatalist id="info-timezone-options" />
              {errors.timezone?.message && (
                <p className="text-xs text-destructive">{errors.timezone.message}</p>
              )}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="info-lat">{t('fields.lat')} *</Label>
              <Input id="info-lat" type="number" step="any" {...register('lat', { required: true })} />
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="info-lng">{t('fields.lng')} *</Label>
              <Input id="info-lng" type="number" step="any" {...register('lng', { required: true })} />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="info-phone">{t('fields.phone')}</Label>
              <Input
                id="info-phone"
                placeholder={t('fields.phonePlaceholder')}
                {...register('phone')}
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="info-website">{t('fields.website')}</Label>
              <Input
                id="info-website"
                type="url"
                placeholder={t('fields.websitePlaceholder')}
                {...register('website')}
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="info-whatsapp">{t('fields.whatsappUrl')}</Label>
              <Input
                id="info-whatsapp"
                type="url"
                placeholder={t('fields.whatsappUrlPlaceholder')}
                {...register('whatsapp_url')}
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="info-cover">{t('fields.coverUrl')}</Label>
              <Input
                id="info-cover"
                type="url"
                placeholder={t('fields.coverUrlPlaceholder')}
                {...register('cover_url')}
              />
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <Button type="submit" disabled={isPending}>
              {isPending ? t('manage.info.saving') : t('manage.info.save')}
            </Button>
          </div>
        </form>
      </div>
    </section>
  )
}
