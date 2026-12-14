import React, { createContext, useCallback, useContext, useState } from 'react';
import {
  ProfilePhotoViewerModal,
  ProfilePhotoViewerPayload,
} from '../components/ProfilePhotoViewerModal';

interface ProfilePhotoViewerContextValue {
  openPhotoViewer: (payload: ProfilePhotoViewerPayload) => void;
  closePhotoViewer: () => void;
}

const ProfilePhotoViewerContext = createContext<ProfilePhotoViewerContextValue>({
  openPhotoViewer: () => {},
  closePhotoViewer: () => {},
});

export const ProfilePhotoViewerProvider: React.FC<{
  children: React.ReactNode;
}> = ({ children }) => {
  const [payload, setPayload] = useState<ProfilePhotoViewerPayload | null>(
    null
  );

  const openPhotoViewer = useCallback((next: ProfilePhotoViewerPayload) => {
    if (!next.imageUrl) return;
    setPayload(next);
  }, []);

  const closePhotoViewer = useCallback(() => {
    setPayload(null);
  }, []);

  return (
    <ProfilePhotoViewerContext.Provider
      value={{ openPhotoViewer, closePhotoViewer }}
    >
      {children}
      <ProfilePhotoViewerModal payload={payload} onClose={closePhotoViewer} />
    </ProfilePhotoViewerContext.Provider>
  );
};

export function useProfilePhotoViewer(): ProfilePhotoViewerContextValue {
  return useContext(ProfilePhotoViewerContext);
}
