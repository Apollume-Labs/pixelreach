import '@fontsource-variable/archivo/wdth.css';
import './ui/styles.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { followLinks, startAutosave } from './state/store';
import { App } from './ui/App';

startAutosave();
followLinks();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
