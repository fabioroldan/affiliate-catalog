import { mountView } from 'omni-engine/framework/compiler/mounting.js';
import { AdminApp } from './admin-app.component.js';
import { adminStore } from './store.js';

const raiz = document.getElementById('app');
const app = new AdminApp();
mountView(app, raiz);
adminStore.cargar();
