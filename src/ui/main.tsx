/** Einstiegspunkt. Keine Netzwerkzugriffe, kein Service Worker, keine Telemetrie. */
import { render } from 'preact';
import { App } from './App';
import './styles.css';

const root = document.getElementById('app');
if (root) render(<App />, root);
