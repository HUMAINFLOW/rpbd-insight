/** Datenmodell des Benutzerhandbuchs (AP05 §7); erzeugt aus docs/guide/USER_GUIDE.<lang>.md durch tools/gen-docs.ts. */
export type GuideInline = string | { readonly b: string } | { readonly c: string };
export type GuideBlock =
  | { readonly t: 'h2'; readonly id: string; readonly text: string }
  | { readonly t: 'h3'; readonly text: string }
  | { readonly t: 'p'; readonly c: readonly GuideInline[] }
  | { readonly t: 'note'; readonly c: readonly GuideInline[] }
  | { readonly t: 'ul' | 'ol'; readonly items: readonly (readonly GuideInline[])[] }
  | { readonly t: 'table'; readonly head: readonly (readonly GuideInline[])[]; readonly rows: readonly (readonly (readonly GuideInline[])[])[] };
export interface GuideDoc {
  readonly title: string;
  readonly meta: string;
  readonly blocks: readonly GuideBlock[];
}
