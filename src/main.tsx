import {createRoot} from 'react-dom/client';
import App from './App';
import {ProfilePhotoViewerProvider} from './context/ProfilePhotoViewerContext';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <ProfilePhotoViewerProvider>
    <App />
  </ProfilePhotoViewerProvider>
);

if ('serviceWorker' in navigator && window.isSecureContext) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => {});
  });
}
