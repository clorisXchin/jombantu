export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      item_pledges: {
        Row: {
          category: string
          created_at: string
          donor_name: string
          donor_user_id: string | null
          expires_at: string
          id: string
          item_name: string
          ngo_name: string
          ngo_slug: string
          pledge_code: string
          quantity_pledged: number
          quantity_received: number
          received_at: string | null
          status: string
          unit: string
          wishlist_item_id: string
        }
        Insert: {
          category?: string
          created_at?: string
          donor_name?: string
          donor_user_id?: string | null
          expires_at?: string
          id?: string
          item_name: string
          ngo_name: string
          ngo_slug: string
          pledge_code?: string
          quantity_pledged: number
          quantity_received?: number
          received_at?: string | null
          status?: string
          unit?: string
          wishlist_item_id: string
        }
        Update: {
          category?: string
          created_at?: string
          donor_name?: string
          donor_user_id?: string | null
          expires_at?: string
          id?: string
          item_name?: string
          ngo_name?: string
          ngo_slug?: string
          pledge_code?: string
          quantity_pledged?: number
          quantity_received?: number
          received_at?: string | null
          status?: string
          unit?: string
          wishlist_item_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "item_pledges_wishlist_item_id_fkey"
            columns: ["wishlist_item_id"]
            isOneToOne: false
            referencedRelation: "ngo_wishlist_items"
            referencedColumns: ["id"]
          },
        ]
      }
      ngo_invitations: {
        Row: {
          code: string
          created_at: string
          id: string
          is_active: boolean
          ngo_name: string
          ngo_slug: string
        }
        Insert: {
          code: string
          created_at?: string
          id?: string
          is_active?: boolean
          ngo_name: string
          ngo_slug: string
        }
        Update: {
          code?: string
          created_at?: string
          id?: string
          is_active?: boolean
          ngo_name?: string
          ngo_slug?: string
        }
        Relationships: []
      }
      ngo_organizations: {
        Row: {
          category: string
          clbg_registration_id: string
          created_at: string
          description: string
          email: string
          id: string
          ngo_name: string
          ngo_slug: string
          official_url: string
          owner_user_id: string
          phone: string
          pic_name: string
          updated_at: string
          verification_status: string
        }
        Insert: {
          category?: string
          clbg_registration_id: string
          created_at?: string
          description: string
          email: string
          id?: string
          ngo_name: string
          ngo_slug: string
          official_url?: string
          owner_user_id: string
          phone: string
          pic_name: string
          updated_at?: string
          verification_status?: string
        }
        Update: {
          category?: string
          clbg_registration_id?: string
          created_at?: string
          description?: string
          email?: string
          id?: string
          ngo_name?: string
          ngo_slug?: string
          official_url?: string
          owner_user_id?: string
          phone?: string
          pic_name?: string
          updated_at?: string
          verification_status?: string
        }
        Relationships: []
      }
      ngo_wishlist_items: {
        Row: {
          category: string
          condition: string
          created_at: string
          dropoff_hours: string
          id: string
          is_urgent: boolean
          item_name: string
          ngo_slug: string
          quantity_needed: number
          quantity_pledged: number
          quantity_received: number
          size_or_spec: string
          unit: string
        }
        Insert: {
          category?: string
          condition?: string
          created_at?: string
          dropoff_hours?: string
          id?: string
          is_urgent?: boolean
          item_name: string
          ngo_slug: string
          quantity_needed: number
          quantity_pledged?: number
          quantity_received?: number
          size_or_spec?: string
          unit?: string
        }
        Update: {
          category?: string
          condition?: string
          created_at?: string
          dropoff_hours?: string
          id?: string
          is_urgent?: boolean
          item_name?: string
          ngo_slug?: string
          quantity_needed?: number
          quantity_pledged?: number
          quantity_received?: number
          size_or_spec?: string
          unit?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          display_name: string
          email: string
          id: string
          phone: string
          streak_months: number
          updated_at: string
          verified_hours: number
        }
        Insert: {
          avatar_url?: string | null
          created_at?: string
          display_name?: string
          email?: string
          id: string
          phone?: string
          streak_months?: number
          updated_at?: string
          verified_hours?: number
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          display_name?: string
          email?: string
          id?: string
          phone?: string
          streak_months?: number
          updated_at?: string
          verified_hours?: number
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          ngo_slug: string | null
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          ngo_slug?: string | null
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          ngo_slug?: string | null
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      volunteer_bookings: {
        Row: {
          checked_in_at: string | null
          checked_out_at: string | null
          created_at: string
          duration_hours: number
          id: string
          ngo_category: string
          ngo_confirmed: boolean
          ngo_name: string
          ngo_slug: string
          notes: string
          qr_token: string
          shift_date: string
          status: string
          task_title: string
          time_slot: string
          user_id: string
          volunteer_email: string
          volunteer_name: string
        }
        Insert: {
          checked_in_at?: string | null
          checked_out_at?: string | null
          created_at?: string
          duration_hours?: number
          id?: string
          ngo_category: string
          ngo_confirmed?: boolean
          ngo_name: string
          ngo_slug: string
          notes?: string
          qr_token?: string
          shift_date: string
          status?: string
          task_title: string
          time_slot: string
          user_id: string
          volunteer_email?: string
          volunteer_name?: string
        }
        Update: {
          checked_in_at?: string | null
          checked_out_at?: string | null
          created_at?: string
          duration_hours?: number
          id?: string
          ngo_category?: string
          ngo_confirmed?: boolean
          ngo_name?: string
          ngo_slug?: string
          notes?: string
          qr_token?: string
          shift_date?: string
          status?: string
          task_title?: string
          time_slot?: string
          user_id?: string
          volunteer_email?: string
          volunteer_name?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      confirm_pledge_received: {
        Args: { _pledge_id: string; _received_qty: number }
        Returns: {
          category: string
          created_at: string
          donor_name: string
          donor_user_id: string | null
          expires_at: string
          id: string
          item_name: string
          ngo_name: string
          ngo_slug: string
          pledge_code: string
          quantity_pledged: number
          quantity_received: number
          received_at: string | null
          status: string
          unit: string
          wishlist_item_id: string
        }
        SetofOptions: {
          from: "*"
          to: "item_pledges"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      pledge_wishlist_item: {
        Args: {
          _donor_name: string
          _ngo_name: string
          _quantity: number
          _wishlist_item_id: string
        }
        Returns: {
          category: string
          created_at: string
          donor_name: string
          donor_user_id: string | null
          expires_at: string
          id: string
          item_name: string
          ngo_name: string
          ngo_slug: string
          pledge_code: string
          quantity_pledged: number
          quantity_received: number
          received_at: string | null
          status: string
          unit: string
          wishlist_item_id: string
        }
        SetofOptions: {
          from: "*"
          to: "item_pledges"
          isOneToOne: true
          isSetofReturn: false
        }
      }
    }
    Enums: {
      app_role: "admin" | "ngo" | "volunteer"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: ["admin", "ngo", "volunteer"],
    },
  },
} as const
