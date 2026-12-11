import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

describe('Dual MPA Entrypoint & Anti-Crawling Configuration', () => {
  const rootDir = path.resolve(__dirname, '../../..');

  it('provides a robots.txt disallowing crawling on super-admin routes', () => {
    const robotsPath = path.resolve(rootDir, 'public/robots.txt');
    expect(fs.existsSync(robotsPath)).toBe(true);
    const content = fs.readFileSync(robotsPath, 'utf-8');
    expect(content).toContain('User-agent: *');
    expect(content).toContain('Disallow: /super-admin');
  });

  it('provides super-admin.html with strict anti-crawling meta tags and isolated mount point', () => {
    const htmlPath = path.resolve(rootDir, 'super-admin.html');
    expect(fs.existsSync(htmlPath)).toBe(true);
    const content = fs.readFileSync(htmlPath, 'utf-8');
    expect(content).toContain('name="robots"');
    expect(content).toContain('noindex, nofollow, noarchive');
    expect(content).toContain('src="/src/super-admin/main.tsx"');
    expect(content).toContain('id="root"');
  });

  it('configures vite rollupOptions with dual entry points for main and super-admin', async () => {
    const viteConfigPath = path.resolve(rootDir, 'vite.config.ts');
    const content = fs.readFileSync(viteConfigPath, 'utf-8');
    expect(content).toContain('superAdmin');
    expect(content).toContain('super-admin.html');
  });

  it('configures vite chunking strategy and warning limit for vendor dependencies', () => {
    const viteConfigPath = path.resolve(rootDir, 'vite.config.ts');
    const content = fs.readFileSync(viteConfigPath, 'utf-8');
    expect(content).toContain('chunkSizeWarningLimit: 1500');
    expect(content).toContain('vendor-heic');
    expect(content).toContain('vendor-excel');
    expect(content).toContain('vendor-export');
    expect(content).toContain('vendor-diagram');
  });

  it('configures nginx with prefix location /super-admin to support subpaths and 55m upload limit', () => {
    const nginxPath = path.resolve(rootDir, 'nginx.conf');
    const content = fs.readFileSync(nginxPath, 'utf-8');
    expect(content.includes('location /super-admin {')).toBe(true);
    expect(content.includes('location = /super-admin {')).toBe(false);
    expect(content.includes('client_max_body_size 55m;')).toBe(true);
  });

  it('configures vite dev server with super-admin rewrite middleware', () => {
    const viteConfigPath = path.resolve(rootDir, 'vite.config.ts');
    const content = fs.readFileSync(viteConfigPath, 'utf-8');
    expect(content.includes('super-admin-dev-rewrite')).toBe(true);
  });

  it('decouples primary CTA tokens from warning amber in src/index.css while preserving Chancery gold seal', () => {
    const indexCssPath = path.resolve(rootDir, 'src/index.css');
    const content = fs.readFileSync(indexCssPath, 'utf-8');
    expect(content).toContain('@import "../client/src/styles/theme.css";');
    expect(content).toContain('--accent-primary: #1e293b;');
    expect(content).toContain('--accent-primary-hover: #0f172a;');
    expect(content).toContain('--accent-primary-fg: #ffffff;');
    expect(content).toContain('--accent-primary: #e2e8f0;');
    expect(content).toContain('--accent-primary-hover: #f8fafc;');
    expect(content).toContain('--accent-primary-fg: #07090e;');
    expect(content).not.toContain('--accent-primary: #b45309;');
    expect(content).not.toContain('--accent-primary: #d97706;');
    expect(content).toContain('--color-chancery-gold');
    expect(content).toContain('.chancery-seal');
  });
});
