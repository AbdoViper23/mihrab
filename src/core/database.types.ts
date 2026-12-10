// Generated-style types matching supabase/migrations/20261210000001_init.sql.
// Do not hand-edit after connecting Supabase: run `npm run db:types` to regenerate.

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  public: {
    Tables: {
      attendance: {
        Row: {
          note: string | null
          session_id: string
          status: Database['public']['Enums']['attendance_status']
          student_id: string
        }
        Insert: {
          note?: string | null
          session_id: string
          status: Database['public']['Enums']['attendance_status']
          student_id: string
        }
        Update: {
          note?: string | null
          session_id?: string
          status?: Database['public']['Enums']['attendance_status']
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: 'attendance_session_id_fkey'
            columns: ['session_id']
            isOneToOne: false
            referencedRelation: 'circle_sessions'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'attendance_student_id_fkey'
            columns: ['student_id']
            isOneToOne: false
            referencedRelation: 'students'
            referencedColumns: ['id']
          },
        ]
      }
      circle_invites: {
        Row: {
          circle_id: string
          code: string
          created_at: string
          created_by: string | null
          expires_at: string | null
          role: Database['public']['Enums']['circle_role']
          student_id: string | null
          used_at: string | null
          used_by: string | null
        }
        Insert: {
          circle_id: string
          code?: string
          created_at?: string
          created_by?: string | null
          expires_at?: string | null
          role: Database['public']['Enums']['circle_role']
          student_id?: string | null
          used_at?: string | null
          used_by?: string | null
        }
        Update: {
          circle_id?: string
          code?: string
          created_at?: string
          created_by?: string | null
          expires_at?: string | null
          role?: Database['public']['Enums']['circle_role']
          student_id?: string | null
          used_at?: string | null
          used_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: 'circle_invites_circle_id_fkey'
            columns: ['circle_id']
            isOneToOne: false
            referencedRelation: 'circles'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'circle_invites_student_id_fkey'
            columns: ['student_id']
            isOneToOne: false
            referencedRelation: 'students'
            referencedColumns: ['id']
          },
        ]
      }
      circle_members: {
        Row: {
          circle_id: string
          joined_at: string
          role: Database['public']['Enums']['circle_role']
          user_id: string
        }
        Insert: {
          circle_id: string
          joined_at?: string
          role: Database['public']['Enums']['circle_role']
          user_id: string
        }
        Update: {
          circle_id?: string
          joined_at?: string
          role?: Database['public']['Enums']['circle_role']
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: 'circle_members_circle_id_fkey'
            columns: ['circle_id']
            isOneToOne: false
            referencedRelation: 'circles'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'circle_members_user_id_fkey'
            columns: ['user_id']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
        ]
      }
      circle_sessions: {
        Row: {
          circle_id: string
          created_at: string
          created_by: string | null
          id: string
          notes: string | null
          session_date: string
          title: string | null
        }
        Insert: {
          circle_id: string
          created_at?: string
          created_by?: string | null
          id?: string
          notes?: string | null
          session_date?: string
          title?: string | null
        }
        Update: {
          circle_id?: string
          created_at?: string
          created_by?: string | null
          id?: string
          notes?: string | null
          session_date?: string
          title?: string | null
        }
        Relationships: [
          {
            foreignKeyName: 'circle_sessions_circle_id_fkey'
            columns: ['circle_id']
            isOneToOne: false
            referencedRelation: 'circles'
            referencedColumns: ['id']
          },
        ]
      }
      circles: {
        Row: {
          created_at: string
          description: string | null
          id: string
          listed: boolean
          mosque_id: string | null
          name: string
          owner_id: string
          settings: Json
          type: Database['public']['Enums']['circle_type']
        }
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          listed?: boolean
          mosque_id?: string | null
          name: string
          owner_id: string
          settings?: Json
          type: Database['public']['Enums']['circle_type']
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          listed?: boolean
          mosque_id?: string | null
          name?: string
          owner_id?: string
          settings?: Json
          type?: Database['public']['Enums']['circle_type']
        }
        Relationships: [
          {
            foreignKeyName: 'circles_mosque_id_fkey'
            columns: ['mosque_id']
            isOneToOne: false
            referencedRelation: 'mosques'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'circles_owner_id_fkey'
            columns: ['owner_id']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
        ]
      }
      lesson_series: {
        Row: {
          audience: Database['public']['Enums']['lesson_audience']
          created_at: string
          created_by: string | null
          days_of_week: number[]
          description: string | null
          duration_minutes: number
          ends_on: string | null
          id: string
          is_active: boolean
          level: Database['public']['Enums']['lesson_level']
          location_note: string | null
          mosque_id: string
          recurrence: Database['public']['Enums']['recurrence']
          search: unknown | null
          start_time: string
          starts_on: string | null
          teacher_name: string
          title: string
          topic: Database['public']['Enums']['lesson_topic']
          updated_at: string
        }
        Insert: {
          audience?: Database['public']['Enums']['lesson_audience']
          created_at?: string
          created_by?: string | null
          days_of_week?: number[]
          description?: string | null
          duration_minutes?: number
          ends_on?: string | null
          id?: string
          is_active?: boolean
          level?: Database['public']['Enums']['lesson_level']
          location_note?: string | null
          mosque_id: string
          recurrence?: Database['public']['Enums']['recurrence']
          start_time: string
          starts_on?: string | null
          teacher_name?: string
          title: string
          topic?: Database['public']['Enums']['lesson_topic']
          updated_at?: string
        }
        Update: {
          audience?: Database['public']['Enums']['lesson_audience']
          created_at?: string
          created_by?: string | null
          days_of_week?: number[]
          description?: string | null
          duration_minutes?: number
          ends_on?: string | null
          id?: string
          is_active?: boolean
          level?: Database['public']['Enums']['lesson_level']
          location_note?: string | null
          mosque_id?: string
          recurrence?: Database['public']['Enums']['recurrence']
          start_time?: string
          starts_on?: string | null
          teacher_name?: string
          title?: string
          topic?: Database['public']['Enums']['lesson_topic']
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: 'lesson_series_mosque_id_fkey'
            columns: ['mosque_id']
            isOneToOne: false
            referencedRelation: 'mosques'
            referencedColumns: ['id']
          },
        ]
      }
      lesson_sessions: {
        Row: {
          created_at: string
          id: string
          series_id: string
          session_date: string
          summary: string | null
          title: string | null
        }
        Insert: {
          created_at?: string
          id?: string
          series_id: string
          session_date: string
          summary?: string | null
          title?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          series_id?: string
          session_date?: string
          summary?: string | null
          title?: string | null
        }
        Relationships: [
          {
            foreignKeyName: 'lesson_sessions_series_id_fkey'
            columns: ['series_id']
            isOneToOne: false
            referencedRelation: 'lesson_series'
            referencedColumns: ['id']
          },
        ]
      }
      mosque_claims: {
        Row: {
          created_at: string
          id: string
          message: string | null
          mosque_id: string
          reviewed_at: string | null
          status: Database['public']['Enums']['claim_status']
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          message?: string | null
          mosque_id: string
          reviewed_at?: string | null
          status?: Database['public']['Enums']['claim_status']
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          message?: string | null
          mosque_id?: string
          reviewed_at?: string | null
          status?: Database['public']['Enums']['claim_status']
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: 'mosque_claims_mosque_id_fkey'
            columns: ['mosque_id']
            isOneToOne: false
            referencedRelation: 'mosques'
            referencedColumns: ['id']
          },
        ]
      }
      mosque_follows: {
        Row: {
          created_at: string
          mosque_id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          mosque_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          mosque_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: 'mosque_follows_mosque_id_fkey'
            columns: ['mosque_id']
            isOneToOne: false
            referencedRelation: 'mosques'
            referencedColumns: ['id']
          },
        ]
      }
      mosque_members: {
        Row: {
          created_at: string
          mosque_id: string
          role: Database['public']['Enums']['mosque_role']
          user_id: string
        }
        Insert: {
          created_at?: string
          mosque_id: string
          role?: Database['public']['Enums']['mosque_role']
          user_id: string
        }
        Update: {
          created_at?: string
          mosque_id?: string
          role?: Database['public']['Enums']['mosque_role']
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: 'mosque_members_mosque_id_fkey'
            columns: ['mosque_id']
            isOneToOne: false
            referencedRelation: 'mosques'
            referencedColumns: ['id']
          },
        ]
      }
      mosques: {
        Row: {
          address: string | null
          city: string | null
          country_code: string | null
          cover_url: string | null
          created_at: string
          created_by: string | null
          description: string | null
          follower_count: number
          id: string
          lat: number
          lng: number
          location: unknown | null
          name: string
          osm_id: number | null
          osm_type: string | null
          phone: string | null
          slug: string
          status: Database['public']['Enums']['mosque_status']
          timezone: string
          updated_at: string
          website: string | null
          whatsapp_url: string | null
        }
        Insert: {
          address?: string | null
          city?: string | null
          country_code?: string | null
          cover_url?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          follower_count?: number
          id?: string
          lat: number
          lng: number
          location?: unknown | null
          name: string
          osm_id?: number | null
          osm_type?: string | null
          phone?: string | null
          slug: string
          status?: Database['public']['Enums']['mosque_status']
          timezone?: string
          updated_at?: string
          website?: string | null
          whatsapp_url?: string | null
        }
        Update: {
          address?: string | null
          city?: string | null
          country_code?: string | null
          cover_url?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          follower_count?: number
          id?: string
          lat?: number
          lng?: number
          location?: unknown | null
          name?: string
          osm_id?: number | null
          osm_type?: string | null
          phone?: string | null
          slug?: string
          status?: Database['public']['Enums']['mosque_status']
          timezone?: string
          updated_at?: string
          website?: string | null
          whatsapp_url?: string | null
        }
        Relationships: []
      }
      notifications: {
        Row: {
          actor_id: string | null
          body: string | null
          created_at: string
          data: Json
          id: number
          link: string | null
          read_at: string | null
          title: string
          type: string
          user_id: string
        }
        Insert: {
          actor_id?: string | null
          body?: string | null
          created_at?: string
          data?: Json
          id?: never
          link?: string | null
          read_at?: string | null
          title: string
          type: string
          user_id: string
        }
        Update: {
          actor_id?: string | null
          body?: string | null
          created_at?: string
          data?: Json
          id?: never
          link?: string | null
          read_at?: string | null
          title?: string
          type?: string
          user_id?: string
        }
        Relationships: []
      }
      posts: {
        Row: {
          body: string | null
          created_at: string
          created_by: string | null
          ends_at: string | null
          id: string
          kind: Database['public']['Enums']['post_kind']
          mosque_id: string
          starts_at: string | null
          title: string
        }
        Insert: {
          body?: string | null
          created_at?: string
          created_by?: string | null
          ends_at?: string | null
          id?: string
          kind?: Database['public']['Enums']['post_kind']
          mosque_id: string
          starts_at?: string | null
          title: string
        }
        Update: {
          body?: string | null
          created_at?: string
          created_by?: string | null
          ends_at?: string | null
          id?: string
          kind?: Database['public']['Enums']['post_kind']
          mosque_id?: string
          starts_at?: string | null
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: 'posts_mosque_id_fkey'
            columns: ['mosque_id']
            isOneToOne: false
            referencedRelation: 'mosques'
            referencedColumns: ['id']
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          display_name: string
          id: string
        }
        Insert: {
          avatar_url?: string | null
          created_at?: string
          display_name?: string
          id: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          display_name?: string
          id?: string
        }
        Relationships: []
      }
      progress_entries: {
        Row: {
          ayah_from: number
          ayah_to: number
          created_at: string
          created_by: string | null
          fluency_rating: number | null
          grade: number | null
          id: string
          kind: Database['public']['Enums']['progress_kind']
          note: string | null
          session_id: string | null
          student_id: string
          surah_from: number
          surah_to: number
          tajweed_rating: number | null
        }
        Insert: {
          ayah_from: number
          ayah_to: number
          created_at?: string
          created_by?: string | null
          fluency_rating?: number | null
          grade?: number | null
          id?: string
          kind: Database['public']['Enums']['progress_kind']
          note?: string | null
          session_id?: string | null
          student_id: string
          surah_from: number
          surah_to: number
          tajweed_rating?: number | null
        }
        Update: {
          ayah_from?: number
          ayah_to?: number
          created_at?: string
          created_by?: string | null
          fluency_rating?: number | null
          grade?: number | null
          id?: string
          kind?: Database['public']['Enums']['progress_kind']
          note?: string | null
          session_id?: string | null
          student_id?: string
          surah_from?: number
          surah_to?: number
          tajweed_rating?: number | null
        }
        Relationships: [
          {
            foreignKeyName: 'progress_entries_session_id_fkey'
            columns: ['session_id']
            isOneToOne: false
            referencedRelation: 'circle_sessions'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'progress_entries_student_id_fkey'
            columns: ['student_id']
            isOneToOne: false
            referencedRelation: 'students'
            referencedColumns: ['id']
          },
        ]
      }
      resources: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          kind: Database['public']['Enums']['resource_kind']
          provider: string | null
          series_id: string
          session_id: string | null
          storage_path: string | null
          title: string
          url: string | null
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          kind: Database['public']['Enums']['resource_kind']
          provider?: string | null
          series_id: string
          session_id?: string | null
          storage_path?: string | null
          title: string
          url?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          kind?: Database['public']['Enums']['resource_kind']
          provider?: string | null
          series_id?: string
          session_id?: string | null
          storage_path?: string | null
          title?: string
          url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: 'resources_series_id_fkey'
            columns: ['series_id']
            isOneToOne: false
            referencedRelation: 'lesson_series'
            referencedColumns: ['id']
          },
        ]
      }
      student_guardians: {
        Row: {
          created_at: string
          student_id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          student_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          student_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: 'student_guardians_student_id_fkey'
            columns: ['student_id']
            isOneToOne: false
            referencedRelation: 'students'
            referencedColumns: ['id']
          },
        ]
      }
      student_messages: {
        Row: {
          author_id: string
          body: string
          created_at: string
          id: string
          student_id: string
        }
        Insert: {
          author_id?: string
          body: string
          created_at?: string
          id?: string
          student_id: string
        }
        Update: {
          author_id?: string
          body?: string
          created_at?: string
          id?: string
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: 'student_messages_student_id_fkey'
            columns: ['student_id']
            isOneToOne: false
            referencedRelation: 'students'
            referencedColumns: ['id']
          },
        ]
      }
      students: {
        Row: {
          circle_id: string
          created_at: string
          created_by: string | null
          display_name: string
          id: string
          user_id: string | null
        }
        Insert: {
          circle_id: string
          created_at?: string
          created_by?: string | null
          display_name: string
          id?: string
          user_id?: string | null
        }
        Update: {
          circle_id?: string
          created_at?: string
          created_by?: string | null
          display_name?: string
          id?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: 'students_circle_id_fkey'
            columns: ['circle_id']
            isOneToOne: false
            referencedRelation: 'circles'
            referencedColumns: ['id']
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      accept_invite: {
        Args: { p_code: string }
        Returns: string
      }
      add_mosque_admin: {
        Args: { p_email: string; p_mosque: string }
        Returns: undefined
      }
      can_view_student: {
        Args: { p_student: string }
        Returns: boolean
      }
      circle_type_of: {
        Args: { p_circle: string }
        Returns: Database['public']['Enums']['circle_type']
      }
      claim_mosque: {
        Args: { p_message?: string | null; p_mosque: string }
        Returns: Database['public']['Tables']['mosque_claims']['Row']
      }
      create_circle: {
        Args: {
          p_description?: string | null
          p_listed?: boolean
          p_mosque?: string | null
          p_name: string
          p_settings?: Json | null
          p_type: Database['public']['Enums']['circle_type']
        }
        Returns: Database['public']['Tables']['circles']['Row']
      }
      create_mosque: {
        Args: {
          p_address?: string | null
          p_city?: string | null
          p_country_code?: string | null
          p_description?: string | null
          p_lat: number
          p_lng: number
          p_name: string
          p_timezone?: string
        }
        Returns: Database['public']['Tables']['mosques']['Row']
      }
      invite_preview: {
        Args: { p_code: string }
        Returns: {
          circle_id: string
          circle_name: string
          circle_type: Database['public']['Enums']['circle_type']
          expired: boolean
          role: Database['public']['Enums']['circle_role']
          student_name: string | null
          used: boolean
        }[]
      }
      is_circle_member: {
        Args: { p_circle: string }
        Returns: boolean
      }
      is_circle_staff: {
        Args: { p_circle: string }
        Returns: boolean
      }
      is_guardian: {
        Args: { p_student: string }
        Returns: boolean
      }
      is_mosque_admin: {
        Args: { p_mosque: string }
        Returns: boolean
      }
      is_mosque_owner: {
        Args: { p_mosque: string }
        Returns: boolean
      }
      is_staff_for_student: {
        Args: { p_student: string }
        Returns: boolean
      }
      nearby_mosques: {
        Args: {
          p_lat: number
          p_limit?: number
          p_lng: number
          p_radius_km?: number
        }
        Returns: {
          city: string | null
          distance_km: number
          follower_count: number
          id: string
          lat: number
          lng: number
          name: string
          slug: string
          status: Database['public']['Enums']['mosque_status']
        }[]
      }
      search_lessons: {
        Args: {
          p_audience?: Database['public']['Enums']['lesson_audience'] | null
          p_day?: number | null
          p_lat?: number | null
          p_limit?: number
          p_lng?: number | null
          p_query?: string | null
          p_radius_km?: number
          p_topic?: Database['public']['Enums']['lesson_topic'] | null
        }
        Returns: {
          audience: Database['public']['Enums']['lesson_audience']
          days_of_week: number[]
          distance_km: number | null
          duration_minutes: number
          ends_on: string | null
          lat: number
          level: Database['public']['Enums']['lesson_level']
          lng: number
          location_note: string | null
          mosque_id: string
          mosque_name: string
          mosque_slug: string
          mosque_timezone: string
          recurrence: Database['public']['Enums']['recurrence']
          series_id: string
          start_time: string
          starts_on: string | null
          teacher_name: string
          title: string
          topic: Database['public']['Enums']['lesson_topic']
        }[]
      }
      slugify: {
        Args: { p: string }
        Returns: string
      }
      try_uuid: {
        Args: { p: string }
        Returns: string | null
      }
    }
    Enums: {
      attendance_status: 'present' | 'absent' | 'late' | 'excused'
      circle_role: 'owner' | 'teacher' | 'parent' | 'student' | 'member'
      circle_type: 'learning' | 'friends'
      claim_status: 'pending' | 'approved' | 'rejected'
      lesson_audience: 'everyone' | 'men' | 'women' | 'youth' | 'kids'
      lesson_level: 'all' | 'beginner' | 'intermediate' | 'advanced'
      lesson_topic:
        | 'quran'
        | 'tafsir'
        | 'hadith'
        | 'fiqh'
        | 'aqeedah'
        | 'seerah'
        | 'tajweed'
        | 'arabic'
        | 'family'
        | 'general'
      mosque_role: 'owner' | 'admin'
      mosque_status: 'unclaimed' | 'claimed' | 'verified'
      post_kind: 'announcement' | 'event'
      progress_kind: 'memorization' | 'revision'
      recurrence: 'weekly' | 'once'
      resource_kind: 'recording' | 'file' | 'link'
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}
