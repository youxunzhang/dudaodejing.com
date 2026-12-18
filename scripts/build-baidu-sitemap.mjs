import { copyFile } from 'node:fs/promises';

const source = new URL('../dist/sitemap-0.xml', import.meta.url);
const destination = new URL('../dist/sitemap-baidu.xml', import.meta.url);

try {
  await copyFile(source, destination);
  console.log('Created dist/sitemap-baidu.xml for direct search-engine submission.');
} catch (error) {
  console.error('Could not create the Baidu sitemap. Astro did not produce dist/sitemap-0.xml.');
  throw error;
}
