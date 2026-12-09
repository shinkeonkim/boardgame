import { defineConfig } from 'vite';
import { gameViteConfig } from '@bg/web/vite';
import { meta } from '../meta';

export default defineConfig(gameViteConfig('archive-clues', { serverPort: 3037, devPort: 5209, meta }));
