import { getBlogMetadata } from '~/features/blog/functions/queries';
import { BASE_URL } from '~/lib/constants';

export default async function sitemap() {
  const blog = await getBlogMetadata();
  const posts = blog.map((post) => ({
    url: `${BASE_URL}/blog/${post.slug}`,
    lastModified: post.metadata.updatedAt ?? post.metadata.publishedAt,
  }));
  // The homepage and /blog list posts, so they change when a post does.
  const latestPost = posts
    .map((post) => post.lastModified)
    .reduce((latest, date) => (date > latest ? date : latest));

  return [
    { url: BASE_URL, lastModified: latestPost },
    { url: `${BASE_URL}/blog`, lastModified: latestPost },
    ...posts,
  ];
}
