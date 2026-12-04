/** Showcase label for a variant/tone id: "outline" → "Outline", the default one gets " (default)". Pass "" when no variant is the default. */
export function variantLabel(id: string, defaultId = "secondary"): string {
    const label = id ? id[0].toUpperCase() + id.slice(1) : id;
    return id === defaultId ? `${label} (default)` : label;
}
