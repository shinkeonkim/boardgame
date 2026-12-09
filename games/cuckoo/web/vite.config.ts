import { defineConfig } from 'vite';
import { gameViteConfig } from '@bg/web/vite';
import { meta } from '../meta';

export default defineConfig(gameViteConfig('cuckoo', { serverPort: 3038, devPort: 5210, meta }));
