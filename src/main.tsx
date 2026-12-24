import {createRoot} from 'react-dom/client';
import App from './App';
import {LanguageProvider} from './context/LanguageContext';
import {ProfilePhotoViewerProvider} from './context/ProfilePhotoViewerContext';
import {RewardCelebrationProvider} from './context/RewardCelebrationContext';
import {initAppUpdateMonitor} from './services/appUpdateService';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <LanguageProvider>
    <ProfilePhotoViewerProvider>
      <RewardCelebrationProvider>
        <App />
      </RewardCelebrationProvider>
    </ProfilePhotoViewerProvider>
  </LanguageProvider>
);

initAppUpdateMonitor();
