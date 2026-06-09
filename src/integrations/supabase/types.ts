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
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      audit_logs: {
        Row: {
          action: string
          created_at: string
          details: Json | null
          id: string
          ip_address: string | null
          module: string
          tenant_id: string | null
          user_id: string | null
        }
        Insert: {
          action: string
          created_at?: string
          details?: Json | null
          id?: string
          ip_address?: string | null
          module: string
          tenant_id?: string | null
          user_id?: string | null
        }
        Update: {
          action?: string
          created_at?: string
          details?: Json | null
          id?: string
          ip_address?: string | null
          module?: string
          tenant_id?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "audit_logs_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      customers: {
        Row: {
          auth_user_id: string | null
          birth_date: string | null
          created_at: string
          emergency_contact: string | null
          father_name: string | null
          full_name: string
          gender: string | null
          id: string
          member_code: string
          national_id: string | null
          notes: string | null
          phone: string | null
          photo_url: string | null
          status: Database["public"]["Enums"]["customer_status"]
          tenant_id: string
          updated_at: string
        }
        Insert: {
          auth_user_id?: string | null
          birth_date?: string | null
          created_at?: string
          emergency_contact?: string | null
          father_name?: string | null
          full_name: string
          gender?: string | null
          id?: string
          member_code: string
          national_id?: string | null
          notes?: string | null
          phone?: string | null
          photo_url?: string | null
          status?: Database["public"]["Enums"]["customer_status"]
          tenant_id: string
          updated_at?: string
        }
        Update: {
          auth_user_id?: string | null
          birth_date?: string | null
          created_at?: string
          emergency_contact?: string | null
          father_name?: string | null
          full_name?: string
          gender?: string | null
          id?: string
          member_code?: string
          national_id?: string | null
          notes?: string | null
          phone?: string | null
          photo_url?: string | null
          status?: Database["public"]["Enums"]["customer_status"]
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "customers_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      key_assignments: {
        Row: {
          assigned_at: string
          created_at: string
          customer_id: string
          id: string
          key_id: string
          operator_id: string | null
          returned_at: string | null
          tenant_id: string
        }
        Insert: {
          assigned_at?: string
          created_at?: string
          customer_id: string
          id?: string
          key_id: string
          operator_id?: string | null
          returned_at?: string | null
          tenant_id: string
        }
        Update: {
          assigned_at?: string
          created_at?: string
          customer_id?: string
          id?: string
          key_id?: string
          operator_id?: string | null
          returned_at?: string | null
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "key_assignments_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "key_assignments_key_id_fkey"
            columns: ["key_id"]
            isOneToOne: false
            referencedRelation: "pool_keys"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "key_assignments_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      memberships: {
        Row: {
          created_at: string
          customer_id: string
          discount_percent_snapshot: number
          entries_total: number | null
          entries_used: number
          expires_at: string | null
          id: string
          notes: string | null
          package_id: string
          price_paid: number
          sold_by: string | null
          starts_at: string
          status: Database["public"]["Enums"]["membership_status"]
          tenant_id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          customer_id: string
          discount_percent_snapshot?: number
          entries_total?: number | null
          entries_used?: number
          expires_at?: string | null
          id?: string
          notes?: string | null
          package_id: string
          price_paid?: number
          sold_by?: string | null
          starts_at?: string
          status?: Database["public"]["Enums"]["membership_status"]
          tenant_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          customer_id?: string
          discount_percent_snapshot?: number
          entries_total?: number | null
          entries_used?: number
          expires_at?: string | null
          id?: string
          notes?: string | null
          package_id?: string
          price_paid?: number
          sold_by?: string | null
          starts_at?: string
          status?: Database["public"]["Enums"]["membership_status"]
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "memberships_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "memberships_package_id_fkey"
            columns: ["package_id"]
            isOneToOne: false
            referencedRelation: "packages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "memberships_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      packages: {
        Row: {
          active: boolean
          color: string
          created_at: string
          discount_percent: number
          duration_days: number | null
          entries_included: number | null
          id: string
          name: string
          price: number
          tenant_id: string
          type: Database["public"]["Enums"]["package_type"]
          updated_at: string
        }
        Insert: {
          active?: boolean
          color?: string
          created_at?: string
          discount_percent?: number
          duration_days?: number | null
          entries_included?: number | null
          id?: string
          name: string
          price?: number
          tenant_id: string
          type: Database["public"]["Enums"]["package_type"]
          updated_at?: string
        }
        Update: {
          active?: boolean
          color?: string
          created_at?: string
          discount_percent?: number
          duration_days?: number | null
          entries_included?: number | null
          id?: string
          name?: string
          price?: number
          tenant_id?: string
          type?: Database["public"]["Enums"]["package_type"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "packages_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      pool_keys: {
        Row: {
          created_at: string
          id: string
          key_code: string
          notes: string | null
          status: Database["public"]["Enums"]["key_status"]
          tenant_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          key_code: string
          notes?: string | null
          status?: Database["public"]["Enums"]["key_status"]
          tenant_id: string
        }
        Update: {
          created_at?: string
          id?: string
          key_code?: string
          notes?: string | null
          status?: Database["public"]["Enums"]["key_status"]
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "pool_keys_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          active: boolean
          created_at: string
          full_name: string | null
          id: string
          locale: string
          phone: string | null
          tenant_id: string | null
        }
        Insert: {
          active?: boolean
          created_at?: string
          full_name?: string | null
          id: string
          locale?: string
          phone?: string | null
          tenant_id?: string | null
        }
        Update: {
          active?: boolean
          created_at?: string
          full_name?: string | null
          id?: string
          locale?: string
          phone?: string | null
          tenant_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "profiles_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      tenants: {
        Row: {
          city: string | null
          created_at: string
          created_by: string | null
          email: string | null
          id: string
          logo_url: string | null
          name: string
          phone: string | null
          status: Database["public"]["Enums"]["tenant_status"]
          updated_at: string
        }
        Insert: {
          city?: string | null
          created_at?: string
          created_by?: string | null
          email?: string | null
          id?: string
          logo_url?: string | null
          name: string
          phone?: string | null
          status?: Database["public"]["Enums"]["tenant_status"]
          updated_at?: string
        }
        Update: {
          city?: string | null
          created_at?: string
          created_by?: string | null
          email?: string | null
          id?: string
          logo_url?: string | null
          name?: string
          phone?: string | null
          status?: Database["public"]["Enums"]["tenant_status"]
          updated_at?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          tenant_id: string | null
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          tenant_id?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          tenant_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_roles_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      visits: {
        Row: {
          created_at: string
          customer_id: string
          duration_minutes: number | null
          entry_time: string
          exit_time: string | null
          id: string
          key_id: string
          membership_id: string | null
          operator_id: string | null
          tenant_id: string
        }
        Insert: {
          created_at?: string
          customer_id: string
          duration_minutes?: number | null
          entry_time?: string
          exit_time?: string | null
          id?: string
          key_id: string
          membership_id?: string | null
          operator_id?: string | null
          tenant_id: string
        }
        Update: {
          created_at?: string
          customer_id?: string
          duration_minutes?: number | null
          entry_time?: string
          exit_time?: string | null
          id?: string
          key_id?: string
          membership_id?: string | null
          operator_id?: string | null
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "visits_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "visits_key_id_fkey"
            columns: ["key_id"]
            isOneToOne: false
            referencedRelation: "pool_keys"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "visits_membership_id_fkey"
            columns: ["membership_id"]
            isOneToOne: false
            referencedRelation: "memberships"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "visits_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      active_membership_for: {
        Args: { _customer_id: string }
        Returns: {
          created_at: string
          customer_id: string
          discount_percent_snapshot: number
          entries_total: number | null
          entries_used: number
          expires_at: string | null
          id: string
          notes: string | null
          package_id: string
          price_paid: number
          sold_by: string | null
          starts_at: string
          status: Database["public"]["Enums"]["membership_status"]
          tenant_id: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "memberships"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      current_tenant_id: { Args: never; Returns: string }
      expire_stale_memberships: { Args: never; Returns: undefined }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      has_tenant_role: {
        Args: { _role: Database["public"]["Enums"]["app_role"] }
        Returns: boolean
      }
      is_super_admin: { Args: never; Returns: boolean }
    }
    Enums: {
      app_role:
        | "super_admin"
        | "tenant_admin"
        | "receptionist"
        | "shopkeeper"
        | "customer"
      customer_status: "active" | "inactive"
      key_status: "available" | "assigned" | "maintenance" | "lost"
      membership_status: "active" | "expired" | "exhausted" | "cancelled"
      package_type: "single" | "multi_entry" | "time_based"
      tenant_status: "pending" | "active" | "suspended"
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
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
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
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
      app_role: [
        "super_admin",
        "tenant_admin",
        "receptionist",
        "shopkeeper",
        "customer",
      ],
      customer_status: ["active", "inactive"],
      key_status: ["available", "assigned", "maintenance", "lost"],
      membership_status: ["active", "expired", "exhausted", "cancelled"],
      package_type: ["single", "multi_entry", "time_based"],
      tenant_status: ["pending", "active", "suspended"],
    },
  },
} as const
