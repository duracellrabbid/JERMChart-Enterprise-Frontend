import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { useThemeStore } from '@client/store/useThemeStore';
import './index.css';
import { App } from './App';

useThemeStore.getState().initTheme('dark');

const rootElement = document.getElementById('root');
if (rootElement) {
  createRoot(rootElement).render(
    <StrictMode>
      <App />
    </StrictMode>
  );
}
