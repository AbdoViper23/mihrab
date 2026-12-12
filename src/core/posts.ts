import type { DB } from './client'
import type { PostRow } from './mosques'
import type { CreatePostValues } from './schemas/posts'

export async function listMosquePosts(db: DB, mosqueId: string): Promise<PostRow[]> {
  const { data, error } = await db
    .from('posts')
    .select('*')
    .eq('mosque_id', mosqueId)
    .order('created_at', { ascending: false })
    .limit(50)

  if (error) {
    throw new Error(`Failed to fetch posts for mosque "${mosqueId}": ${error.message}`)
  }

  return data ?? []
}

export async function createPost(
  db: DB,
  mosqueId: string,
  values: CreatePostValues,
): Promise<PostRow> {
  const { data, error } = await db
    .from('posts')
    .insert({
      mosque_id: mosqueId,
      kind: values.kind,
      title: values.title,
      body: values.body,
      starts_at: values.kind === 'event' ? values.starts_at : null,
      ends_at: values.kind === 'event' ? values.ends_at : null,
    })
    .select('*')
    .single()

  if (error) {
    throw new Error(error.message)
  }

  return data
}

export async function deletePost(db: DB, postId: string): Promise<void> {
  const { error } = await db.from('posts').delete().eq('id', postId)
  if (error) {
    throw new Error(error.message)
  }
}
