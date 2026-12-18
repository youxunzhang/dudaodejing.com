import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

const articles = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/articles' }),
  schema: z.object({
    title: z.string(), description: z.string(), published: z.coerce.date(),
    updated: z.coerce.date().optional(), relatedChapters: z.array(z.number()).default([]),
    tags: z.array(z.string()).default([])
  })
});

export const collections = { articles };
