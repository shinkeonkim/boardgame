import { defineConfig } from 'vite';
import { gameViteConfig } from '@bg/web/vite';
import { meta } from '../meta';

export default defineConfig(gameViteConfig('nine-mens-morris', { serverPort: 3041, devPort: 5213, meta }));
