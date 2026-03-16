import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync } from 'fs';
import { join } from 'path';

/**
 * Security-focused tests (OWASP alignment).
 * Assertions run against source index.html (Vite preserves meta tags into dist).
 */
describe('Security (OWASP)', () => {
  const indexPath = join(process.cwd(), 'index.html');

  it('A05: index.html includes Content-Security-Policy meta tag', () => {
    const html = readFileSync(indexPath, 'utf-8');
    expect(html).toMatch(/<meta[^>]+http-equiv=["']Content-Security-Policy["'][^>]*>/i);
    expect(html).toContain("default-src 'self'");
    expect(html).toContain("frame-ancestors 'none'");
  });

  it('A05: index.html includes X-Content-Type-Options nosniff', () => {
    const html = readFileSync(indexPath, 'utf-8');
    expect(html).toMatch(/X-Content-Type-Options.*nosniff/i);
  });

  it('A05: index.html includes Referrer-Policy', () => {
    const html = readFileSync(indexPath, 'utf-8');
    expect(html).toMatch(/Referrer-Policy/i);
  });

  it('A03: no dangerouslySetInnerHTML in src (XSS)', () => {
    const srcDir = join(process.cwd(), 'src');
    const walk = (dir: string): string[] => {
      const entries = readdirSync(dir, { withFileTypes: true });
      const files: string[] = [];
      for (const e of entries) {
        const full = join(dir, e.name);
        if (e.isDirectory() && e.name !== 'test') files.push(...walk(full));
        else if (e.isFile() && (e.name.endsWith('.tsx') || e.name.endsWith('.ts'))) files.push(full);
      }
      return files;
    };
    for (const file of walk(srcDir)) {
      const content = readFileSync(file, 'utf-8');
      expect(content, file).not.toMatch(/dangerouslySetInnerHTML/);
    }
  });
});
