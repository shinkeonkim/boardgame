import { defineConfig } from 'vite';
import { gameViteConfig } from '@bg/web/vite';
import { meta } from '../meta';

export default defineConfig(gameViteConfig('oh-hell', { serverPort: 3036, devPort: 5208, meta }));
