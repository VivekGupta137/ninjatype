import { getCollection } from 'astro:content';

/** Drafts live at an unlisted preview path until `draft` is removed. */
export const blogPostPath = (post: { id: string; data: { draft?: boolean } }) => `/blog/${post.data.draft ? 'preview/' : ''}${post.id}/`;

/** Published posts only. Existing Hacker Typer articles keep their canonical URLs in the shared index. */
export async function getBlogPosts() {
    const [posts, hackerPosts] = await Promise.all([getCollection('blog'), getCollection('hackerBlog')]);
    return [
        ...posts.filter(post => !post.data.draft).map(post => ({ ...post.data, id: post.id, url: `/blog/${post.id}/` })),
        ...hackerPosts.map(post => ({ ...post.data, id: post.id, app: 'hacker-typer' as const, category: 'Hacker Typer', url: `/hacker-typer/blog/${post.id}/` })),
    // Newest first; ties broken by id so listing order never depends on file-load order.
    ].sort((a, b) => Date.parse(b.publishDate) - Date.parse(a.publishDate) || a.id.localeCompare(b.id));
}
