/** Expanded-view entrypoint (owned by lead). */
import '../styles/tokens.css';
import { api } from '../api/client.ts';
import { createBoard } from '../board/index.ts';
import { startApp } from '../ui/app.ts';

const root = document.getElementById('app');
if (root) {
  startApp({ root, api, createBoard });
}
