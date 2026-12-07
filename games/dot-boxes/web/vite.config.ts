import { defineConfig } from 'vite';
import { gameViteConfig } from '@bg/web/vite';
import { meta } from '../meta';

export default defineConfig(gameViteConfig('dot-boxes', { serverPort: 3031, devPort: 5203, meta }));
