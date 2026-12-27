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
      announcement_reads: {
        Row: {
          announcement_id: string
          read_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          announcement_id: string
          read_at?: string
          user_id: string
        }
        Update: {
          announcement_id?: string
          read_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "announcement_reads_announcement_id_fkey"
            columns: ["announcement_id"]
            isOneToOne: false
            referencedRelation: "announcements"
            referencedColumns: ["id"]
          },
        ]
      }
      announcements: {
        Row: {
          audience: Database["public"]["Enums"]["announcement_audience"]
          author_id: string | null
          body: string | null
          created_at: string
          expires_at: string | null
          id: string
          pinned: boolean
          published_at: string
          tenant_id: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          audience?: Database["public"]["Enums"]["announcement_audience"]
          author_id?: string | null
          body?: string | null
          created_at?: string
          expires_at?: string | null
          id?: string
          pinned?: boolean
          published_at?: string
          tenant_id: string
          title: string
          updated_at?: string
        }
        Update: {
          audience?: Database["public"]["Enums"]["announcement_audience"]
          author_id?: string | null
          body?: string | null
          created_at?: string
          expires_at?: string | null
          id?: string
          pinned?: boolean
          published_at?: string
          tenant_id?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "announcements_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "announcements_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      attendance_records: {
        Row: {
          assignment_id: string | null
          clock_in: string
          clock_out: string | null
          corrected_by: string | null
          correction_reason: string | null
          created_at: string
          early_minutes: number
          id: string
          late_minutes: number
          overtime_minutes: number
          tenant_id: string
          updated_at: string
          user_id: string
          work_date: string
        }
        ComputedFields: never
        Insert: {
          assignment_id?: string | null
          clock_in: string
          clock_out?: string | null
          corrected_by?: string | null
          correction_reason?: string | null
          created_at?: string
          early_minutes?: number
          id?: string
          late_minutes?: number
          overtime_minutes?: number
          tenant_id: string
          updated_at?: string
          user_id: string
          work_date: string
        }
        Update: {
          assignment_id?: string | null
          clock_in?: string
          clock_out?: string | null
          corrected_by?: string | null
          correction_reason?: string | null
          created_at?: string
          early_minutes?: number
          id?: string
          late_minutes?: number
          overtime_minutes?: number
          tenant_id?: string
          updated_at?: string
          user_id?: string
          work_date?: string
        }
        Relationships: [
          {
            foreignKeyName: "attendance_records_assignment_id_fkey"
            columns: ["assignment_id"]
            isOneToOne: false
            referencedRelation: "shift_assignments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attendance_records_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attendance_records_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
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
        ComputedFields: never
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
      cashbox_sessions: {
        Row: {
          closed_at: string | null
          closed_by: string | null
          closing_amount: number | null
          created_at: string
          expected_cash: number | null
          id: string
          notes: string | null
          opened_at: string
          opening_float: number
          operator_id: string
          overage_approved_at: string | null
          overage_approved_by: string | null
          overage_held: number
          status: Database["public"]["Enums"]["cashbox_status"]
          tenant_id: string
          updated_at: string
          variance: number | null
        }
        ComputedFields: never
        Insert: {
          closed_at?: string | null
          closed_by?: string | null
          closing_amount?: number | null
          created_at?: string
          expected_cash?: number | null
          id?: string
          notes?: string | null
          opened_at?: string
          opening_float?: number
          operator_id: string
          overage_approved_at?: string | null
          overage_approved_by?: string | null
          overage_held?: number
          status?: Database["public"]["Enums"]["cashbox_status"]
          tenant_id: string
          updated_at?: string
          variance?: number | null
        }
        Update: {
          closed_at?: string | null
          closed_by?: string | null
          closing_amount?: number | null
          created_at?: string
          expected_cash?: number | null
          id?: string
          notes?: string | null
          opened_at?: string
          opening_float?: number
          operator_id?: string
          overage_approved_at?: string | null
          overage_approved_by?: string | null
          overage_held?: number
          status?: Database["public"]["Enums"]["cashbox_status"]
          tenant_id?: string
          updated_at?: string
          variance?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "cashbox_sessions_operator_id_fkey"
            columns: ["operator_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cashbox_sessions_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      contact_submissions: {
        Row: {
          created_at: string
          email: string
          id: string
          message: string
          name: string
          phone: string
          read_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id?: string
          message: string
          name: string
          phone?: string
          read_at?: string | null
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          message?: string
          name?: string
          phone?: string
          read_at?: string | null
        }
        Relationships: []
      }
      coupon_redemptions: {
        Row: {
          applied_amount: number
          coupon_id: string
          created_at: string
          id: string
          ledger_id: string | null
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          applied_amount: number
          coupon_id: string
          created_at?: string
          id?: string
          ledger_id?: string | null
          tenant_id: string
        }
        Update: {
          applied_amount?: number
          coupon_id?: string
          created_at?: string
          id?: string
          ledger_id?: string | null
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "coupon_redemptions_coupon_id_fkey"
            columns: ["coupon_id"]
            isOneToOne: false
            referencedRelation: "plan_coupons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "coupon_redemptions_ledger_id_fkey"
            columns: ["ledger_id"]
            isOneToOne: false
            referencedRelation: "wallet_ledger"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "coupon_redemptions_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      customers: {
        Row: {
          address: string | null
          admin_notes: string | null
          archive_reason: string | null
          archived_at: string | null
          archived_by: string | null
          auth_user_id: string | null
          birth_date: string | null
          city: string | null
          created_at: string
          emergency_contact: string | null
          emergency_contact_name: string | null
          emergency_contact_phone: string | null
          entry_category: string | null
          father_name: string | null
          full_name: string
          gender: string | null
          id: string
          medical_notes: string | null
          member_code: string
          national_id: string | null
          notes: string | null
          phone: string | null
          photo_url: string | null
          postal_code: string | null
          preferred_language: string | null
          signup_pending: boolean
          status: Database["public"]["Enums"]["customer_status"]
          swim_level: string | null
          tenant_id: string
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          admin_notes?: string | null
          archive_reason?: string | null
          archived_at?: string | null
          archived_by?: string | null
          auth_user_id?: string | null
          birth_date?: string | null
          city?: string | null
          created_at?: string
          emergency_contact?: string | null
          emergency_contact_name?: string | null
          emergency_contact_phone?: string | null
          entry_category?: string | null
          father_name?: string | null
          full_name: string
          gender?: string | null
          id?: string
          medical_notes?: string | null
          member_code?: string
          national_id?: string | null
          notes?: string | null
          phone?: string | null
          photo_url?: string | null
          postal_code?: string | null
          preferred_language?: string | null
          signup_pending?: boolean
          status?: Database["public"]["Enums"]["customer_status"]
          swim_level?: string | null
          tenant_id: string
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          address?: string | null
          admin_notes?: string | null
          archive_reason?: string | null
          archived_at?: string | null
          archived_by?: string | null
          auth_user_id?: string | null
          birth_date?: string | null
          city?: string | null
          created_at?: string
          emergency_contact?: string | null
          emergency_contact_name?: string | null
          emergency_contact_phone?: string | null
          entry_category?: string | null
          father_name?: string | null
          full_name?: string
          gender?: string | null
          id?: string
          medical_notes?: string | null
          member_code?: string
          national_id?: string | null
          notes?: string | null
          phone?: string | null
          photo_url?: string | null
          postal_code?: string | null
          preferred_language?: string | null
          signup_pending?: boolean
          status?: Database["public"]["Enums"]["customer_status"]
          swim_level?: string | null
          tenant_id?: string
          updated_at?: string
          user_id?: string | null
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
      desktop_command_receipts: {
        Row: {
          command_id: string
          command_type: string | null
          completed_at: string | null
          payload_hash: string
          result: Json | null
          tenant_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          command_id: string
          command_type?: string | null
          completed_at?: string | null
          payload_hash: string
          result?: Json | null
          tenant_id: string
          user_id?: string
        }
        Update: {
          command_id?: string
          command_type?: string | null
          completed_at?: string | null
          payload_hash?: string
          result?: Json | null
          tenant_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "desktop_command_receipts_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      desktop_upload_receipts: {
        Row: {
          completed_at: string
          payload_hash: string
          receipt_id: string
          tenant_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string
          payload_hash: string
          receipt_id: string
          tenant_id: string
          user_id?: string
        }
        Update: {
          completed_at?: string
          payload_hash?: string
          receipt_id?: string
          tenant_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "desktop_upload_receipts_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      document_renders: {
        Row: {
          created_at: string
          id: string
          kind: Database["public"]["Enums"]["document_kind"]
          rendered_by: string | null
          subject_id: string | null
          template_id: string | null
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          kind: Database["public"]["Enums"]["document_kind"]
          rendered_by?: string | null
          subject_id?: string | null
          template_id?: string | null
          tenant_id: string
        }
        Update: {
          created_at?: string
          id?: string
          kind?: Database["public"]["Enums"]["document_kind"]
          rendered_by?: string | null
          subject_id?: string | null
          template_id?: string | null
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "document_renders_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "document_templates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "document_renders_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      document_templates: {
        Row: {
          created_at: string
          created_by: string | null
          css: string
          description: string | null
          html: string
          id: string
          is_active: boolean
          is_default: boolean
          kind: Database["public"]["Enums"]["document_kind"]
          name: string
          paper: Database["public"]["Enums"]["document_paper"]
          source_global_id: string | null
          tenant_id: string | null
          updated_at: string
          version: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          css?: string
          description?: string | null
          html?: string
          id?: string
          is_active?: boolean
          is_default?: boolean
          kind: Database["public"]["Enums"]["document_kind"]
          name: string
          paper?: Database["public"]["Enums"]["document_paper"]
          source_global_id?: string | null
          tenant_id?: string | null
          updated_at?: string
          version?: number
        }
        Update: {
          created_at?: string
          created_by?: string | null
          css?: string
          description?: string | null
          html?: string
          id?: string
          is_active?: boolean
          is_default?: boolean
          kind?: Database["public"]["Enums"]["document_kind"]
          name?: string
          paper?: Database["public"]["Enums"]["document_paper"]
          source_global_id?: string | null
          tenant_id?: string | null
          updated_at?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "document_templates_source_global_id_fkey"
            columns: ["source_global_id"]
            isOneToOne: false
            referencedRelation: "document_templates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "document_templates_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      entry_fee_discounts: {
        Row: {
          active: boolean
          categories: string[]
          created_at: string
          days_of_week: number[]
          end_time: string
          ends_on: string | null
          id: string
          name: string
          percent_off: number
          start_time: string
          starts_on: string | null
          tenant_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          categories?: string[]
          created_at?: string
          days_of_week?: number[]
          end_time?: string
          ends_on?: string | null
          id?: string
          name: string
          percent_off: number
          start_time?: string
          starts_on?: string | null
          tenant_id: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          categories?: string[]
          created_at?: string
          days_of_week?: number[]
          end_time?: string
          ends_on?: string | null
          id?: string
          name?: string
          percent_off?: number
          start_time?: string
          starts_on?: string | null
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "entry_fee_discounts_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      entry_fees: {
        Row: {
          active: boolean
          category: string
          created_at: string
          id: string
          price: number
          tenant_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          category: string
          created_at?: string
          id?: string
          price?: number
          tenant_id: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          category?: string
          created_at?: string
          id?: string
          price?: number
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "entry_fees_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      equipment_rentals: {
        Row: {
          charge_id: string
          created_at: string
          id: string
          item_id: string
          operator_id: string
          qty: number
          returned_at: string | null
          tenant_id: string
          updated_at: string
          visit_id: string
        }
        ComputedFields: never
        Insert: {
          charge_id: string
          created_at?: string
          id?: string
          item_id: string
          operator_id: string
          qty: number
          returned_at?: string | null
          tenant_id: string
          updated_at?: string
          visit_id: string
        }
        Update: {
          charge_id?: string
          created_at?: string
          id?: string
          item_id?: string
          operator_id?: string
          qty?: number
          returned_at?: string | null
          tenant_id?: string
          updated_at?: string
          visit_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "equipment_rentals_charge_id_fkey"
            columns: ["charge_id"]
            isOneToOne: true
            referencedRelation: "visit_charges"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "equipment_rentals_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "rental_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "equipment_rentals_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "equipment_rentals_visit_id_fkey"
            columns: ["visit_id"]
            isOneToOne: false
            referencedRelation: "visits"
            referencedColumns: ["id"]
          },
        ]
      }
      expense_templates: {
        Row: {
          active: boolean
          category: Database["public"]["Enums"]["expense_category"]
          created_at: string
          created_by: string | null
          default_amount: number
          id: string
          last_run_at: string | null
          name: string
          next_run_at: string | null
          note: string | null
          payment_method: Database["public"]["Enums"]["expense_payment_method"]
          recurrence: string
          recurrence_day: number | null
          tenant_id: string
          updated_at: string
          vendor: string | null
          _advance_template_next_run: string | null
        }
        ComputedFields: "_advance_template_next_run"
        Insert: {
          active?: boolean
          category?: Database["public"]["Enums"]["expense_category"]
          created_at?: string
          created_by?: string | null
          default_amount?: number
          id?: string
          last_run_at?: string | null
          name: string
          next_run_at?: string | null
          note?: string | null
          payment_method?: Database["public"]["Enums"]["expense_payment_method"]
          recurrence?: string
          recurrence_day?: number | null
          tenant_id: string
          updated_at?: string
          vendor?: string | null
        }
        Update: {
          active?: boolean
          category?: Database["public"]["Enums"]["expense_category"]
          created_at?: string
          created_by?: string | null
          default_amount?: number
          id?: string
          last_run_at?: string | null
          name?: string
          next_run_at?: string | null
          note?: string | null
          payment_method?: Database["public"]["Enums"]["expense_payment_method"]
          recurrence?: string
          recurrence_day?: number | null
          tenant_id?: string
          updated_at?: string
          vendor?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "expense_templates_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "expense_templates_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      expenses: {
        Row: {
          amount: number
          attachments: NonNullable<Json>
          cashbox_session_id: string | null
          category: Database["public"]["Enums"]["expense_category"]
          created_at: string
          created_by: string | null
          id: string
          note: string | null
          paid_at: string
          payment_method: Database["public"]["Enums"]["expense_payment_method"]
          template_id: string | null
          tenant_id: string
          updated_at: string
          vendor: string | null
        }
        ComputedFields: never
        Insert: {
          amount: number
          attachments?: NonNullable<Json>
          cashbox_session_id?: string | null
          category?: Database["public"]["Enums"]["expense_category"]
          created_at?: string
          created_by?: string | null
          id?: string
          note?: string | null
          paid_at?: string
          payment_method?: Database["public"]["Enums"]["expense_payment_method"]
          template_id?: string | null
          tenant_id: string
          updated_at?: string
          vendor?: string | null
        }
        Update: {
          amount?: number
          attachments?: NonNullable<Json>
          cashbox_session_id?: string | null
          category?: Database["public"]["Enums"]["expense_category"]
          created_at?: string
          created_by?: string | null
          id?: string
          note?: string | null
          paid_at?: string
          payment_method?: Database["public"]["Enums"]["expense_payment_method"]
          template_id?: string | null
          tenant_id?: string
          updated_at?: string
          vendor?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "expenses_cashbox_session_id_fkey"
            columns: ["cashbox_session_id"]
            isOneToOne: false
            referencedRelation: "cashbox_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "expenses_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "expenses_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "expense_templates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "expenses_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      help_articles: {
        Row: {
          audience: string
          created_at: string
          draft: NonNullable<Json>
          id: string
          position: number
          published: Json | null
          published_at: string | null
          section_id: string
          slug: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          audience?: string
          created_at?: string
          draft?: NonNullable<Json>
          id?: string
          position?: number
          published?: Json | null
          published_at?: string | null
          section_id: string
          slug: string
          updated_at?: string
        }
        Update: {
          audience?: string
          created_at?: string
          draft?: NonNullable<Json>
          id?: string
          position?: number
          published?: Json | null
          published_at?: string | null
          section_id?: string
          slug?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "help_articles_section_id_fkey"
            columns: ["section_id"]
            isOneToOne: false
            referencedRelation: "help_sections"
            referencedColumns: ["id"]
          },
        ]
      }
      help_assistant_settings: {
        Row: {
          created_at: string
          enabled: boolean
          id: boolean
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          enabled?: boolean
          id?: boolean
          updated_at?: string
        }
        Update: {
          created_at?: string
          enabled?: boolean
          id?: boolean
          updated_at?: string
        }
        Relationships: []
      }
      help_chat_messages: {
        Row: {
          body: string
          conversation_id: string
          created_at: string
          error_code: string | null
          id: string
          privileged: boolean
          request_id: string | null
          role: string
          sources: NonNullable<Json>
          status: string
          turn: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          body?: string
          conversation_id: string
          created_at?: string
          error_code?: string | null
          id?: string
          privileged?: boolean
          request_id?: string | null
          role: string
          sources?: NonNullable<Json>
          status?: string
          turn: number
          updated_at?: string
        }
        Update: {
          body?: string
          conversation_id?: string
          created_at?: string
          error_code?: string | null
          id?: string
          privileged?: boolean
          request_id?: string | null
          role?: string
          sources?: NonNullable<Json>
          status?: string
          turn?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "help_chat_messages_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "help_conversations"
            referencedColumns: ["id"]
          },
        ]
      }
      help_chat_requests: {
        Row: {
          conversation_id: string
          created_at: string
          request_id: string
          turn: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          conversation_id: string
          created_at?: string
          request_id: string
          turn: number
          updated_at?: string
        }
        Update: {
          conversation_id?: string
          created_at?: string
          request_id?: string
          turn?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "help_chat_requests_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "help_conversations"
            referencedColumns: ["id"]
          },
        ]
      }
      help_chunks: {
        Row: {
          audience: string
          content: string
          created_at: string
          embedding: string
          id: string
          lang: string
          part: number
          path: string
          revision: string
          source_id: string
          source_kind: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          audience: string
          content: string
          created_at?: string
          embedding: string
          id?: string
          lang: string
          part: number
          path: string
          revision: string
          source_id: string
          source_kind: string
          title: string
          updated_at?: string
        }
        Update: {
          audience?: string
          content?: string
          created_at?: string
          embedding?: string
          id?: string
          lang?: string
          part?: number
          path?: string
          revision?: string
          source_id?: string
          source_kind?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      help_conversations: {
        Row: {
          active_request: string | null
          active_until: string | null
          created_at: string
          id: string
          lang: string
          next_turn: number
          owner_user_id: string | null
          title: string
          updated_at: string
          visitor_hash: string | null
        }
        ComputedFields: never
        Insert: {
          active_request?: string | null
          active_until?: string | null
          created_at?: string
          id?: string
          lang?: string
          next_turn?: number
          owner_user_id?: string | null
          title?: string
          updated_at?: string
          visitor_hash?: string | null
        }
        Update: {
          active_request?: string | null
          active_until?: string | null
          created_at?: string
          id?: string
          lang?: string
          next_turn?: number
          owner_user_id?: string | null
          title?: string
          updated_at?: string
          visitor_hash?: string | null
        }
        Relationships: []
      }
      help_faqs: {
        Row: {
          audience: string
          category: string
          created_at: string
          draft: NonNullable<Json>
          id: string
          position: number
          published: Json | null
          published_at: string | null
          slug: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          audience?: string
          category?: string
          created_at?: string
          draft?: NonNullable<Json>
          id?: string
          position?: number
          published?: Json | null
          published_at?: string | null
          slug: string
          updated_at?: string
        }
        Update: {
          audience?: string
          category?: string
          created_at?: string
          draft?: NonNullable<Json>
          id?: string
          position?: number
          published?: Json | null
          published_at?: string | null
          slug?: string
          updated_at?: string
        }
        Relationships: []
      }
      help_imports: {
        Row: {
          created_at: string
          doc: string
          id: number
          lang: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          doc: string
          id?: never
          lang: string
        }
        Update: {
          created_at?: string
          doc?: string
          id?: never
          lang?: string
        }
        Relationships: []
      }
      help_sections: {
        Row: {
          audience: string
          created_at: string
          description: NonNullable<Json>
          icon: string
          id: string
          is_published: boolean
          position: number
          slug: string
          title: NonNullable<Json>
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          audience?: string
          created_at?: string
          description?: NonNullable<Json>
          icon?: string
          id?: string
          is_published?: boolean
          position?: number
          slug: string
          title?: NonNullable<Json>
          updated_at?: string
        }
        Update: {
          audience?: string
          created_at?: string
          description?: NonNullable<Json>
          icon?: string
          id?: string
          is_published?: boolean
          position?: number
          slug?: string
          title?: NonNullable<Json>
          updated_at?: string
        }
        Relationships: []
      }
      hr_settings: {
        Row: {
          absence_fixed: number
          absence_mode: string
          annual_leave_days: number
          created_at: string
          early_per_minute: number
          grace_minutes: number
          late_per_minute: number
          opening_hours: NonNullable<Json>
          overtime_per_hour: number
          sick_leave_days: number
          tenant_id: string
          timezone: string
          updated_at: string
          working_days_per_month: number
        }
        ComputedFields: never
        Insert: {
          absence_fixed?: number
          absence_mode?: string
          annual_leave_days?: number
          created_at?: string
          early_per_minute?: number
          grace_minutes?: number
          late_per_minute?: number
          opening_hours?: NonNullable<Json>
          overtime_per_hour?: number
          sick_leave_days?: number
          tenant_id: string
          timezone?: string
          updated_at?: string
          working_days_per_month?: number
        }
        Update: {
          absence_fixed?: number
          absence_mode?: string
          annual_leave_days?: number
          created_at?: string
          early_per_minute?: number
          grace_minutes?: number
          late_per_minute?: number
          opening_hours?: NonNullable<Json>
          overtime_per_hour?: number
          sick_leave_days?: number
          tenant_id?: string
          timezone?: string
          updated_at?: string
          working_days_per_month?: number
        }
        Relationships: [
          {
            foreignKeyName: "hr_settings_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: true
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
        ComputedFields: never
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
      landing_content: {
        Row: {
          created_at: string
          draft: NonNullable<Json>
          id: number
          published: NonNullable<Json>
          published_at: string | null
          published_by: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          draft?: NonNullable<Json>
          id?: number
          published?: NonNullable<Json>
          published_at?: string | null
          published_by?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          draft?: NonNullable<Json>
          id?: number
          published?: NonNullable<Json>
          published_at?: string | null
          published_by?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      leave_requests: {
        Row: {
          created_at: string
          ends_on: string
          id: string
          leave_type: string
          reason: string | null
          review_note: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          starts_on: string
          status: string
          tenant_id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          ends_on: string
          id?: string
          leave_type?: string
          reason?: string | null
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          starts_on: string
          status?: string
          tenant_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          ends_on?: string
          id?: string
          leave_type?: string
          reason?: string | null
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          starts_on?: string
          status?: string
          tenant_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "leave_requests_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "leave_requests_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      locker_rentals: {
        Row: {
          created_at: string
          created_by: string | null
          customer_id: string
          ends_on: string
          id: string
          locker_id: string
          notes: string | null
          paid_at: string | null
          payment_method: Database["public"]["Enums"]["payment_method"] | null
          payment_status: string
          price: number
          settled_sale_id: string | null
          starts_on: string
          status: string
          tenant_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          customer_id: string
          ends_on: string
          id?: string
          locker_id: string
          notes?: string | null
          paid_at?: string | null
          payment_method?: Database["public"]["Enums"]["payment_method"] | null
          payment_status?: string
          price: number
          settled_sale_id?: string | null
          starts_on: string
          status?: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          customer_id?: string
          ends_on?: string
          id?: string
          locker_id?: string
          notes?: string | null
          paid_at?: string | null
          payment_method?: Database["public"]["Enums"]["payment_method"] | null
          payment_status?: string
          price?: number
          settled_sale_id?: string | null
          starts_on?: string
          status?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "locker_rentals_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "locker_rentals_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "locker_rentals_locker_id_fkey"
            columns: ["locker_id"]
            isOneToOne: false
            referencedRelation: "lockers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "locker_rentals_settled_sale_id_fkey"
            columns: ["settled_sale_id"]
            isOneToOne: false
            referencedRelation: "sales"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "locker_rentals_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      lockers: {
        Row: {
          code: string
          created_at: string
          id: string
          notes: string | null
          status: Database["public"]["Enums"]["locker_status"]
          tenant_id: string
          updated_at: string
          zone: Database["public"]["Enums"]["locker_zone"]
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          id?: string
          notes?: string | null
          status?: Database["public"]["Enums"]["locker_status"]
          tenant_id: string
          updated_at?: string
          zone?: Database["public"]["Enums"]["locker_zone"]
        }
        Update: {
          code?: string
          created_at?: string
          id?: string
          notes?: string | null
          status?: Database["public"]["Enums"]["locker_status"]
          tenant_id?: string
          updated_at?: string
          zone?: Database["public"]["Enums"]["locker_zone"]
        }
        Relationships: [
          {
            foreignKeyName: "lockers_tenant_id_fkey"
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
        ComputedFields: never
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
            foreignKeyName: "memberships_sold_by_fkey"
            columns: ["sold_by"]
            isOneToOne: false
            referencedRelation: "profiles"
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
      money_accounts: {
        Row: {
          account_number: string | null
          archived: boolean
          created_at: string
          created_by: string | null
          id: string
          is_default_bank: boolean
          is_default_cash: boolean
          is_pos_drawer: boolean
          kind: string
          name: string
          tenant_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          account_number?: string | null
          archived?: boolean
          created_at?: string
          created_by?: string | null
          id?: string
          is_default_bank?: boolean
          is_default_cash?: boolean
          is_pos_drawer?: boolean
          kind: string
          name: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          account_number?: string | null
          archived?: boolean
          created_at?: string
          created_by?: string | null
          id?: string
          is_default_bank?: boolean
          is_default_cash?: boolean
          is_pos_drawer?: boolean
          kind?: string
          name?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "money_accounts_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      money_movements: {
        Row: {
          account_id: string
          amount: number
          created_at: string
          created_by: string | null
          id: string
          kind: string
          note: string | null
          occurred_on: string
          ref_id: string | null
          request_id: string | null
          reversal_of: string | null
          reversed_at: string | null
          tenant_id: string
          transfer_group: string | null
        }
        ComputedFields: never
        Insert: {
          account_id: string
          amount: number
          created_at?: string
          created_by?: string | null
          id?: string
          kind: string
          note?: string | null
          occurred_on?: string
          ref_id?: string | null
          request_id?: string | null
          reversal_of?: string | null
          reversed_at?: string | null
          tenant_id: string
          transfer_group?: string | null
        }
        Update: {
          account_id?: string
          amount?: number
          created_at?: string
          created_by?: string | null
          id?: string
          kind?: string
          note?: string | null
          occurred_on?: string
          ref_id?: string | null
          request_id?: string | null
          reversal_of?: string | null
          reversed_at?: string | null
          tenant_id?: string
          transfer_group?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "money_movements_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "money_accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "money_movements_reversal_of_fkey"
            columns: ["reversal_of"]
            isOneToOne: false
            referencedRelation: "money_movements"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "money_movements_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      notification_preferences: {
        Row: {
          channel: string
          enabled: boolean
          kind: Database["public"]["Enums"]["system_notification_kind"]
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          channel: string
          enabled?: boolean
          kind: Database["public"]["Enums"]["system_notification_kind"]
          updated_at?: string
          user_id: string
        }
        Update: {
          channel?: string
          enabled?: boolean
          kind?: Database["public"]["Enums"]["system_notification_kind"]
          updated_at?: string
          user_id?: string
        }
        Relationships: []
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
        ComputedFields: never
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
      partner_distribution_shares: {
        Row: {
          amount: number
          created_at: string
          distribution_id: string
          id: string
          partner_id: string
          partner_name: string
          share_percentage: number
          tenant_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          distribution_id: string
          id?: string
          partner_id: string
          partner_name: string
          share_percentage: number
          tenant_id: string
          updated_at?: string
        }
        Update: {
          amount?: number
          created_at?: string
          distribution_id?: string
          id?: string
          partner_id?: string
          partner_name?: string
          share_percentage?: number
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "partner_distribution_shares_distribution_id_fkey"
            columns: ["distribution_id"]
            isOneToOne: false
            referencedRelation: "partner_distributions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "partner_distribution_shares_partner_id_fkey"
            columns: ["partner_id"]
            isOneToOne: false
            referencedRelation: "tenant_partners"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "partner_distribution_shares_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      partner_distributions: {
        Row: {
          closing_retained: number
          created_at: string
          declared_by: string
          distributed: number
          expenses: number
          id: string
          net_profit: number
          notes: string | null
          opening_retained: number
          period_end: string
          period_kind: string
          period_start: string
          provision: number
          request_id: string
          reserve_percent: number
          revenue: number
          tenant_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          closing_retained: number
          created_at?: string
          declared_by: string
          distributed: number
          expenses: number
          id?: string
          net_profit: number
          notes?: string | null
          opening_retained: number
          period_end: string
          period_kind?: string
          period_start: string
          provision?: number
          request_id: string
          reserve_percent: number
          revenue: number
          tenant_id: string
          updated_at?: string
        }
        Update: {
          closing_retained?: number
          created_at?: string
          declared_by?: string
          distributed?: number
          expenses?: number
          id?: string
          net_profit?: number
          notes?: string | null
          opening_retained?: number
          period_end?: string
          period_kind?: string
          period_start?: string
          provision?: number
          request_id?: string
          reserve_percent?: number
          revenue?: number
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "partner_distributions_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      partner_payouts: {
        Row: {
          account_id: string | null
          amount: number
          created_at: string
          id: string
          notes: string | null
          paid_at: string
          paid_by: string
          partner_id: string
          payment_method: string
          reference: string | null
          request_id: string
          reversal_reason: string | null
          reversed_at: string | null
          reversed_by: string | null
          tenant_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          account_id?: string | null
          amount: number
          created_at?: string
          id?: string
          notes?: string | null
          paid_at?: string
          paid_by: string
          partner_id: string
          payment_method: string
          reference?: string | null
          request_id: string
          reversal_reason?: string | null
          reversed_at?: string | null
          reversed_by?: string | null
          tenant_id: string
          updated_at?: string
        }
        Update: {
          account_id?: string | null
          amount?: number
          created_at?: string
          id?: string
          notes?: string | null
          paid_at?: string
          paid_by?: string
          partner_id?: string
          payment_method?: string
          reference?: string | null
          request_id?: string
          reversal_reason?: string | null
          reversed_at?: string | null
          reversed_by?: string | null
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "partner_payouts_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "money_accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "partner_payouts_partner_id_fkey"
            columns: ["partner_id"]
            isOneToOne: false
            referencedRelation: "tenant_partners"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "partner_payouts_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      payslips: {
        Row: {
          absence_deduction: number
          adjustment: number
          adjustment_note: string | null
          allowances: number
          base_salary: number
          created_at: string
          details: NonNullable<Json>
          early_deduction: number
          expense_id: string | null
          finalized_by: string | null
          id: string
          late_deduction: number
          month: number
          net_pay: number
          overtime_pay: number
          paid_at: string | null
          status: string
          tenant_id: string
          unpaid_leave_deduction: number
          updated_at: string
          user_id: string
          year: number
        }
        ComputedFields: never
        Insert: {
          absence_deduction?: number
          adjustment?: number
          adjustment_note?: string | null
          allowances?: number
          base_salary?: number
          created_at?: string
          details?: NonNullable<Json>
          early_deduction?: number
          expense_id?: string | null
          finalized_by?: string | null
          id?: string
          late_deduction?: number
          month: number
          net_pay?: number
          overtime_pay?: number
          paid_at?: string | null
          status?: string
          tenant_id: string
          unpaid_leave_deduction?: number
          updated_at?: string
          user_id: string
          year: number
        }
        Update: {
          absence_deduction?: number
          adjustment?: number
          adjustment_note?: string | null
          allowances?: number
          base_salary?: number
          created_at?: string
          details?: NonNullable<Json>
          early_deduction?: number
          expense_id?: string | null
          finalized_by?: string | null
          id?: string
          late_deduction?: number
          month?: number
          net_pay?: number
          overtime_pay?: number
          paid_at?: string | null
          status?: string
          tenant_id?: string
          unpaid_leave_deduction?: number
          updated_at?: string
          user_id?: string
          year?: number
        }
        Relationships: [
          {
            foreignKeyName: "payslips_expense_id_fkey"
            columns: ["expense_id"]
            isOneToOne: false
            referencedRelation: "expenses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payslips_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payslips_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      plan_coupons: {
        Row: {
          active: boolean
          amount_off: number | null
          applies_to_plans: string[]
          code: string
          created_at: string
          created_by: string | null
          expires_at: string | null
          id: string
          max_redemptions: number | null
          note: string | null
          percent_off: number | null
          redeemed_count: number
          starts_at: string | null
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          amount_off?: number | null
          applies_to_plans?: string[]
          code: string
          created_at?: string
          created_by?: string | null
          expires_at?: string | null
          id?: string
          max_redemptions?: number | null
          note?: string | null
          percent_off?: number | null
          redeemed_count?: number
          starts_at?: string | null
        }
        Update: {
          active?: boolean
          amount_off?: number | null
          applies_to_plans?: string[]
          code?: string
          created_at?: string
          created_by?: string | null
          expires_at?: string | null
          id?: string
          max_redemptions?: number | null
          note?: string | null
          percent_off?: number | null
          redeemed_count?: number
          starts_at?: string | null
        }
        Relationships: []
      }
      plans: {
        Row: {
          annual_free_months: number
          archived_at: string | null
          code: string
          created_at: string
          customer_cap: number | null
          features: NonNullable<Json>
          id: string
          is_default: boolean
          monthly_fee: number
          name: string
          staff_cap: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          annual_free_months?: number
          archived_at?: string | null
          code: string
          created_at?: string
          customer_cap?: number | null
          features?: NonNullable<Json>
          id?: string
          is_default?: boolean
          monthly_fee?: number
          name: string
          staff_cap?: number | null
          updated_at?: string
        }
        Update: {
          annual_free_months?: number
          archived_at?: string | null
          code?: string
          created_at?: string
          customer_cap?: number | null
          features?: NonNullable<Json>
          id?: string
          is_default?: boolean
          monthly_fee?: number
          name?: string
          staff_cap?: number | null
          updated_at?: string
        }
        Relationships: []
      }
      platform_settings: {
        Row: {
          allow_customer_portal: boolean
          brand_name: string | null
          brand_short_name: string | null
          favicon_url: string | null
          id: number
          logo_dark_url: string | null
          logo_url: string | null
          maintenance_eta: string | null
          maintenance_message: string | null
          maintenance_on: boolean
          maintenance_tenant_ids: string[]
          maintenance_title: string | null
          og_image_url: string | null
          primary_color: string | null
          support_email: string | null
          support_phone: string | null
          trial_after: string
          trial_days: number
          trial_enabled: boolean
          trial_plan_id: string | null
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          allow_customer_portal?: boolean
          brand_name?: string | null
          brand_short_name?: string | null
          favicon_url?: string | null
          id?: number
          logo_dark_url?: string | null
          logo_url?: string | null
          maintenance_eta?: string | null
          maintenance_message?: string | null
          maintenance_on?: boolean
          maintenance_tenant_ids?: string[]
          maintenance_title?: string | null
          og_image_url?: string | null
          primary_color?: string | null
          support_email?: string | null
          support_phone?: string | null
          trial_after?: string
          trial_days?: number
          trial_enabled?: boolean
          trial_plan_id?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          allow_customer_portal?: boolean
          brand_name?: string | null
          brand_short_name?: string | null
          favicon_url?: string | null
          id?: number
          logo_dark_url?: string | null
          logo_url?: string | null
          maintenance_eta?: string | null
          maintenance_message?: string | null
          maintenance_on?: boolean
          maintenance_tenant_ids?: string[]
          maintenance_title?: string | null
          og_image_url?: string | null
          primary_color?: string | null
          support_email?: string | null
          support_phone?: string | null
          trial_after?: string
          trial_days?: number
          trial_enabled?: boolean
          trial_plan_id?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "platform_settings_trial_plan_id_fkey"
            columns: ["trial_plan_id"]
            isOneToOne: false
            referencedRelation: "plans"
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
        ComputedFields: never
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
      products: {
        Row: {
          active: boolean
          avg_cost: number | null
          category: Database["public"]["Enums"]["product_category"]
          cost: number | null
          created_at: string
          id: string
          image_url: string | null
          low_stock_threshold: number | null
          name: string
          price: number
          rental_only: boolean
          reorder_point: number | null
          reorder_qty: number | null
          sku: string | null
          stock_qty: number | null
          tenant_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          avg_cost?: number | null
          category?: Database["public"]["Enums"]["product_category"]
          cost?: number | null
          created_at?: string
          id?: string
          image_url?: string | null
          low_stock_threshold?: number | null
          name: string
          price?: number
          rental_only?: boolean
          reorder_point?: number | null
          reorder_qty?: number | null
          sku?: string | null
          stock_qty?: number | null
          tenant_id: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          avg_cost?: number | null
          category?: Database["public"]["Enums"]["product_category"]
          cost?: number | null
          created_at?: string
          id?: string
          image_url?: string | null
          low_stock_threshold?: number | null
          name?: string
          price?: number
          rental_only?: boolean
          reorder_point?: number | null
          reorder_qty?: number | null
          sku?: string | null
          stock_qty?: number | null
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "products_tenant_id_fkey"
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
          address: string | null
          admin_notes: string | null
          avatar_url: string | null
          city: string | null
          created_at: string
          dob: string | null
          emergency_contact_name: string | null
          emergency_contact_phone: string | null
          full_name: string | null
          gender: string | null
          id: string
          locale: string
          medical_notes: string | null
          phone: string | null
          postal_code: string | null
          preferred_language: string | null
          swim_level: string | null
          tenant_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          address?: string | null
          admin_notes?: string | null
          avatar_url?: string | null
          city?: string | null
          created_at?: string
          dob?: string | null
          emergency_contact_name?: string | null
          emergency_contact_phone?: string | null
          full_name?: string | null
          gender?: string | null
          id: string
          locale?: string
          medical_notes?: string | null
          phone?: string | null
          postal_code?: string | null
          preferred_language?: string | null
          swim_level?: string | null
          tenant_id?: string | null
          updated_at?: string
        }
        Update: {
          active?: boolean
          address?: string | null
          admin_notes?: string | null
          avatar_url?: string | null
          city?: string | null
          created_at?: string
          dob?: string | null
          emergency_contact_name?: string | null
          emergency_contact_phone?: string | null
          full_name?: string | null
          gender?: string | null
          id?: string
          locale?: string
          medical_notes?: string | null
          phone?: string | null
          postal_code?: string | null
          preferred_language?: string | null
          swim_level?: string | null
          tenant_id?: string | null
          updated_at?: string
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
      push_subscriptions: {
        Row: {
          auth: string
          created_at: string
          endpoint: string
          id: string
          p256dh: string
          user_agent: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          auth: string
          created_at?: string
          endpoint: string
          id?: string
          p256dh: string
          user_agent?: string | null
          user_id: string
        }
        Update: {
          auth?: string
          created_at?: string
          endpoint?: string
          id?: string
          p256dh?: string
          user_agent?: string | null
          user_id?: string
        }
        Relationships: []
      }
      rental_items: {
        Row: {
          active: boolean
          created_at: string
          deleted_at: string | null
          id: string
          name: string
          price: number
          product_id: string
          tenant_id: string
          total_qty: number
          updated_at: string
          used_qty: number
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          deleted_at?: string | null
          id?: string
          name: string
          price: number
          product_id: string
          tenant_id: string
          total_qty: number
          updated_at?: string
          used_qty?: number
        }
        Update: {
          active?: boolean
          created_at?: string
          deleted_at?: string | null
          id?: string
          name?: string
          price?: number
          product_id?: string
          tenant_id?: string
          total_qty?: number
          updated_at?: string
          used_qty?: number
        }
        Relationships: [
          {
            foreignKeyName: "rental_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: true
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rental_items_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      reservations: {
        Row: {
          checked_in_visit_id: string | null
          created_at: string
          created_by: string | null
          customer_id: string
          id: string
          session_slot_id: string
          source: Database["public"]["Enums"]["reservation_source"]
          status: Database["public"]["Enums"]["reservation_status"]
          tenant_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          checked_in_visit_id?: string | null
          created_at?: string
          created_by?: string | null
          customer_id: string
          id?: string
          session_slot_id: string
          source?: Database["public"]["Enums"]["reservation_source"]
          status?: Database["public"]["Enums"]["reservation_status"]
          tenant_id: string
          updated_at?: string
        }
        Update: {
          checked_in_visit_id?: string | null
          created_at?: string
          created_by?: string | null
          customer_id?: string
          id?: string
          session_slot_id?: string
          source?: Database["public"]["Enums"]["reservation_source"]
          status?: Database["public"]["Enums"]["reservation_status"]
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "reservations_checked_in_visit_id_fkey"
            columns: ["checked_in_visit_id"]
            isOneToOne: false
            referencedRelation: "visits"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reservations_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reservations_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reservations_session_slot_id_fkey"
            columns: ["session_slot_id"]
            isOneToOne: false
            referencedRelation: "session_slots"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reservations_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      sale_items: {
        Row: {
          created_at: string
          id: string
          kind: Database["public"]["Enums"]["sale_item_kind"]
          line_total: number
          membership_id: string | null
          package_id: string | null
          product_id: string | null
          qty: number
          sale_id: string
          tenant_id: string
          unit_price: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          kind: Database["public"]["Enums"]["sale_item_kind"]
          line_total?: number
          membership_id?: string | null
          package_id?: string | null
          product_id?: string | null
          qty?: number
          sale_id: string
          tenant_id: string
          unit_price?: number
        }
        Update: {
          created_at?: string
          id?: string
          kind?: Database["public"]["Enums"]["sale_item_kind"]
          line_total?: number
          membership_id?: string | null
          package_id?: string | null
          product_id?: string | null
          qty?: number
          sale_id?: string
          tenant_id?: string
          unit_price?: number
        }
        Relationships: [
          {
            foreignKeyName: "sale_items_membership_id_fkey"
            columns: ["membership_id"]
            isOneToOne: false
            referencedRelation: "memberships"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sale_items_package_id_fkey"
            columns: ["package_id"]
            isOneToOne: false
            referencedRelation: "packages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sale_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sale_items_sale_id_fkey"
            columns: ["sale_id"]
            isOneToOne: false
            referencedRelation: "sales"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sale_items_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      sales: {
        Row: {
          cashbox_session_id: string | null
          created_at: string
          customer_id: string | null
          discount: number
          id: string
          notes: string | null
          operator_id: string
          payment_method: Database["public"]["Enums"]["payment_method"]
          status: Database["public"]["Enums"]["sale_status"]
          subtotal: number
          tenant_id: string
          total: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          cashbox_session_id?: string | null
          created_at?: string
          customer_id?: string | null
          discount?: number
          id?: string
          notes?: string | null
          operator_id: string
          payment_method?: Database["public"]["Enums"]["payment_method"]
          status?: Database["public"]["Enums"]["sale_status"]
          subtotal?: number
          tenant_id: string
          total?: number
          updated_at?: string
        }
        Update: {
          cashbox_session_id?: string | null
          created_at?: string
          customer_id?: string | null
          discount?: number
          id?: string
          notes?: string | null
          operator_id?: string
          payment_method?: Database["public"]["Enums"]["payment_method"]
          status?: Database["public"]["Enums"]["sale_status"]
          subtotal?: number
          tenant_id?: string
          total?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "sales_cashbox_session_id_fkey"
            columns: ["cashbox_session_id"]
            isOneToOne: false
            referencedRelation: "cashbox_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sales_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sales_operator_id_fkey"
            columns: ["operator_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sales_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      session_slots: {
        Row: {
          capacity: number
          color: string | null
          created_at: string
          created_by: string | null
          ends_at: string
          gender_restriction: Database["public"]["Enums"]["session_gender"]
          id: string
          name: string
          notes: string | null
          price_override: number | null
          starts_at: string
          status: Database["public"]["Enums"]["session_slot_status"]
          tenant_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          capacity?: number
          color?: string | null
          created_at?: string
          created_by?: string | null
          ends_at: string
          gender_restriction?: Database["public"]["Enums"]["session_gender"]
          id?: string
          name: string
          notes?: string | null
          price_override?: number | null
          starts_at: string
          status?: Database["public"]["Enums"]["session_slot_status"]
          tenant_id: string
          updated_at?: string
        }
        Update: {
          capacity?: number
          color?: string | null
          created_at?: string
          created_by?: string | null
          ends_at?: string
          gender_restriction?: Database["public"]["Enums"]["session_gender"]
          id?: string
          name?: string
          notes?: string | null
          price_override?: number | null
          starts_at?: string
          status?: Database["public"]["Enums"]["session_slot_status"]
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "session_slots_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "session_slots_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      shift_assignments: {
        Row: {
          created_at: string
          employee_id: string | null
          id: string
          template_id: string
          tenant_id: string
          updated_at: string
          user_id: string | null
          work_date: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          employee_id?: string | null
          id?: string
          template_id: string
          tenant_id: string
          updated_at?: string
          user_id?: string | null
          work_date: string
        }
        Update: {
          created_at?: string
          employee_id?: string | null
          id?: string
          template_id?: string
          tenant_id?: string
          updated_at?: string
          user_id?: string | null
          work_date?: string
        }
        Relationships: [
          {
            foreignKeyName: "shift_assignments_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "staff_employees"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shift_assignments_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "shift_templates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shift_assignments_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shift_assignments_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      shift_templates: {
        Row: {
          active: boolean
          break_minutes: number
          color: string
          created_at: string
          end_time: string
          id: string
          name: string
          start_time: string
          tenant_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          break_minutes?: number
          color?: string
          created_at?: string
          end_time: string
          id?: string
          name: string
          start_time: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          break_minutes?: number
          color?: string
          created_at?: string
          end_time?: string
          id?: string
          name?: string
          start_time?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "shift_templates_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      staff_attendance_events: {
        Row: {
          created_at: string
          created_by: string | null
          device_id: string
          device_recorded_at: string
          employee_id: string
          event_type: string
          id: string
          review_status: string
          reviewed_at: string | null
          reviewed_by: string | null
          server_received_at: string
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          device_id: string
          device_recorded_at: string
          employee_id: string
          event_type: string
          id: string
          review_status?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          server_received_at?: string
          tenant_id: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          device_id?: string
          device_recorded_at?: string
          employee_id?: string
          event_type?: string
          id?: string
          review_status?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          server_received_at?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "staff_attendance_events_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "staff_employees"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "staff_attendance_events_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      staff_employee_payslips: {
        Row: {
          absence_deduction: number
          adjustment: number
          adjustment_note: string | null
          allowances: number
          base_salary: number
          created_at: string
          details: NonNullable<Json>
          early_deduction: number
          employee_id: string
          expense_id: string | null
          finalized_by: string | null
          id: string
          late_deduction: number
          month: number
          net_pay: number
          overtime_pay: number
          paid_at: string | null
          status: string
          tenant_id: string
          unpaid_leave_deduction: number
          updated_at: string
          year: number
        }
        ComputedFields: never
        Insert: {
          absence_deduction?: number
          adjustment?: number
          adjustment_note?: string | null
          allowances?: number
          base_salary?: number
          created_at?: string
          details?: NonNullable<Json>
          early_deduction?: number
          employee_id: string
          expense_id?: string | null
          finalized_by?: string | null
          id?: string
          late_deduction?: number
          month: number
          net_pay?: number
          overtime_pay?: number
          paid_at?: string | null
          status?: string
          tenant_id: string
          unpaid_leave_deduction?: number
          updated_at?: string
          year: number
        }
        Update: {
          absence_deduction?: number
          adjustment?: number
          adjustment_note?: string | null
          allowances?: number
          base_salary?: number
          created_at?: string
          details?: NonNullable<Json>
          early_deduction?: number
          employee_id?: string
          expense_id?: string | null
          finalized_by?: string | null
          id?: string
          late_deduction?: number
          month?: number
          net_pay?: number
          overtime_pay?: number
          paid_at?: string | null
          status?: string
          tenant_id?: string
          unpaid_leave_deduction?: number
          updated_at?: string
          year?: number
        }
        Relationships: [
          {
            foreignKeyName: "staff_employee_payslips_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "staff_employees"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "staff_employee_payslips_expense_id_fkey"
            columns: ["expense_id"]
            isOneToOne: false
            referencedRelation: "expenses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "staff_employee_payslips_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      staff_employee_salaries: {
        Row: {
          allowances: number
          base_salary: number
          created_at: string
          employee_id: string
          tenant_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          allowances?: number
          base_salary?: number
          created_at?: string
          employee_id: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          allowances?: number
          base_salary?: number
          created_at?: string
          employee_id?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "staff_employee_salaries_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "staff_employees"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "staff_employee_salaries_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      staff_employees: {
        Row: {
          active: boolean
          created_at: string
          created_by: string | null
          department: string | null
          employee_number: string | null
          full_name: string
          id: string
          job_title: string | null
          tenant_id: string
          updated_at: string
          version: number
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          created_by?: string | null
          department?: string | null
          employee_number?: string | null
          full_name: string
          id: string
          job_title?: string | null
          tenant_id: string
          updated_at?: string
          version?: number
        }
        Update: {
          active?: boolean
          created_at?: string
          created_by?: string | null
          department?: string | null
          employee_number?: string | null
          full_name?: string
          id?: string
          job_title?: string | null
          tenant_id?: string
          updated_at?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "staff_employees_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      staff_salaries: {
        Row: {
          allowances: number
          base_salary: number
          created_at: string
          tenant_id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          allowances?: number
          base_salary?: number
          created_at?: string
          tenant_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          allowances?: number
          base_salary?: number
          created_at?: string
          tenant_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "staff_salaries_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "staff_salaries_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      stock_movements: {
        Row: {
          balance_after: number | null
          created_at: string
          created_by: string | null
          id: string
          kind: Database["public"]["Enums"]["stock_movement_kind"]
          note: string | null
          product_id: string
          qty: number
          reason: string | null
          reference: string | null
          sale_id: string | null
          supplier_id: string | null
          tenant_id: string
          unit_cost: number | null
        }
        ComputedFields: never
        Insert: {
          balance_after?: number | null
          created_at?: string
          created_by?: string | null
          id?: string
          kind: Database["public"]["Enums"]["stock_movement_kind"]
          note?: string | null
          product_id: string
          qty: number
          reason?: string | null
          reference?: string | null
          sale_id?: string | null
          supplier_id?: string | null
          tenant_id: string
          unit_cost?: number | null
        }
        Update: {
          balance_after?: number | null
          created_at?: string
          created_by?: string | null
          id?: string
          kind?: Database["public"]["Enums"]["stock_movement_kind"]
          note?: string | null
          product_id?: string
          qty?: number
          reason?: string | null
          reference?: string | null
          sale_id?: string | null
          supplier_id?: string | null
          tenant_id?: string
          unit_cost?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "stock_movements_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_movements_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_movements_sale_id_fkey"
            columns: ["sale_id"]
            isOneToOne: false
            referencedRelation: "sales"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_movements_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_movements_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      super_admin_actions: {
        Row: {
          action: string
          actor_id: string
          created_at: string
          details: NonNullable<Json>
          id: string
          reason: string
          tenant_id: string | null
          tenant_name: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id: string
          created_at?: string
          details?: NonNullable<Json>
          id?: string
          reason: string
          tenant_id?: string | null
          tenant_name: string
        }
        Update: {
          action?: string
          actor_id?: string
          created_at?: string
          details?: NonNullable<Json>
          id?: string
          reason?: string
          tenant_id?: string | null
          tenant_name?: string
        }
        Relationships: []
      }
      super_admin_impersonations: {
        Row: {
          created_at: string
          tenant_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          tenant_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          tenant_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "super_admin_impersonations_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      super_broadcasts: {
        Row: {
          audience: Database["public"]["Enums"]["super_broadcast_audience"]
          audience_filter: NonNullable<Json>
          body: string | null
          channels: string[]
          created_at: string
          id: string
          pin_as_announcement: boolean
          sent_by: string | null
          stats: NonNullable<Json>
          title: string
        }
        ComputedFields: never
        Insert: {
          audience?: Database["public"]["Enums"]["super_broadcast_audience"]
          audience_filter?: NonNullable<Json>
          body?: string | null
          channels?: string[]
          created_at?: string
          id?: string
          pin_as_announcement?: boolean
          sent_by?: string | null
          stats?: NonNullable<Json>
          title: string
        }
        Update: {
          audience?: Database["public"]["Enums"]["super_broadcast_audience"]
          audience_filter?: NonNullable<Json>
          body?: string | null
          channels?: string[]
          created_at?: string
          id?: string
          pin_as_announcement?: boolean
          sent_by?: string | null
          stats?: NonNullable<Json>
          title?: string
        }
        Relationships: []
      }
      supplier_payments: {
        Row: {
          account_id: string | null
          amount: number
          created_at: string
          created_by: string | null
          id: string
          note: string | null
          paid_on: string
          payment_method: string
          purchase_id: string | null
          request_id: string | null
          supplier_id: string
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          account_id?: string | null
          amount: number
          created_at?: string
          created_by?: string | null
          id?: string
          note?: string | null
          paid_on?: string
          payment_method?: string
          purchase_id?: string | null
          request_id?: string | null
          supplier_id: string
          tenant_id: string
        }
        Update: {
          account_id?: string | null
          amount?: number
          created_at?: string
          created_by?: string | null
          id?: string
          note?: string | null
          paid_on?: string
          payment_method?: string
          purchase_id?: string | null
          request_id?: string | null
          supplier_id?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "supplier_payments_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "money_accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supplier_payments_purchase_id_fkey"
            columns: ["purchase_id"]
            isOneToOne: false
            referencedRelation: "supplier_purchases"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supplier_payments_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supplier_payments_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      supplier_purchase_items: {
        Row: {
          created_at: string
          id: string
          line_total: number
          product_id: string
          purchase_id: string
          qty: number
          tenant_id: string
          unit_cost: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          line_total: number
          product_id: string
          purchase_id: string
          qty: number
          tenant_id: string
          unit_cost: number
        }
        Update: {
          created_at?: string
          id?: string
          line_total?: number
          product_id?: string
          purchase_id?: string
          qty?: number
          tenant_id?: string
          unit_cost?: number
        }
        Relationships: [
          {
            foreignKeyName: "supplier_purchase_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supplier_purchase_items_purchase_id_fkey"
            columns: ["purchase_id"]
            isOneToOne: false
            referencedRelation: "supplier_purchases"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supplier_purchase_items_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      supplier_purchases: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          note: string | null
          purchased_on: string
          reference: string | null
          request_id: string | null
          supplier_id: string
          tenant_id: string
          total: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          note?: string | null
          purchased_on?: string
          reference?: string | null
          request_id?: string | null
          supplier_id: string
          tenant_id: string
          total?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          note?: string | null
          purchased_on?: string
          reference?: string | null
          request_id?: string | null
          supplier_id?: string
          tenant_id?: string
          total?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "supplier_purchases_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supplier_purchases_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      suppliers: {
        Row: {
          active: boolean
          address: string | null
          contact_name: string | null
          created_at: string
          email: string | null
          id: string
          name: string
          notes: string | null
          phone: string | null
          tenant_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          address?: string | null
          contact_name?: string | null
          created_at?: string
          email?: string | null
          id?: string
          name: string
          notes?: string | null
          phone?: string | null
          tenant_id: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          address?: string | null
          contact_name?: string | null
          created_at?: string
          email?: string | null
          id?: string
          name?: string
          notes?: string | null
          phone?: string | null
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "suppliers_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      support_messages: {
        Row: {
          attachment_name: string | null
          attachment_size: number | null
          attachment_type: string | null
          attachment_url: string | null
          body: string | null
          created_at: string
          duration_ms: number | null
          id: string
          read_by_super_at: string | null
          read_by_tenant_at: string | null
          sender_role: string
          sender_user_id: string
          tenant_id: string
          thread_id: string
        }
        ComputedFields: never
        Insert: {
          attachment_name?: string | null
          attachment_size?: number | null
          attachment_type?: string | null
          attachment_url?: string | null
          body?: string | null
          created_at?: string
          duration_ms?: number | null
          id?: string
          read_by_super_at?: string | null
          read_by_tenant_at?: string | null
          sender_role: string
          sender_user_id: string
          tenant_id: string
          thread_id: string
        }
        Update: {
          attachment_name?: string | null
          attachment_size?: number | null
          attachment_type?: string | null
          attachment_url?: string | null
          body?: string | null
          created_at?: string
          duration_ms?: number | null
          id?: string
          read_by_super_at?: string | null
          read_by_tenant_at?: string | null
          sender_role?: string
          sender_user_id?: string
          tenant_id?: string
          thread_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "support_messages_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "support_messages_thread_id_fkey"
            columns: ["thread_id"]
            isOneToOne: false
            referencedRelation: "support_threads"
            referencedColumns: ["id"]
          },
        ]
      }
      support_threads: {
        Row: {
          created_at: string
          id: string
          last_message_at: string | null
          last_message_preview: string | null
          status: string
          tenant_id: string
          unread_super: number
          unread_tenant: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          last_message_at?: string | null
          last_message_preview?: string | null
          status?: string
          tenant_id: string
          unread_super?: number
          unread_tenant?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          last_message_at?: string | null
          last_message_preview?: string | null
          status?: string
          tenant_id?: string
          unread_super?: number
          unread_tenant?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "support_threads_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: true
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      system_notifications: {
        Row: {
          audience: Database["public"]["Enums"]["system_notification_audience"]
          body: string | null
          created_at: string
          id: string
          kind: Database["public"]["Enums"]["system_notification_kind"]
          link: string | null
          read_at: string | null
          telegram_dispatched_at: string | null
          tenant_id: string
          title: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          audience?: Database["public"]["Enums"]["system_notification_audience"]
          body?: string | null
          created_at?: string
          id?: string
          kind: Database["public"]["Enums"]["system_notification_kind"]
          link?: string | null
          read_at?: string | null
          telegram_dispatched_at?: string | null
          tenant_id: string
          title: string
          user_id?: string | null
        }
        Update: {
          audience?: Database["public"]["Enums"]["system_notification_audience"]
          body?: string | null
          created_at?: string
          id?: string
          kind?: Database["public"]["Enums"]["system_notification_kind"]
          link?: string | null
          read_at?: string | null
          telegram_dispatched_at?: string | null
          tenant_id?: string
          title?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "system_notifications_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      telegram_link_codes: {
        Row: {
          code: string
          created_at: string
          expires_at: string
          tenant_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          expires_at?: string
          tenant_id: string
          user_id: string
        }
        Update: {
          code?: string
          created_at?: string
          expires_at?: string
          tenant_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "telegram_link_codes_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      telegram_links: {
        Row: {
          chat_id: number
          linked_at: string
          tenant_id: string
          user_id: string
          username: string | null
        }
        ComputedFields: never
        Insert: {
          chat_id: number
          linked_at?: string
          tenant_id: string
          user_id: string
          username?: string | null
        }
        Update: {
          chat_id?: number
          linked_at?: string
          tenant_id?: string
          user_id?: string
          username?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "telegram_links_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      tenant_calendar_settings: {
        Row: {
          created_at: string
          en: string
          fa: string
          ps: string
          tenant_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          en?: string
          fa?: string
          ps?: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          en?: string
          fa?: string
          ps?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "tenant_calendar_settings_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: true
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      tenant_join_requests: {
        Row: {
          created_at: string
          decline_reason: string | null
          id: string
          note: string | null
          requested_name: string | null
          requested_tenant_id: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          decline_reason?: string | null
          id?: string
          note?: string | null
          requested_name?: string | null
          requested_tenant_id?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          created_at?: string
          decline_reason?: string | null
          id?: string
          note?: string | null
          requested_name?: string | null
          requested_tenant_id?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "tenant_join_requests_requested_tenant_id_fkey"
            columns: ["requested_tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      tenant_partners: {
        Row: {
          active: boolean
          created_at: string
          full_name: string
          id: string
          initial_capital: number
          phone: string | null
          share_percentage: number
          tenant_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          full_name: string
          id?: string
          initial_capital?: number
          phone?: string | null
          share_percentage: number
          tenant_id: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          created_at?: string
          full_name?: string
          id?: string
          initial_capital?: number
          phone?: string | null
          share_percentage?: number
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "tenant_partners_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      tenant_site_messages: {
        Row: {
          created_at: string
          email: string | null
          id: string
          message: string
          name: string
          phone: string | null
          read_at: string | null
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email?: string | null
          id?: string
          message: string
          name: string
          phone?: string | null
          read_at?: string | null
          tenant_id: string
        }
        Update: {
          created_at?: string
          email?: string | null
          id?: string
          message?: string
          name?: string
          phone?: string | null
          read_at?: string | null
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "tenant_site_messages_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      tenant_site_pages: {
        Row: {
          created_at: string
          draft: NonNullable<Json>
          id: string
          published: Json | null
          seo_description: string | null
          seo_image: string | null
          seo_title: string | null
          show_in_nav: boolean
          slug: string
          sort: number
          tenant_id: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          draft?: NonNullable<Json>
          id?: string
          published?: Json | null
          seo_description?: string | null
          seo_image?: string | null
          seo_title?: string | null
          show_in_nav?: boolean
          slug: string
          sort?: number
          tenant_id: string
          title: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          draft?: NonNullable<Json>
          id?: string
          published?: Json | null
          seo_description?: string | null
          seo_image?: string | null
          seo_title?: string | null
          show_in_nav?: boolean
          slug?: string
          sort?: number
          tenant_id?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "tenant_site_pages_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      tenant_sites: {
        Row: {
          created_at: string
          published: boolean
          published_at: string | null
          tenant_id: string
          theme: NonNullable<Json>
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          published?: boolean
          published_at?: string | null
          tenant_id: string
          theme?: NonNullable<Json>
          updated_at?: string
        }
        Update: {
          created_at?: string
          published?: boolean
          published_at?: string | null
          tenant_id?: string
          theme?: NonNullable<Json>
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "tenant_sites_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: true
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      tenant_wallets: {
        Row: {
          balance: number
          currency: string
          tenant_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          balance?: number
          currency?: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          balance?: number
          currency?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "tenant_wallets_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: true
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      tenants: {
        Row: {
          address: string | null
          billing_notes: string | null
          brand_color: string | null
          city: string | null
          created_at: string
          created_by: string | null
          customer_cap: number | null
          email: string | null
          id: string
          locker_price_month: number
          locker_price_week: number
          locker_rental_price: number
          logo_url: string | null
          member_code_digits: number
          member_code_prefix: string
          member_code_seq: number
          monthly_fee: number
          name: string
          onboarding_completed_at: string | null
          onboarding_step: number
          paid_until: string | null
          phone: string | null
          plan_id: string | null
          plan_tier: Database["public"]["Enums"]["plan_tier"]
          pos_enabled: boolean
          receipt_footer: string | null
          receipt_format: string
          receipt_header: string | null
          slug: string | null
          staff_cap: number | null
          status: Database["public"]["Enums"]["tenant_status"]
          tax_id: string | null
          trial_ends_at: string | null
          trial_started_at: string | null
          updated_at: string
          username: string | null
          website: string | null
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          billing_notes?: string | null
          brand_color?: string | null
          city?: string | null
          created_at?: string
          created_by?: string | null
          customer_cap?: number | null
          email?: string | null
          id?: string
          locker_price_month?: number
          locker_price_week?: number
          locker_rental_price?: number
          logo_url?: string | null
          member_code_digits?: number
          member_code_prefix?: string
          member_code_seq?: number
          monthly_fee?: number
          name: string
          onboarding_completed_at?: string | null
          onboarding_step?: number
          paid_until?: string | null
          phone?: string | null
          plan_id?: string | null
          plan_tier?: Database["public"]["Enums"]["plan_tier"]
          pos_enabled?: boolean
          receipt_footer?: string | null
          receipt_format?: string
          receipt_header?: string | null
          slug?: string | null
          staff_cap?: number | null
          status?: Database["public"]["Enums"]["tenant_status"]
          tax_id?: string | null
          trial_ends_at?: string | null
          trial_started_at?: string | null
          updated_at?: string
          username?: string | null
          website?: string | null
        }
        Update: {
          address?: string | null
          billing_notes?: string | null
          brand_color?: string | null
          city?: string | null
          created_at?: string
          created_by?: string | null
          customer_cap?: number | null
          email?: string | null
          id?: string
          locker_price_month?: number
          locker_price_week?: number
          locker_rental_price?: number
          logo_url?: string | null
          member_code_digits?: number
          member_code_prefix?: string
          member_code_seq?: number
          monthly_fee?: number
          name?: string
          onboarding_completed_at?: string | null
          onboarding_step?: number
          paid_until?: string | null
          phone?: string | null
          plan_id?: string | null
          plan_tier?: Database["public"]["Enums"]["plan_tier"]
          pos_enabled?: boolean
          receipt_footer?: string | null
          receipt_format?: string
          receipt_header?: string | null
          slug?: string | null
          staff_cap?: number | null
          status?: Database["public"]["Enums"]["tenant_status"]
          tax_id?: string | null
          trial_ends_at?: string | null
          trial_started_at?: string | null
          updated_at?: string
          username?: string | null
          website?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "tenants_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "plans"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          accounting_access: string
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          tenant_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          accounting_access?: string
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          tenant_id?: string | null
          user_id: string
        }
        Update: {
          accounting_access?: string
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
      visit_charges: {
        Row: {
          created_at: string
          id: string
          kind: string
          line_total: number
          name: string
          operator_id: string | null
          package_id: string | null
          product_id: string | null
          qty: number
          settled_sale_id: string | null
          tenant_id: string
          unit_price: number
          visit_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          kind: string
          line_total?: number
          name: string
          operator_id?: string | null
          package_id?: string | null
          product_id?: string | null
          qty?: number
          settled_sale_id?: string | null
          tenant_id: string
          unit_price?: number
          visit_id: string
        }
        Update: {
          created_at?: string
          id?: string
          kind?: string
          line_total?: number
          name?: string
          operator_id?: string | null
          package_id?: string | null
          product_id?: string | null
          qty?: number
          settled_sale_id?: string | null
          tenant_id?: string
          unit_price?: number
          visit_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "visit_charges_package_id_fkey"
            columns: ["package_id"]
            isOneToOne: false
            referencedRelation: "packages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "visit_charges_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "visit_charges_settled_sale_id_fkey"
            columns: ["settled_sale_id"]
            isOneToOne: false
            referencedRelation: "sales"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "visit_charges_visit_id_fkey"
            columns: ["visit_id"]
            isOneToOne: false
            referencedRelation: "visits"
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
          locker_id: string | null
          membership_id: string | null
          operator_id: string | null
          payment_due: boolean
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          customer_id: string
          duration_minutes?: never
          entry_time?: string
          exit_time?: string | null
          id?: string
          key_id: string
          locker_id?: string | null
          membership_id?: string | null
          operator_id?: string | null
          payment_due?: boolean
          tenant_id: string
        }
        Update: {
          created_at?: string
          customer_id?: string
          duration_minutes?: never
          entry_time?: string
          exit_time?: string | null
          id?: string
          key_id?: string
          locker_id?: string | null
          membership_id?: string | null
          operator_id?: string | null
          payment_due?: boolean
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
            foreignKeyName: "visits_locker_id_fkey"
            columns: ["locker_id"]
            isOneToOne: false
            referencedRelation: "lockers"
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
      wallet_ledger: {
        Row: {
          amount: number
          balance_after: number
          created_at: string
          created_by: string | null
          id: string
          kind: string
          note: string | null
          period_start: string | null
          ref: string | null
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          balance_after: number
          created_at?: string
          created_by?: string | null
          id?: string
          kind: string
          note?: string | null
          period_start?: string | null
          ref?: string | null
          tenant_id: string
        }
        Update: {
          amount?: number
          balance_after?: number
          created_at?: string
          created_by?: string | null
          id?: string
          kind?: string
          note?: string | null
          period_start?: string | null
          ref?: string | null
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "wallet_ledger_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      wallet_topups: {
        Row: {
          amount: number
          created_at: string
          id: string
          method: string
          note: string | null
          paid_at: string | null
          reference: string | null
          reject_reason: string | null
          requested_by: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          id?: string
          method: string
          note?: string | null
          paid_at?: string | null
          reference?: string | null
          reject_reason?: string | null
          requested_by?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          tenant_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          id?: string
          method?: string
          note?: string | null
          paid_at?: string | null
          reference?: string | null
          reject_reason?: string | null
          requested_by?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "wallet_topups_tenant_id_fkey"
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
      _advance_template_next_run: {
        Args: {
          _t: Omit<
            Database["public"]["Tables"]["expense_templates"]["Row"],
            Database["public"]["Tables"]["expense_templates"]["ComputedFields"]
          >
        }
        Returns: string
      }
      _hr_recompute: { Args: { _id: string }; Returns: undefined }
      _purchase_plan_for:
        | {
            Args: {
              _period: string
              _plan_id: string
              _tenant_id: string
              _user_id: string
            }
            Returns: Json
          }
        | {
            Args: {
              _period: string
              _plan_id: string
              _request_id?: string
              _tenant_id: string
              _user_id: string
            }
            Returns: Json
          }
      _wallet_write: {
        Args: {
          _amount: number
          _kind: string
          _note: string
          _period: string
          _ref: string
          _tenant_id: string
        }
        Returns: string
      }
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
      add_pos_visit_charges: {
        Args: { _items: Json; _visit_id: string }
        Returns: Json
      }
      adjust_account: {
        Args: {
          _account: string
          _amount: number
          _on: string
          _reason: string
          _request_id: string
        }
        Returns: string
      }
      adjust_stock: {
        Args: {
          _delta: number
          _kind?: Database["public"]["Enums"]["stock_movement_kind"]
          _note?: string
          _product_id: string
          _reason: string
        }
        Returns: {
          balance_after: number | null
          created_at: string
          created_by: string | null
          id: string
          kind: Database["public"]["Enums"]["stock_movement_kind"]
          note: string | null
          product_id: string
          qty: number
          reason: string | null
          reference: string | null
          sale_id: string | null
          supplier_id: string | null
          tenant_id: string
          unit_cost: number | null
        }
        SetofOptions: {
          from: "*"
          to: "stock_movements"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      admin_remove_staff: { Args: { _user_id: string }; Returns: undefined }
      admin_set_staff_active: {
        Args: { _active: boolean; _user_id: string }
        Returns: undefined
      }
      admin_set_tenant_plan: {
        Args: { _paid_until?: string; _plan_id: string; _tenant_id: string }
        Returns: Json
      }
      analytics_attendance_forecast: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      analytics_cohort_retention: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      analytics_customer_ltv: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      analytics_hour_heatmap: {
        Args: { _end: string; _start: string }
        Returns: Json
      }
      analytics_super_admin_overview: {
        Args: { _end: string; _start: string }
        Returns: Json
      }
      approve_join_request: {
        Args: {
          _id: string
          _role: Database["public"]["Enums"]["app_role"]
          _tenant_id: string
        }
        Returns: undefined
      }
      approve_shift_overage: {
        Args: { _session_id: string }
        Returns: {
          closed_at: string | null
          closed_by: string | null
          closing_amount: number | null
          created_at: string
          expected_cash: number | null
          id: string
          notes: string | null
          opened_at: string
          opening_float: number
          operator_id: string
          overage_approved_at: string | null
          overage_approved_by: string | null
          overage_held: number
          status: Database["public"]["Enums"]["cashbox_status"]
          tenant_id: string
          updated_at: string
          variance: number | null
        }
        SetofOptions: {
          from: "*"
          to: "cashbox_sessions"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      approve_topup: { Args: { _id: string }; Returns: undefined }
      archive_package: { Args: { _package_id: string }; Returns: Json }
      assign_locker_rental: {
        Args: {
          _customer_id: string
          _ends_on: string
          _locker_id: string
          _notes: string
          _payment_method: Database["public"]["Enums"]["payment_method"]
          _payment_status: string
          _price: number
          _starts_on: string
        }
        Returns: {
          created_at: string
          created_by: string | null
          customer_id: string
          ends_on: string
          id: string
          locker_id: string
          notes: string | null
          paid_at: string | null
          payment_method: Database["public"]["Enums"]["payment_method"] | null
          payment_status: string
          price: number
          settled_sale_id: string | null
          starts_on: string
          status: string
          tenant_id: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "locker_rentals"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      attendance_desk_today: {
        Args: Record<PropertyKey, never>
        Returns: {
          clock_in: string
          clock_out: string
          early_minutes: number
          full_name: string
          late_minutes: number
          on_leave: boolean
          record_date: string
          record_id: string
          role: string
          shift_date: string
          shift_end: string
          shift_name: string
          shift_start: string
          user_id: string
          work_date: string
        }[]
      }
      attendance_missing_clockouts: {
        Args: Record<PropertyKey, never>
        Returns: {
          clock_in: string
          full_name: string
          record_id: string
          user_id: string
          work_date: string
        }[]
      }
      book_slot: {
        Args: { _slot_id: string }
        Returns: {
          checked_in_visit_id: string | null
          created_at: string
          created_by: string | null
          customer_id: string
          id: string
          session_slot_id: string
          source: Database["public"]["Enums"]["reservation_source"]
          status: Database["public"]["Enums"]["reservation_status"]
          tenant_id: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "reservations"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      can_manage_accounting: { Args: { _tenant_id?: string }; Returns: boolean }
      can_view_accounting: { Args: { _tenant_id?: string }; Returns: boolean }
      cancel_reservation: {
        Args: { _id: string }
        Returns: {
          checked_in_visit_id: string | null
          created_at: string
          created_by: string | null
          customer_id: string
          id: string
          session_slot_id: string
          source: Database["public"]["Enums"]["reservation_source"]
          status: Database["public"]["Enums"]["reservation_status"]
          tenant_id: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "reservations"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      cancel_standalone_membership: {
        Args: { _membership_id: string; _reason: string }
        Returns: Json
      }
      cash_summary: { Args: { _from: string; _to: string }; Returns: Json }
      charge_all_monthly_fees: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      charge_monthly_fee: { Args: { _tenant_id: string }; Returns: boolean }
      checkin_individual_keys:
        | {
            Args: {
              _assignments: Json
              _pay_now?: boolean
              _use_membership?: boolean
            }
            Returns: Json
          }
        | {
            Args: {
              _assignments: Json
              _discount: number
              _pay_now: boolean
              _payment_method: Database["public"]["Enums"]["payment_method"]
              _use_membership: boolean
            }
            Returns: Json
          }
      checkin_visit_group:
        | {
            Args: {
              _customers: string[]
              _key_id: string
              _locker_id?: string
              _pay_now?: boolean
              _share_existing?: boolean
              _use_membership?: boolean
            }
            Returns: Json
          }
        | {
            Args: {
              _customers: string[]
              _discount: number
              _key_id: string
              _locker_id: string
              _pay_now: boolean
              _payment_method: Database["public"]["Enums"]["payment_method"]
              _share_existing: boolean
              _use_membership: boolean
            }
            Returns: Json
          }
      checkout_visit:
        | {
            Args: {
              _payment_method: Database["public"]["Enums"]["payment_method"]
              _visit_id: string
            }
            Returns: string
          }
        | {
            Args: {
              _discount: number
              _payment_method: Database["public"]["Enums"]["payment_method"]
              _visit_id: string
            }
            Returns: string
          }
      checkout_visit_group:
        | {
            Args: {
              _payment_method: Database["public"]["Enums"]["payment_method"]
              _visit_ids: string[]
            }
            Returns: Json
          }
        | {
            Args: {
              _discount: number
              _payment_method: Database["public"]["Enums"]["payment_method"]
              _visit_ids: string[]
            }
            Returns: Json
          }
      clear_impersonation: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      clear_support_thread: { Args: { _thread_id: string }; Returns: undefined }
      clock_in: {
        Args: Record<PropertyKey, never>
        Returns: {
          assignment_id: string | null
          clock_in: string
          clock_out: string | null
          corrected_by: string | null
          correction_reason: string | null
          created_at: string
          early_minutes: number
          id: string
          late_minutes: number
          overtime_minutes: number
          tenant_id: string
          updated_at: string
          user_id: string
          work_date: string
        }
        SetofOptions: {
          from: "*"
          to: "attendance_records"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      clock_out: {
        Args: Record<PropertyKey, never>
        Returns: {
          assignment_id: string | null
          clock_in: string
          clock_out: string | null
          corrected_by: string | null
          correction_reason: string | null
          created_at: string
          early_minutes: number
          id: string
          late_minutes: number
          overtime_minutes: number
          tenant_id: string
          updated_at: string
          user_id: string
          work_date: string
        }
        SetofOptions: {
          from: "*"
          to: "attendance_records"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      close_shift: {
        Args: { _closing_amount: number; _session_id: string }
        Returns: {
          closed_at: string | null
          closed_by: string | null
          closing_amount: number | null
          created_at: string
          expected_cash: number | null
          id: string
          notes: string | null
          opened_at: string
          opening_float: number
          operator_id: string
          overage_approved_at: string | null
          overage_approved_by: string | null
          overage_held: number
          status: Database["public"]["Enums"]["cashbox_status"]
          tenant_id: string
          updated_at: string
          variance: number | null
        }
        SetofOptions: {
          from: "*"
          to: "cashbox_sessions"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      compute_entry_fee: { Args: { _customer_id: string }; Returns: Json }
      compute_payroll: {
        Args: { _month: number; _year: number }
        Returns: Json
      }
      compute_payroll_accounts: {
        Args: { _month: number; _year: number }
        Returns: Json
      }
      correct_attendance: {
        Args: {
          _clock_in: string
          _clock_out: string
          _delete?: boolean
          _reason: string
          _user_id: string
          _work_date: string
        }
        Returns: undefined
      }
      correct_pos_sale: {
        Args: {
          _discount?: number
          _items?: Json
          _payment_method?: Database["public"]["Enums"]["payment_method"]
          _reason: string
          _sale_id: string
        }
        Returns: Json
      }
      count_stock: {
        Args: { _counted_qty: number; _note?: string; _product_id: string }
        Returns: {
          balance_after: number | null
          created_at: string
          created_by: string | null
          id: string
          kind: Database["public"]["Enums"]["stock_movement_kind"]
          note: string | null
          product_id: string
          qty: number
          reason: string | null
          reference: string | null
          sale_id: string | null
          supplier_id: string | null
          tenant_id: string
          unit_cost: number | null
        }
        SetofOptions: {
          from: "*"
          to: "stock_movements"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      create_expense_from_template: {
        Args: { _amount?: number; _paid_at?: string; _template_id: string }
        Returns: string
      }
      create_money_account: {
        Args: {
          _kind: string
          _name: string
          _number: string
          _opening: number
          _request_id: string
        }
        Returns: string
      }
      create_own_tenant: {
        Args: { _city: string; _name: string; _phone: string }
        Returns: string
      }
      create_pos_sale: {
        Args: {
          _customer_id: string
          _discount: number
          _entry_visit_id?: string
          _items: Json
          _payment_method: Database["public"]["Enums"]["payment_method"]
          _tab_charge_ids?: string[]
        }
        Returns: string
      }
      create_supplier_purchase: {
        Args: {
          _items: Json
          _method: string
          _note: string
          _on: string
          _paid: number
          _reference: string
          _request_id: string
          _supplier: string
        }
        Returns: string
      }
      current_tenant_id: { Args: Record<PropertyKey, never>; Returns: string }
      customer_deletion_preview: {
        Args: { _customer_id: string }
        Returns: Json
      }
      customer_signup: {
        Args: { _full_name: string; _phone: string; _tenant_slug: string }
        Returns: string
      }
      declare_monthly_distribution: {
        Args: {
          _expected: Json
          _month: number
          _notes: string
          _provision: number
          _request_id: string
          _reserve: number
          _year: number
        }
        Returns: string
      }
      declare_partner_distribution: {
        Args: {
          _end: string
          _expected: Json
          _notes?: string
          _provision: number
          _request_id: string
          _reserve: number
          _start: string
        }
        Returns: string
      }
      decline_join_request: {
        Args: { _id: string; _reason: string }
        Returns: undefined
      }
      delete_customer_permanently: {
        Args: { _customer_id: string; _member_code: string }
        Returns: Json
      }
      delete_inactive_partner: {
        Args: { _partner_id: string }
        Returns: undefined
      }
      delete_rental_item: { Args: { _id: string }; Returns: string }
      delete_tenant_if_empty: {
        Args: { _tenant_id: string }
        Returns: undefined
      }
      effective_plan: {
        Args: { _tenant_id: string }
        Returns: {
          annual_free_months: number
          archived_at: string | null
          code: string
          created_at: string
          customer_cap: number | null
          features: NonNullable<Json>
          id: string
          is_default: boolean
          monthly_fee: number
          name: string
          staff_cap: number | null
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "plans"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      email_verified_or_in_grace: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      end_locker_rental: {
        Args: { _id: string }
        Returns: {
          created_at: string
          created_by: string | null
          customer_id: string
          ends_on: string
          id: string
          locker_id: string
          notes: string | null
          paid_at: string | null
          payment_method: Database["public"]["Enums"]["payment_method"] | null
          payment_status: string
          price: number
          settled_sale_id: string | null
          starts_on: string
          status: string
          tenant_id: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "locker_rentals"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      ensure_support_thread: { Args: { _tenant_id: string }; Returns: string }
      expire_stale_memberships: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      finalize_payroll: {
        Args: { _adjustments?: Json; _month: number; _year: number }
        Returns: number
      }
      get_help_center: { Args: { _lang: string }; Returns: Json }
      get_landing_published: { Args: Record<PropertyKey, never>; Returns: Json }
      get_maintenance_status: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      get_public_branding: { Args: Record<PropertyKey, never>; Returns: Json }
      get_public_site: {
        Args: { _page?: string; _username: string }
        Returns: Json
      }
      get_public_tenant: {
        Args: { _slug: string }
        Returns: {
          brand_color: string
          city: string
          id: string
          logo_url: string
          name: string
          slug: string
          status: Database["public"]["Enums"]["tenant_status"]
        }[]
      }
      get_trial_settings: { Args: Record<PropertyKey, never>; Returns: Json }
      has_feature: { Args: { _key: string }; Returns: boolean }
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
      help_assistant_status: { Args: Record<PropertyKey, never>; Returns: Json }
      help_chat_begin: {
        Args: {
          _id: string
          _lang: string
          _privileged?: boolean
          _question: string
          _request: string
          _retry?: number
        }
        Returns: Json
      }
      help_chat_checkpoint: {
        Args: {
          _body: string
          _error?: string
          _id: string
          _request: string
          _sources: Json
          _status?: string
        }
        Returns: boolean
      }
      help_chat_delete: {
        Args: { _actor?: string; _id: string }
        Returns: undefined
      }
      help_chat_list: {
        Args: {
          _admin: boolean
          _hash: string
          _lang?: string
          _offset?: number
          _owner: string
          _search?: string
        }
        Returns: Json
      }
      help_index_sources: {
        Args: { _lang: string }
        Returns: {
          audience: string
          body: string
          id: string
          kind: string
          path: string
          revision: string
          title: string
        }[]
      }
      help_publish: {
        Args: { _action: string; _id: string; _kind: string }
        Returns: undefined
      }
      help_store_chunks: {
        Args: { _lang: string; _rows: Json }
        Returns: number
      }
      hr_can_set_own_salary: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      hr_is_manager: { Args: { _t?: string }; Returns: boolean }
      hr_leave_used: {
        Args: {
          _exclude?: string
          _t: string
          _type: string
          _u: string
          _year: number
        }
        Returns: number
      }
      hr_settings_for: {
        Args: { _t: string }
        Returns: {
          absence_fixed: number
          absence_mode: string
          annual_leave_days: number
          created_at: string
          early_per_minute: number
          grace_minutes: number
          late_per_minute: number
          opening_hours: NonNullable<Json>
          overtime_per_hour: number
          sick_leave_days: number
          tenant_id: string
          timezone: string
          updated_at: string
          working_days_per_month: number
        }
        SetofOptions: {
          from: "*"
          to: "hr_settings"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      is_my_customer: { Args: { _customer_id: string }; Returns: boolean }
      is_super_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
      issue_equipment_rental: {
        Args: { _item_id: string; _qty: number; _visit_id: string }
        Returns: string
      }
      list_join_requests: {
        Args: Record<PropertyKey, never>
        Returns: {
          created_at: string
          email: string
          full_name: string
          id: string
          note: string
          requested_name: string
          requested_tenant_id: string
          requested_tenant_name: string
          status: string
          user_id: string
        }[]
      }
      locker_rental_total: {
        Args: { _ends_on: string; _starts_on: string; _tenant_id: string }
        Returns: number
      }
      manage_unpaid_visit_charge: {
        Args: {
          _charge_id: string
          _delete?: boolean
          _qty?: number
          _reason: string
          _unit_price?: number
        }
        Returns: Json
      }
      mark_payslip_paid: {
        Args: {
          _id: string
          _method?: Database["public"]["Enums"]["expense_payment_method"]
        }
        Returns: string
      }
      mark_support_read: { Args: { _thread_id: string }; Returns: undefined }
      match_help_chunks: {
        Args: {
          _admin?: boolean
          _embedding: string
          _k?: number
          _lang: string
        }
        Returns: {
          content: string
          path: string
          score: number
          title: string
        }[]
      }
      money_ledger: {
        Args: {
          _account: string
          _from: string
          _group: string
          _limit: number
          _offset: number
          _to: string
        }
        Returns: Json
      }
      money_overview: { Args: Record<PropertyKey, never>; Returns: Json }
      month_money_breakdown: {
        Args: { _end: string; _start: string }
        Returns: Json
      }
      monthly_pnl: { Args: { _month: number; _year: number }; Returns: Json }
      normalize_contact_phone: { Args: { _value: string }; Returns: string }
      normalize_json_contact_phones: {
        Args: { _new: Json; _old?: Json }
        Returns: Json
      }
      officer_clock: {
        Args: { _kind: string; _user_id: string }
        Returns: {
          assignment_id: string | null
          clock_in: string
          clock_out: string | null
          corrected_by: string | null
          correction_reason: string | null
          created_at: string
          early_minutes: number
          id: string
          late_minutes: number
          overtime_minutes: number
          tenant_id: string
          updated_at: string
          user_id: string
          work_date: string
        }
        SetofOptions: {
          from: "*"
          to: "attendance_records"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      open_shift: {
        Args: { _opening_float: number }
        Returns: {
          closed_at: string | null
          closed_by: string | null
          closing_amount: number | null
          created_at: string
          expected_cash: number | null
          id: string
          notes: string | null
          opened_at: string
          opening_float: number
          operator_id: string
          overage_approved_at: string | null
          overage_approved_by: string | null
          overage_held: number
          status: Database["public"]["Enums"]["cashbox_status"]
          tenant_id: string
          updated_at: string
          variance: number | null
        }
        SetofOptions: {
          from: "*"
          to: "cashbox_sessions"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      partner_overview: { Args: Record<PropertyKey, never>; Returns: Json }
      pay_supplier: {
        Args: {
          _amount: number
          _method: string
          _note: string
          _on: string
          _purchase: string
          _request_id: string
          _supplier: string
        }
        Returns: string
      }
      platform_health_snapshot: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      pos_line_price_ok: {
        Args: {
          _customer: string
          _item: Json
          _kind: string
          _price: number
          _t: string
          _tab: string[]
        }
        Returns: boolean
      }
      preview_monthly_distribution: {
        Args: {
          _month: number
          _provision: number
          _reserve: number
          _year: number
        }
        Returns: Json
      }
      preview_partner_distribution: {
        Args: {
          _end: string
          _provision?: number
          _reserve?: number
          _start: string
        }
        Returns: Json
      }
      publish_landing: { Args: Record<PropertyKey, never>; Returns: undefined }
      purchase_customer_membership: {
        Args: {
          _customer_id: string
          _discount_percent: number
          _package_id: string
          _payment_method: Database["public"]["Enums"]["payment_method"]
        }
        Returns: string
      }
      receive_stock: {
        Args: {
          _note?: string
          _product_id: string
          _qty: number
          _reference?: string
          _supplier_id?: string
          _unit_cost?: number
        }
        Returns: {
          balance_after: number | null
          created_at: string
          created_by: string | null
          id: string
          kind: Database["public"]["Enums"]["stock_movement_kind"]
          note: string | null
          product_id: string
          qty: number
          reason: string | null
          reference: string | null
          sale_id: string | null
          supplier_id: string | null
          tenant_id: string
          unit_cost: number | null
        }
        SetofOptions: {
          from: "*"
          to: "stock_movements"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      record_account_payout: {
        Args: {
          _account: string
          _amount: number
          _notes: string
          _partner_id: string
          _reference: string
          _request_id: string
        }
        Returns: string
      }
      record_partner_payout: {
        Args: {
          _amount: number
          _method: string
          _notes: string
          _partner_id: string
          _reference: string
          _request_id: string
        }
        Returns: string
      }
      redeem_coupon: { Args: { _code: string }; Returns: Json }
      refresh_locker_rentals: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      reject_topup: {
        Args: { _id: string; _reason: string }
        Returns: undefined
      }
      return_equipment_rental: {
        Args: { _rental_id: string }
        Returns: undefined
      }
      reverse_movement: {
        Args: { _id: string; _reason: string }
        Returns: undefined
      }
      reverse_partner_payout: {
        Args: { _id: string; _reason: string }
        Returns: undefined
      }
      revert_landing_draft: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      review_leave: {
        Args: { _approve: boolean; _id: string; _note?: string }
        Returns: undefined
      }
      review_staff_attendance: {
        Args: { _approved: boolean; _event_id: string }
        Returns: {
          created_at: string
          created_by: string | null
          device_id: string
          device_recorded_at: string
          employee_id: string
          event_type: string
          id: string
          review_status: string
          reviewed_at: string | null
          reviewed_by: string | null
          server_received_at: string
          tenant_id: string
        }
        SetofOptions: {
          from: "*"
          to: "staff_attendance_events"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      run_due_expense_templates: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      save_hr_shift: {
        Args: {
          _employee_id: string
          _template_id: string
          _user_id: string
          _work_date: string
        }
        Returns: string
      }
      save_landing_draft: { Args: { _draft: Json }; Returns: undefined }
      save_rental_item: {
        Args: {
          _active?: boolean
          _id: string
          _name: string
          _price: number
          _total_qty: number
        }
        Returns: string
      }
      save_tenant_partners: { Args: { _partners: Json }; Returns: undefined }
      scan_expiring_memberships: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      search_active_pools: {
        Args: { _q: string }
        Returns: {
          city: string
          id: string
          name: string
        }[]
      }
      seed_document_template_from_global: {
        Args: { _global_id: string; _tenant_id?: string }
        Returns: string
      }
      set_branding: {
        Args: {
          _brand_name: string
          _brand_short_name: string
          _favicon_url: string
          _logo_dark_url: string
          _logo_url: string
          _og_image_url: string
          _primary_color: string
          _support_email: string
          _support_phone: string
        }
        Returns: undefined
      }
      set_customer_archived: {
        Args: { _archived: boolean; _customer_id: string; _reason?: string }
        Returns: {
          address: string | null
          admin_notes: string | null
          archive_reason: string | null
          archived_at: string | null
          archived_by: string | null
          auth_user_id: string | null
          birth_date: string | null
          city: string | null
          created_at: string
          emergency_contact: string | null
          emergency_contact_name: string | null
          emergency_contact_phone: string | null
          entry_category: string | null
          father_name: string | null
          full_name: string
          gender: string | null
          id: string
          medical_notes: string | null
          member_code: string
          national_id: string | null
          notes: string | null
          phone: string | null
          photo_url: string | null
          postal_code: string | null
          preferred_language: string | null
          signup_pending: boolean
          status: Database["public"]["Enums"]["customer_status"]
          swim_level: string | null
          tenant_id: string
          updated_at: string
          user_id: string | null
        }
        SetofOptions: {
          from: "*"
          to: "customers"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      set_default_bank: { Args: { _id: string }; Returns: undefined }
      set_default_document_template: {
        Args: { _id: string }
        Returns: undefined
      }
      set_impersonation: { Args: { _tenant_id: string }; Returns: undefined }
      set_maintenance: {
        Args: {
          _allow_customer_portal: boolean
          _eta: string
          _message: string
          _on: boolean
          _tenant_ids: string[]
          _title: string
        }
        Returns: Json
      }
      set_staff_employee_salary: {
        Args: {
          _allowances: number
          _base_salary: number
          _employee_id: string
          _expected_allowances?: number
          _expected_base_salary?: number
        }
        Returns: undefined
      }
      set_staff_role_atomic: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _tenant_id: string
          _user_id: string
        }
        Returns: undefined
      }
      set_trial_settings: {
        Args: {
          _after: string
          _days: number
          _enabled: boolean
          _plan_id: string
        }
        Returns: Json
      }
      settle_locker_rental: {
        Args: {
          _id: string
          _payment_method: Database["public"]["Enums"]["payment_method"]
        }
        Returns: {
          created_at: string
          created_by: string | null
          customer_id: string
          ends_on: string
          id: string
          locker_id: string
          notes: string | null
          paid_at: string | null
          payment_method: Database["public"]["Enums"]["payment_method"] | null
          payment_status: string
          price: number
          settled_sale_id: string | null
          starts_on: string
          status: string
          tenant_id: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "locker_rentals"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      submit_topup: {
        Args: {
          _amount: number
          _method: string
          _note: string
          _paid_at: string
          _reference: string
        }
        Returns: string
      }
      subscription_allows_writes: {
        Args: { _tenant_id: string }
        Returns: boolean
      }
      super_admin_delete_tenant: {
        Args: {
          _actor_id: string
          _confirmation: string
          _reason: string
          _tenant_id: string
        }
        Returns: Json
      }
      super_admin_maintenance_allowed: {
        Args: { _tenant_id: string }
        Returns: boolean
      }
      super_admin_reset_tenant: {
        Args: {
          _actor_id: string
          _confirmation: string
          _reason: string
          _tenant_id: string
        }
        Returns: Json
      }
      super_admin_tenant_preview: {
        Args: { _actor_id: string; _tenant_id: string }
        Returns: Json
      }
      supplier_balances: { Args: Record<PropertyKey, never>; Returns: Json }
      tenant_billing_overview: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      tenant_billing_overview_for: {
        Args: { _tenant_id: string }
        Returns: Json
      }
      tenant_billing_overview_without_trial: {
        Args: { _tenant_id: string }
        Returns: Json
      }
      tenant_usage: { Args: { _tenant_id: string }; Returns: Json }
      today_revenue: { Args: Record<PropertyKey, never>; Returns: number }
      transfer_funds: {
        Args: {
          _amount: number
          _fee: number
          _from: string
          _note: string
          _on: string
          _request_id: string
          _to: string
        }
        Returns: string
      }
      update_locker_rental: {
        Args: { _ends_on: string; _id: string; _notes?: string; _price: number }
        Returns: {
          created_at: string
          created_by: string | null
          customer_id: string
          ends_on: string
          id: string
          locker_id: string
          notes: string | null
          paid_at: string | null
          payment_method: Database["public"]["Enums"]["payment_method"] | null
          payment_status: string
          price: number
          settled_sale_id: string | null
          starts_on: string
          status: string
          tenant_id: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "locker_rentals"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      update_money_account: {
        Args: {
          _archived: boolean
          _id: string
          _name: string
          _number: string
        }
        Returns: undefined
      }
      upload_pool_changes: {
        Args: { p_changes: Json; p_receipt: string; p_tenant: string }
        Returns: undefined
      }
      upload_pool_command: {
        Args: {
          p_args: Json
          p_command: string
          p_function: string
          p_tenant: string
        }
        Returns: Json
      }
      upload_pool_workspace_rows: {
        Args: { p_changes: Json; p_receipt: string; p_tenant: string }
        Returns: undefined
      }
      upload_staff_attendance_command: {
        Args: {
          p_command: string
          p_device_id: string
          p_device_recorded_at: string
          p_employee_id: string
          p_event_id: string
          p_event_type: string
          p_tenant: string
        }
        Returns: Json
      }
      upload_staff_employee_command: {
        Args: {
          p_action: string
          p_command: string
          p_employee: Json
          p_employee_id: string
          p_expected_version: number
          p_tenant: string
        }
        Returns: Json
      }
      username_available: { Args: { _username: string }; Returns: boolean }
      visit_account: { Args: { _visit_ids: string[] }; Returns: Json }
      wallet_adjust: {
        Args: { _amount: number; _note: string; _tenant_id: string }
        Returns: undefined
      }
    }
    Enums: {
      announcement_audience: "staff" | "customers" | "all"
      app_role:
        | "super_admin"
        | "tenant_admin"
        | "receptionist"
        | "shopkeeper"
        | "customer"
        | "attendance_officer"
        | "employee"
      cashbox_status: "open" | "closed"
      customer_status: "active" | "inactive"
      document_kind:
        | "pos_receipt"
        | "membership_invoice"
        | "package_invoice"
        | "refund_slip"
        | "membership_card"
        | "visit_pass"
        | "cashbox_report"
        | "expense_report"
        | "monthly_pnl"
        | "welcome_letter"
        | "overdue_notice"
        | "suspension_notice"
      document_paper: "a4" | "letter" | "receipt80" | "receipt58" | "card"
      expense_category:
        | "salary"
        | "utilities"
        | "supplies"
        | "maintenance"
        | "rent"
        | "marketing"
        | "other"
      expense_payment_method: "cash" | "card" | "bank" | "other"
      key_status: "available" | "assigned" | "maintenance" | "lost"
      locker_status: "available" | "assigned" | "maintenance" | "out_of_order"
      locker_zone: "male" | "female" | "family" | "other"
      membership_status: "active" | "expired" | "exhausted" | "cancelled"
      package_type: "single" | "multi_entry" | "time_based"
      payment_method: "cash" | "card" | "other"
      plan_tier: "free" | "pro" | "enterprise"
      product_category: "drink" | "food" | "gear" | "service" | "other"
      reservation_source: "staff" | "customer_portal"
      reservation_status: "reserved" | "checked_in" | "no_show" | "cancelled"
      sale_item_kind: "product" | "membership" | "entry" | "locker"
      sale_status: "completed" | "voided"
      session_gender: "any" | "male" | "female"
      session_slot_status: "scheduled" | "cancelled"
      stock_movement_kind:
        | "receive"
        | "adjustment"
        | "sale"
        | "void"
        | "count"
        | "waste"
        | "transfer_out"
        | "transfer_in"
        | "initial"
      super_broadcast_audience: "all_tenants" | "active_only" | "specific_plan"
      system_notification_audience:
        | "tenant_admin"
        | "shopkeeper"
        | "receptionist"
        | "staff"
        | "customer"
        | "user"
      system_notification_kind:
        | "low_stock"
        | "membership_expiring"
        | "shift_variance"
        | "daily_summary"
        | "sale_completed"
        | "cashbox_closed"
        | "support_message"
        | "announcement"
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
      announcement_audience: ["staff", "customers", "all"],
      app_role: [
        "super_admin",
        "tenant_admin",
        "receptionist",
        "shopkeeper",
        "customer",
        "attendance_officer",
        "employee",
      ],
      cashbox_status: ["open", "closed"],
      customer_status: ["active", "inactive"],
      document_kind: [
        "pos_receipt",
        "membership_invoice",
        "package_invoice",
        "refund_slip",
        "membership_card",
        "visit_pass",
        "cashbox_report",
        "expense_report",
        "monthly_pnl",
        "welcome_letter",
        "overdue_notice",
        "suspension_notice",
      ],
      document_paper: ["a4", "letter", "receipt80", "receipt58", "card"],
      expense_category: [
        "salary",
        "utilities",
        "supplies",
        "maintenance",
        "rent",
        "marketing",
        "other",
      ],
      expense_payment_method: ["cash", "card", "bank", "other"],
      key_status: ["available", "assigned", "maintenance", "lost"],
      locker_status: ["available", "assigned", "maintenance", "out_of_order"],
      locker_zone: ["male", "female", "family", "other"],
      membership_status: ["active", "expired", "exhausted", "cancelled"],
      package_type: ["single", "multi_entry", "time_based"],
      payment_method: ["cash", "card", "other"],
      plan_tier: ["free", "pro", "enterprise"],
      product_category: ["drink", "food", "gear", "service", "other"],
      reservation_source: ["staff", "customer_portal"],
      reservation_status: ["reserved", "checked_in", "no_show", "cancelled"],
      sale_item_kind: ["product", "membership", "entry", "locker"],
      sale_status: ["completed", "voided"],
      session_gender: ["any", "male", "female"],
      session_slot_status: ["scheduled", "cancelled"],
      stock_movement_kind: [
        "receive",
        "adjustment",
        "sale",
        "void",
        "count",
        "waste",
        "transfer_out",
        "transfer_in",
        "initial",
      ],
      super_broadcast_audience: ["all_tenants", "active_only", "specific_plan"],
      system_notification_audience: [
        "tenant_admin",
        "shopkeeper",
        "receptionist",
        "staff",
        "customer",
        "user",
      ],
      system_notification_kind: [
        "low_stock",
        "membership_expiring",
        "shift_variance",
        "daily_summary",
        "sale_completed",
        "cashbox_closed",
        "support_message",
        "announcement",
      ],
      tenant_status: ["pending", "active", "suspended"],
    },
  },
} as const
