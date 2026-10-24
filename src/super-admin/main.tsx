import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '../index.css';

export const SuperAdminPlaceholder: React.FC = () => (
  <div className="flex min-h-screen w-full items-center justify-center bg-[#07090e] text-slate-100">
    <div className="rounded-sm border border-[#1e2638] bg-[#0c1017] p-8 shadow-2xl">
      <h1 className="font-chancery text-lg font-bold text-amber-500">JERMChart Platform Administration</h1>
      <p className="mt-2 text-xs text-slate-400">Restricted Platform Operations Console</p>
    </div>
  </div>
);

const rootElement = document.getElementById('root');
if (rootElement) {
  createRoot(rootElement).render(
    <StrictMode>
      <SuperAdminPlaceholder />
    </StrictMode>
  );
}
