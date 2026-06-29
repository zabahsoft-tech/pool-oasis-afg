/**
 * Global Zustand store for the Branding Document Kit.
 *
 * Holds the templates visible to the current scope (current tenant + globals
 * the tenant can seed from, OR the global library when the super admin opens
 * the global editor), plus the active editor state.
 */
import { create } from "zustand";
import { supabase } from "@/integrations/supabase/client";
import type { DocKind } from "./variables";

export type DocumentTemplate = {
  id: string;
  tenant_id: string | null;
  kind: DocKind;
  name: string;
  description: string | null;
  html: string;
  css: string;
  paper: "a4" | "letter" | "receipt80" | "receipt58" | "card";
  is_default: boolean;
  is_active: boolean;
  version: number;
  source_global_id: string | null;
  created_at: string;
  updated_at: string;
};

type Scope = { mode: "tenant"; tenantId: string } | { mode: "global" };

type State = {
  scope: Scope | null;
  templates: DocumentTemplate[];
  globals: DocumentTemplate[];
  activeId: string | null;
  draftHtml: string;
  draftCss: string;
  dirty: boolean;
  loading: boolean;
  setScope: (s: Scope) => void;
  load: () => Promise<void>;
  select: (id: string | null) => void;
  setDraft: (patch: { html?: string; css?: string }) => void;
  save: () => Promise<void>;
  create: (kind: DocKind, name: string) => Promise<string | null>;
  duplicate: (id: string) => Promise<string | null>;
  remove: (id: string) => Promise<void>;
  setDefault: (id: string) => Promise<void>;
  seedFromGlobal: (globalId: string, tenantId?: string) => Promise<string | null>;
  rename: (id: string, name: string) => Promise<void>;
  setPaper: (id: string, paper: DocumentTemplate["paper"]) => Promise<void>;
  applyPreset: (preset: {
    kind: DocKind;
    name: string;
    html: string;
    css: string;
    paper: DocumentTemplate["paper"];
  }) => Promise<string | null>;
};

export const useDocsStore = create<State>((set, get) => ({
  scope: null,
  templates: [],
  globals: [],
  activeId: null,
  draftHtml: "",
  draftCss: "",
  dirty: false,
  loading: false,

  setScope: (s) => set({ scope: s, activeId: null, templates: [], globals: [], dirty: false }),

  load: async () => {
    const scope = get().scope;
    if (!scope) return;
    set({ loading: true });
    try {
      // Always load globals as a seed library.
      const { data: globals } = await (supabase as any)
        .from("document_templates")
        .select("*")
        .is("tenant_id", null)
        .order("kind");

      let own: DocumentTemplate[] = [];
      if (scope.mode === "tenant") {
        const { data } = await (supabase as any)
          .from("document_templates")
          .select("*")
          .eq("tenant_id", scope.tenantId)
          .order("kind");
        own = (data ?? []) as DocumentTemplate[];
      } else {
        own = (globals ?? []) as DocumentTemplate[];
      }
      set({
        templates: own,
        globals: (globals ?? []) as DocumentTemplate[],
        loading: false,
      });
    } catch (e) {
      console.error("docs load failed", e);
      set({ loading: false });
    }
  },

  select: (id) => {
    const tpl = get().templates.find((t) => t.id === id);
    set({
      activeId: id,
      draftHtml: tpl?.html ?? "",
      draftCss: tpl?.css ?? "",
      dirty: false,
    });
  },

  setDraft: (patch) =>
    set((s) => ({
      draftHtml: patch.html ?? s.draftHtml,
      draftCss: patch.css ?? s.draftCss,
      dirty: true,
    })),

  save: async () => {
    const { activeId, draftHtml, draftCss, templates } = get();
    if (!activeId) return;
    const tpl = templates.find((t) => t.id === activeId);
    if (!tpl) return;
    const { error } = await (supabase as any)
      .from("document_templates")
      .update({ html: draftHtml, css: draftCss, version: tpl.version + 1 })
      .eq("id", activeId);
    if (error) throw error;
    set((s) => ({
      dirty: false,
      templates: s.templates.map((t) =>
        t.id === activeId ? { ...t, html: draftHtml, css: draftCss, version: t.version + 1 } : t,
      ),
    }));
  },

  create: async (kind, name) => {
    const scope = get().scope;
    if (!scope) return null;
    const tenant_id = scope.mode === "tenant" ? scope.tenantId : null;
    const { data, error } = await (supabase as any)
      .from("document_templates")
      .insert({ tenant_id, kind, name, html: "", css: "", paper: "a4" })
      .select("*")
      .single();
    if (error) throw error;
    await get().load();
    return data.id as string;
  },

  duplicate: async (id) => {
    const src = get().templates.find((t) => t.id === id);
    if (!src) return null;
    const { data, error } = await (supabase as any)
      .from("document_templates")
      .insert({
        tenant_id: src.tenant_id,
        kind: src.kind,
        name: `${src.name} (copy)`,
        description: src.description,
        html: src.html,
        css: src.css,
        paper: src.paper,
        source_global_id: src.source_global_id,
      })
      .select("*")
      .single();
    if (error) throw error;
    await get().load();
    return data.id as string;
  },

  remove: async (id) => {
    const { error } = await (supabase as any).from("document_templates").delete().eq("id", id);
    if (error) throw error;
    await get().load();
    if (get().activeId === id) set({ activeId: null, draftHtml: "", draftCss: "", dirty: false });
  },

  setDefault: async (id) => {
    const { error } = await (supabase as any).rpc("set_default_document_template", { _id: id });
    if (error) throw error;
    await get().load();
  },

  seedFromGlobal: async (globalId, tenantId) => {
    const { data, error } = await (supabase as any).rpc("seed_document_template_from_global", {
      _global_id: globalId,
      _tenant_id: tenantId ?? null,
    });
    if (error) throw error;
    await get().load();
    return data as string;
  },

  rename: async (id, name) => {
    const { error } = await (supabase as any)
      .from("document_templates")
      .update({ name })
      .eq("id", id);
    if (error) throw error;
    set((s) => ({
      templates: s.templates.map((t) => (t.id === id ? { ...t, name } : t)),
    }));
  },

  setPaper: async (id, paper) => {
    const { error } = await (supabase as any)
      .from("document_templates")
      .update({ paper })
      .eq("id", id);
    if (error) throw error;
    set((s) => ({
      templates: s.templates.map((t) => (t.id === id ? { ...t, paper } : t)),
    }));
  },

  applyPreset: async (preset) => {
    const scope = get().scope;
    if (!scope) return null;
    const tenant_id = scope.mode === "tenant" ? scope.tenantId : null;
    const { data, error } = await (supabase as any)
      .from("document_templates")
      .insert({
        tenant_id,
        kind: preset.kind,
        name: preset.name,
        html: preset.html,
        css: preset.css,
        paper: preset.paper,
      })
      .select("*")
      .single();
    if (error) throw error;
    await get().load();
    set({
      activeId: data.id,
      draftHtml: preset.html,
      draftCss: preset.css,
      dirty: false,
    });
    return data.id as string;
  },
}));
