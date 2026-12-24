import { Gavel, Newspaper } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense, ViewTransition } from 'react';

import { EffectiveRscIcon } from '~/assets/icons/effective-rsc';
import { TetherIcon } from '~/assets/icons/tether';
import { ErrorBoundary } from '~/components/error-boundary';
import { ExternalLink } from '~/components/external-link';
import { InteractiveName } from '~/components/interactive-name';
import { Spinner } from '~/components/spinner';
import { Live } from '~/features/battleworld/components/live';
import { SecretWars } from '~/features/battleworld/components/secret-wars';
import { Story } from '~/features/battleworld/components/story';
import { getBlogMetadata } from '~/features/blog/functions/queries';
import { Contributions } from '~/features/github/components/contributions';
import { BASE_URL, FEED_ALTERNATE_TYPES, SITE_INTRO } from '~/lib/constants';
import { viewTransitionName } from '~/lib/utils';

// Hand-picked homepage articles, in display order.
const FEATURED_POST_SLUGS = [
  'the-true-nature-of-use-action-state',
  'introducing-effective-rsc',
  'the-auto-scroll-list-component',
];

export const metadata: Metadata = {
  alternates: {
    canonical: '/',
    types: FEED_ALTERNATE_TYPES,
  },
};

export default async function HomePage() {
  const posts = await getBlogMetadata();
  const featuredPosts = FEATURED_POST_SLUGS.map((slug) =>
    posts.find((post) => post.slug === slug),
  ).filter(Boolean);

  return (
    <Story
      backdrop={<Live />}
      className='space-y-[115svh] motion-reduce:space-y-24 motion-safe:xl:space-y-[90svh] [&>section]:max-w-120'
    >
      <script
        type='application/ld+json'
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            '@context': 'https://schema.org',
            '@type': 'Person',
            name: 'Nikhil S',
            url: BASE_URL,
            description: SITE_INTRO,
            jobTitle: 'Software Engineer',
            sameAs: [
              'https://github.com/nikhilsnayak',
              'https://x.com/_nikhilsnayak_',
              'https://www.linkedin.com/in/nikhilsnayak/',
            ],
          }).replace(/</g, '\\u003c'),
        }}
      />
      <header className='min-h-[60svh] pt-20 sm:pt-16'>
        <div className='max-w-116'>
          <p className='text-muted-foreground mb-5 font-mono text-sm'>hey, i'm</p>
          <h1>
            <span className='sr-only'>Nikhil S</span>
            <InteractiveName />
          </h1>
          <p className='mt-7 max-w-96 text-base leading-relaxed text-pretty sm:text-lg'>
            {SITE_INTRO}
          </p>
        </div>
      </header>

      <section aria-labelledby='building-heading'>
        <h2 id='building-heading' className='section-label mb-6'>
          things i've built
        </h2>
        <div className='space-y-[105svh] motion-reduce:space-y-24 motion-safe:xl:space-y-[60svh]'>
          <article data-moment={0.32}>
            <p className='flex items-center gap-2 font-mono text-xs'>
              <span className='bg-background inline-flex size-5 shrink-0 items-center justify-center rounded-[5px] shadow-sm dark:shadow-[0_1px_6px_oklch(1_0_0/0.14)]'>
                <EffectiveRscIcon className='size-3' />
              </span>
              effective-rsc
            </p>
            <h3 className='mt-4 text-2xl leading-snug tracking-tight text-pretty sm:text-3xl'>
              What if Effect handled the runtime behind RSC?
            </h3>
            <p className='text-muted-foreground mt-3 text-base leading-7 text-pretty'>
              Both clicked for me, so I wanted to see how they'd fit together. Still an experiment.
            </p>
            <div className='mt-5 flex flex-wrap gap-x-5 gap-y-2 text-sm'>
              <Link href='/blog/introducing-effective-rsc' prefetch={true} className='text-link'>
                the story
              </Link>
              <ExternalLink
                href='https://effective-rsc.nikhilsnayak.dev'
                aria-label='effective-rsc docs'
                className='text-link inline-flex items-center gap-1'
              >
                docs
              </ExternalLink>
              <ExternalLink
                href='https://github.com/nikhilsnayak/effective-rsc'
                aria-label='effective-rsc code on GitHub'
                className='text-link inline-flex items-center gap-1'
              >
                code
              </ExternalLink>
            </div>
          </article>
          <article data-moment={0.44}>
            <p className='flex items-center gap-2 font-mono text-xs'>
              <span className='bg-background inline-flex size-5 shrink-0 items-center justify-center rounded-[5px] shadow-sm dark:shadow-[0_1px_6px_oklch(1_0_0/0.14)]'>
                <TetherIcon className='size-3' />
              </span>
              Tether
            </p>
            <h3 className='mt-4 text-2xl leading-snug tracking-tight text-pretty sm:text-3xl'>
              What if a call felt like sharing a room?
            </h3>
            <p className='text-muted-foreground mt-3 text-base leading-7 text-pretty'>
              A little room for two people. You share a link, they knock, you let them in. Video,
              audio and chat go directly between your devices. No accounts.
            </p>
            <div className='mt-5 flex flex-wrap gap-x-5 gap-y-2 text-sm'>
              <ExternalLink
                href='https://tether.nikhilsnayak.dev'
                className='text-link inline-flex items-center gap-1'
              >
                try it
              </ExternalLink>
              <ExternalLink
                href='https://github.com/nikhilsnayak/tether'
                aria-label='Tether code on GitHub'
                className='text-link inline-flex items-center gap-1'
              >
                code
              </ExternalLink>
            </div>
          </article>
          <article data-moment={0.56}>
            <p className='flex items-center gap-2 font-mono text-xs'>
              <span className='bg-background inline-flex size-5 shrink-0 items-center justify-center rounded-[5px] shadow-sm dark:shadow-[0_1px_6px_oklch(1_0_0/0.14)]'>
                <Gavel className='size-3' aria-hidden='true' />
              </span>
              SellMyLot
            </p>
            <h3 className='mt-4 text-2xl leading-snug tracking-tight text-pretty sm:text-3xl'>
              What if anyone could run a live auction?
            </h3>
            <p className='text-muted-foreground mt-3 text-base leading-7 text-pretty'>
              Create one, share the link, and everyone bids live. A bid in the last 10 seconds sets
              the clock back to 10.
            </p>
            <div className='mt-5 flex flex-wrap gap-x-5 gap-y-2 text-sm'>
              <ExternalLink
                href='https://sellmylot.nikhilsnayak.workers.dev'
                className='text-link inline-flex items-center gap-1'
              >
                try it
              </ExternalLink>
              <ExternalLink
                href='https://github.com/nikhilsnayak/sellmylot'
                aria-label='SellMyLot code on GitHub'
                className='text-link inline-flex items-center gap-1'
              >
                code
              </ExternalLink>
            </div>
          </article>
          <article data-moment={0.68}>
            <p className='flex items-center gap-2 font-mono text-xs'>
              <span className='bg-background inline-flex size-5 shrink-0 items-center justify-center rounded-[5px] shadow-sm dark:shadow-[0_1px_6px_oklch(1_0_0/0.14)]'>
                <Newspaper className='size-3' aria-hidden='true' />
              </span>
              Broadside
            </p>
            <h3 className='mt-4 text-2xl leading-snug tracking-tight text-pretty sm:text-3xl'>
              What if emails and PDFs were just Effect UI?
            </h3>
            <p className='text-muted-foreground mt-3 text-base leading-7 text-pretty'>
              Ports of react-email and react-pdf, without the JSX. Tests check the output against
              the originals.
            </p>
            <div className='mt-5 flex flex-wrap gap-x-5 gap-y-2 text-sm'>
              <ExternalLink
                href='https://github.com/nikhilsnayak/broadside'
                aria-label='Broadside code on GitHub'
                className='text-link inline-flex items-center gap-1'
              >
                code
              </ExternalLink>
            </div>
          </article>
        </div>
      </section>

      <section data-moment={0.88} aria-labelledby='upstream-heading'>
        <h2 id='upstream-heading' className='section-label mb-6'>
          things i've run into
        </h2>
        <p className='text-muted-foreground mb-6 text-base leading-7 text-pretty'>
          These started as bugs I hit while building something. Some I fixed with a small PR. For
          the others, I put together a repro and opened an issue.
        </p>
        <ErrorBoundary
          fallback={
            <p className='text-muted-foreground text-sm'>
              Couldn't load these right now.{' '}
              <a
                href='https://github.com/nikhilsnayak'
                target='_blank'
                rel='noopener noreferrer'
                className='text-link'
              >
                Find me on GitHub.
              </a>
            </p>
          }
        >
          <Suspense fallback={<Spinner variant='ellipsis' />}>
            <Contributions />
          </Suspense>
        </ErrorBoundary>
      </section>

      <section data-moment={1.4} aria-labelledby='writing-heading'>
        <div className='mb-5 flex items-baseline justify-between gap-4'>
          <h2 id='writing-heading' className='section-label'>
            things i've written
          </h2>
          <Link href='/blog' className='text-link text-xs'>
            all writing
          </Link>
        </div>
        <ul className='divide-border divide-y'>
          {featuredPosts.map((post) => (
            <li key={post.slug}>
              <Link
                href={`/blog/${post.slug}`}
                prefetch={true}
                className='focus-ring group flex items-baseline justify-between gap-6 py-5'
              >
                <ViewTransition
                  name={viewTransitionName(post.slug)}
                  default='none'
                  share='article-title'
                >
                  <h3 className='text-sm leading-6 text-pretty underline-offset-4 group-hover:underline sm:text-base'>
                    {post.metadata.title}
                  </h3>
                </ViewTransition>
                <time
                  dateTime={post.metadata.publishedAt.toISOString()}
                  className='text-muted-foreground shrink-0 font-mono text-xs tabular-nums'
                >
                  {post.metadata.publishedAt.getFullYear()}
                </time>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section
        data-moment={1.56}
        aria-labelledby='about-heading'
        className='mb-[320svh] motion-reduce:mb-[80svh] motion-safe:xl:mb-[300svh]'
      >
        <h2 id='about-heading' className='section-label mb-6'>
          a little about me
        </h2>
        <div className='text-muted-foreground space-y-4 text-base leading-7 text-pretty'>
          <p>
            I studied electronics, discovered C in my first semester, and spent lockdown learning
            Python on an old laptop. Somehow I ended up a React nerd.{' '}
            <Link
              href='/blog/2-years-into-software-engineering'
              prefetch={true}
              className='text-link'
            >
              There's a longer version.
            </Link>
          </p>
          <p>
            I'm based in India and work at{' '}
            <a
              href='https://www.codecrafttech.com/'
              target='_blank'
              rel='noopener noreferrer'
              className='text-link'
            >
              CodeCraft
            </a>
            .
          </p>
        </div>
      </section>

      <SecretWars />
    </Story>
  );
}
