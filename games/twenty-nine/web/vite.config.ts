import { defineConfig } from 'vite';
import { gameViteConfig } from '@bg/web/vite';
import { meta } from '../meta';

export default defineConfig(gameViteConfig('twenty-nine', { serverPort: 3033, devPort: 5205, meta }));
