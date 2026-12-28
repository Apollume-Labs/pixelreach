import '@fontsource-variable/archivo/wdth.css';
import './ui/styles.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { startAutosave } from './state/store';
import { App } from './ui/App';

// The plan has been read from the link. A shorter address avoids sharing an old version.
if (location.hash) history.replaceState(null, '', location.pathname + location.search);
startAutosave();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
