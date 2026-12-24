'use client';

import { useMotionValueEvent, useScroll } from 'motion/react';
import { useState } from 'react';

import { cn } from '~/lib/utils';

export function PostSections({ sections }: { sections: { id: string; title: string }[] }) {
  const [current, setCurrent] = useState<string>();
  const { scrollY } = useScroll();

  useMotionValueEvent(scrollY, 'change', () => {
    const passed = sections.findLast(({ id }) => {
      const heading = document.getElementById(id);
      return heading && heading.getBoundingClientRect().top < 64;
    });
    setCurrent(passed?.id);
  });

  return (
    <nav aria-label='In this post' className='-ml-4 hidden min-h-0 overflow-y-auto xl:block'>
      <ul className='text-sm leading-6'>
        {sections.map(({ id, title }) => (
          <li key={id}>
            <a
              href={`#${id}`}
              aria-current={id === current ? 'location' : undefined}
              className={cn(
                'focus-ring hover:text-foreground focus-visible:-outline-offset-2 flex items-baseline gap-3 py-1.5 transition-colors',
                id === current ? 'text-foreground' : 'text-muted-foreground',
              )}
            >
              <span
                aria-hidden='true'
                className={cn(
                  'bg-primary size-1 shrink-0 -translate-y-0.5 rounded-full transition-opacity',
                  id === current ? 'opacity-100' : 'opacity-0',
                )}
              />
              {title}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
