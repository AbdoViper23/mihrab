-- Mosques upload lesson audio (MP3/M4A…) themselves; video stays on YouTube as a link.
--
-- Audio lives in the existing public 'lesson-files' bucket under
-- <mosque_id>/<series_id>/audio/<uuid>.<ext>, so the existing storage policies (mosque
-- admins write/delete under their mosque's folder) and public URLs apply unchanged.
-- The resource row is kind='recording', provider='upload', storage_path set, url null;
-- the existing resources_notify trigger tells the mosque's followers.
--
-- 50 MB per object: about 1 h 45 min at 64 kbps (or ~55 min at 128 kbps), and the most
-- Supabase Free allows per upload. Documents keep their 20 MB limit in application code.

update storage.buckets
set file_size_limit = 52428800,
    allowed_mime_types = array[
      'application/pdf', 'image/png', 'image/jpeg',
      'application/vnd.openxmlformats-officedocument.presentationml.presentation',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'audio/mpeg', 'audio/mp3', 'audio/mp4', 'audio/x-m4a', 'audio/m4a', 'audio/aac',
      'audio/ogg', 'audio/opus', 'audio/wav', 'audio/x-wav', 'audio/wave'
    ]
where id = 'lesson-files';
