import type { DB } from './client'
import type { Database } from './database.types'
import type { CreateMosqueValues, UpdateMosqueInfoValues } from './schemas/mosques'

export type MosqueRow = Database['public']['Tables']['mosques']['Row']
export type MosqueMemberRow = Database['public']['Tables']['mosque_members']['Row']
export type MosqueClaimRow = Database['public']['Tables']['mosque_claims']['Row']
export type LessonSeriesRow = Database['public']['Tables']['lesson_series']['Row']
export type PostRow = Database['public']['Tables']['posts']['Row']
export type CircleRow = Database['public']['Tables']['circles']['Row']

export interface MosqueWeekData {
  series: LessonSeriesRow[]
  posts: PostRow[]
  circles: CircleRow[]
}

export interface ManagedMosqueItem {
  mosque: MosqueRow
  role: MosqueMemberRow['role']
}

export interface MosqueAdminMember {
  user_id: string
  role: MosqueMemberRow['role']
  created_at: string
  display_name: string
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export function isUuid(value: string): boolean {
  return UUID_RE.test(value)
}

export async function getMosqueBySlug(db: DB, slug: string): Promise<MosqueRow | null> {
  const { data, error } = await db
    .from('mosques')
    .select('*')
    .eq('slug', slug)
    .maybeSingle()

  if (error) {
    throw new Error(`Failed to fetch mosque by slug "${slug}": ${error.message}`)
  }

  return data
}

export async function getMosqueById(db: DB, id: string): Promise<MosqueRow | null> {
  if (!isUuid(id)) return null

  const { data, error } = await db.from('mosques').select('*').eq('id', id).maybeSingle()

  if (error) {
    throw new Error(`Failed to fetch mosque "${id}": ${error.message}`)
  }

  return data
}

export async function isMosqueAdmin(db: DB, mosqueId: string): Promise<boolean> {
  if (!isUuid(mosqueId)) return false
  const { data, error } = await db.rpc('is_mosque_admin', { p_mosque: mosqueId })
  if (error) {
    throw new Error(`Failed to check mosque admin status: ${error.message}`)
  }
  return Boolean(data)
}

export async function isMosqueOwner(db: DB, mosqueId: string): Promise<boolean> {
  if (!isUuid(mosqueId)) return false
  const { data, error } = await db.rpc('is_mosque_owner', { p_mosque: mosqueId })
  if (error) {
    throw new Error(`Failed to check mosque owner status: ${error.message}`)
  }
  return Boolean(data)
}

export async function getManagedMosques(db: DB, userId: string): Promise<ManagedMosqueItem[]> {
  const { data: memberships, error: memError } = await db
    .from('mosque_members')
    .select('mosque_id, role')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })

  if (memError) {
    throw new Error(`Failed to fetch mosque memberships: ${memError.message}`)
  }

  if (!memberships || memberships.length === 0) {
    return []
  }

  const mosqueIds = memberships.map((m) => m.mosque_id)
  const { data: mosques, error: mosquesError } = await db
    .from('mosques')
    .select('*')
    .in('id', mosqueIds)

  if (mosquesError) {
    throw new Error(`Failed to fetch managed mosques: ${mosquesError.message}`)
  }

  const byId = new Map((mosques ?? []).map((m) => [m.id, m]))
  const items: ManagedMosqueItem[] = []
  for (const membership of memberships) {
    const mosque = byId.get(membership.mosque_id)
    if (mosque) {
      items.push({ mosque, role: membership.role })
    }
  }
  return items
}

export async function getMosqueAdmins(db: DB, mosqueId: string): Promise<MosqueAdminMember[]> {
  const { data: members, error: membersError } = await db
    .from('mosque_members')
    .select('user_id, role, created_at')
    .eq('mosque_id', mosqueId)
    .order('created_at', { ascending: true })

  if (membersError) {
    throw new Error(`Failed to fetch mosque admins: ${membersError.message}`)
  }

  if (!members || members.length === 0) {
    return []
  }

  const userIds = members.map((m) => m.user_id)
  const { data: profiles, error: profilesError } = await db
    .from('profiles')
    .select('id, display_name')
    .in('id', userIds)

  if (profilesError) {
    throw new Error(`Failed to fetch admin profiles: ${profilesError.message}`)
  }

  const profileMap = new Map((profiles ?? []).map((p) => [p.id, p.display_name]))

  return members.map((m) => ({
    user_id: m.user_id,
    role: m.role,
    created_at: m.created_at,
    display_name: profileMap.get(m.user_id) || 'Member',
  }))
}

export async function createMosque(db: DB, values: CreateMosqueValues): Promise<MosqueRow> {
  const { data, error } = await db.rpc('create_mosque', {
    p_name: values.name,
    p_lat: values.lat,
    p_lng: values.lng,
    p_timezone: values.timezone ?? undefined,
    p_address: values.address ?? undefined,
    p_city: values.city ?? undefined,
    p_country_code: values.country_code ?? undefined,
    p_description: values.description ?? undefined,
  })

  if (error) {
    throw new Error(error.message)
  }

  return data
}

export async function claimMosque(
  db: DB,
  mosqueId: string,
  message: string | null,
): Promise<MosqueClaimRow> {
  const { data, error } = await db.rpc('claim_mosque', {
    p_mosque: mosqueId,
    p_message: message ?? undefined,
  })

  if (error) {
    throw new Error(error.message)
  }

  return data
}

// Updates ONLY the columns granted to authenticated mosque admins in the migration:
// name, description, address, city, country_code, timezone, lat, lng, phone, website, whatsapp_url, cover_url.
export async function updateMosqueInfo(
  db: DB,
  mosqueId: string,
  values: UpdateMosqueInfoValues,
): Promise<MosqueRow> {
  const { data, error } = await db
    .from('mosques')
    .update({
      name: values.name,
      description: values.description,
      address: values.address,
      city: values.city,
      country_code: values.country_code,
      timezone: values.timezone,
      lat: values.lat,
      lng: values.lng,
      phone: values.phone,
      website: values.website,
      whatsapp_url: values.whatsapp_url,
      cover_url: values.cover_url,
    })
    .eq('id', mosqueId)
    .select('*')
    .single()

  if (error) {
    throw new Error(error.message)
  }

  return data
}

export async function addMosqueAdmin(db: DB, mosqueId: string, email: string): Promise<void> {
  const { error } = await db.rpc('add_mosque_admin', {
    p_mosque: mosqueId,
    p_email: email,
  })

  if (error) {
    throw new Error(error.message)
  }
}

export async function removeMosqueAdmin(db: DB, mosqueId: string, userId: string): Promise<void> {
  const { error } = await db
    .from('mosque_members')
    .delete()
    .eq('mosque_id', mosqueId)
    .eq('user_id', userId)

  if (error) {
    throw new Error(error.message)
  }
}

export async function isFollowingMosque(
  db: DB,
  mosqueId: string,
  userId: string,
): Promise<boolean> {
  const { data, error } = await db
    .from('mosque_follows')
    .select('mosque_id')
    .eq('mosque_id', mosqueId)
    .eq('user_id', userId)
    .maybeSingle()

  if (error) {
    throw new Error(`Failed to check follow status: ${error.message}`)
  }

  return Boolean(data)
}

export async function getFollowedMosques(db: DB, userId: string): Promise<MosqueRow[]> {
  const { data: follows, error: followError } = await db
    .from('mosque_follows')
    .select('mosque_id, created_at')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })

  if (followError) {
    throw new Error(`Failed to fetch followed mosques: ${followError.message}`)
  }

  if (!follows || follows.length === 0) {
    return []
  }

  const mosqueIds = follows.map((f) => f.mosque_id)
  const { data: mosques, error: mosquesError } = await db
    .from('mosques')
    .select('*')
    .in('id', mosqueIds)

  if (mosquesError) {
    throw new Error(`Failed to load followed mosques: ${mosquesError.message}`)
  }

  const byId = new Map((mosques ?? []).map((m) => [m.id, m]))
  const ordered: MosqueRow[] = []
  for (const f of follows) {
    const mosque = byId.get(f.mosque_id)
    if (mosque) ordered.push(mosque)
  }
  return ordered
}

export async function followMosque(db: DB, mosqueId: string, userId: string): Promise<void> {
  const { error } = await db
    .from('mosque_follows')
    .upsert({ mosque_id: mosqueId, user_id: userId }, { onConflict: 'mosque_id,user_id', ignoreDuplicates: true })

  if (error) {
    throw new Error(error.message)
  }
}

export async function unfollowMosque(db: DB, mosqueId: string, userId: string): Promise<void> {
  const { error } = await db
    .from('mosque_follows')
    .delete()
    .eq('mosque_id', mosqueId)
    .eq('user_id', userId)

  if (error) {
    throw new Error(error.message)
  }
}

export async function getMosqueWeek(db: DB, mosqueId: string): Promise<MosqueWeekData> {
  const [seriesResult, postsResult, circlesResult] = await Promise.all([
    db
      .from('lesson_series')
      .select('*')
      .eq('mosque_id', mosqueId)
      .eq('is_active', true)
      .order('start_time', { ascending: true }),
    db
      .from('posts')
      .select('*')
      .eq('mosque_id', mosqueId)
      .order('created_at', { ascending: false })
      .limit(20),
    db
      .from('circles')
      .select('*')
      .eq('mosque_id', mosqueId)
      .eq('listed', true)
      .order('created_at', { ascending: false }),
  ])

  if (seriesResult.error) {
    throw new Error(`Failed to fetch lesson series for mosque: ${seriesResult.error.message}`)
  }
  if (postsResult.error) {
    throw new Error(`Failed to fetch posts for mosque: ${postsResult.error.message}`)
  }
  if (circlesResult.error) {
    throw new Error(`Failed to fetch listed circles for mosque: ${circlesResult.error.message}`)
  }

  return {
    series: seriesResult.data ?? [],
    posts: postsResult.data ?? [],
    circles: circlesResult.data ?? [],
  }
}
