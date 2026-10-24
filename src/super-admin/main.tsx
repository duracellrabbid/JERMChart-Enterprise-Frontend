import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '../index.css';
import { SuperAdminApp } from './SuperAdminApp';

const rootElement = document.getElementById('root');
if (rootElement) {
  createRoot(rootElement).render(
    <StrictMode>
      <SuperAdminApp />
    </StrictMode>
  );
}
