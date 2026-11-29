import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './ui/app/App';
import { Showcase } from './ui/showcase/Showcase';

function isShowcaseRoute(): boolean {
  return window.location.hash.startsWith('#showcase');
}

function RootRouter() {
  const [showcase, setShowcase] = useState<boolean>(isShowcaseRoute);

  useEffect(() => {
    const onHashChange = () => setShowcase(isShowcaseRoute());
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  return showcase ? <Showcase /> : <App />;
}

const rootEl = document.getElementById('root');
if (!rootEl) {
  throw new Error('Missing #root element in index.html');
}

createRoot(rootEl).render(
  <StrictMode>
    <RootRouter />
  </StrictMode>,
);
