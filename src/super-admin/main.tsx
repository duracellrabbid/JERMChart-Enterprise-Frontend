import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { useThemeStore } from '@client/store/useThemeStore';
import '../index.css';
import { SuperAdminApp } from './SuperAdminApp';

useThemeStore.getState().initTheme('dark');

const rootElement = document.getElementById('root');
if (rootElement) {
  createRoot(rootElement).render(
    <StrictMode>
      <SuperAdminApp />
    </StrictMode>
  );
}
