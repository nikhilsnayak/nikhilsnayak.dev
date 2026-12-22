import { getBlogMetadata } from '~/features/blog/functions/queries';
import { BASE_URL, FEED_PATH } from '~/lib/constants';

function escapeXml(value: string) {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}

export async function GET() {
  const blog = await getBlogMetadata();

  const items = blog.map((post) => {
    const url = `${BASE_URL}/blog/${post.slug}`;
    return `    <item>
      <title>${escapeXml(post.metadata.title)}</title>
      <link>${url}</link>
      <guid isPermaLink="true">${url}</guid>
      <description>${escapeXml(post.metadata.summary || '')}</description>
      <pubDate>${post.metadata.publishedAt.toUTCString()}</pubDate>
    </item>`;
  });

  const lastBuildDate = blog
    .map((post) => post.metadata.updatedAt ?? post.metadata.publishedAt)
    .reduce((latest, date) => (date > latest ? date : latest));

  const rssFeed = `<?xml version="1.0" encoding="UTF-8" ?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>Nikhil S - Writing</title>
    <link>${BASE_URL}</link>
    <description>Latest writing by Nikhil S</description>
    <language>en</language>
    <lastBuildDate>${lastBuildDate.toUTCString()}</lastBuildDate>
    <atom:link href="${BASE_URL}${FEED_PATH}" rel="self" type="application/rss+xml" />
${items.join('\n')}
  </channel>
</rss>`;

  return new Response(rssFeed, {
    headers: {
      'Content-Type': 'text/xml; charset=utf-8',
    },
  });
}
