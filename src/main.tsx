import {createRoot} from 'react-dom/client';
import App from './App';
import {ProfilePhotoViewerProvider} from './context/ProfilePhotoViewerContext';
import {initAppUpdateMonitor} from './services/appUpdateService';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <ProfilePhotoViewerProvider>
    <App />
  </ProfilePhotoViewerProvider>
);

initAppUpdateMonitor();
