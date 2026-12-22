import { useQuery } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { authApi } from '../api';

export function ProfileAvatar({ user, className = '', onLoadError, hasPhoto, loadPhoto }) {
  const [photoUrl, setPhotoUrl] = useState('');
  const onLoadErrorRef = useRef(onLoadError);
  const loadPhotoRef = useRef(loadPhoto);
  const initials = (user?.displayName || user?.fullName)?.trim()?.charAt(0)?.toUpperCase() || 'U';
  const shouldLoadPhoto = hasPhoto ?? Boolean(user?.profilePhoto?.uploadedAt);
  const uploadedAt = user?.profilePhoto?.uploadedAt;
  const photoKey = user?.userId && uploadedAt
    ? `${user.userId}:${uploadedAt}`
    : user?.userId || uploadedAt;

  useEffect(() => {
    onLoadErrorRef.current = onLoadError;
    loadPhotoRef.current = loadPhoto;
  }, [onLoadError, loadPhoto]);

  const photoQuery = useQuery({
    queryKey: ['profile-photo', photoKey],
    queryFn: () => (loadPhotoRef.current || authApi.getProfilePhotoBlob)(),
    enabled: shouldLoadPhoto && Boolean(photoKey),
    staleTime: 5 * 60 * 1000,
  });

  useEffect(() => {
    if (!shouldLoadPhoto || !photoQuery.data) {
      setPhotoUrl('');
      return undefined;
    }

    const objectUrl = URL.createObjectURL(photoQuery.data);
    setPhotoUrl(objectUrl);
    return () => {
      URL.revokeObjectURL(objectUrl);
    };
  }, [photoQuery.data, shouldLoadPhoto]);

  useEffect(() => {
    if (photoQuery.error) onLoadErrorRef.current?.(photoQuery.error);
  }, [photoQuery.error]);

  return (
    <div
      title={shouldLoadPhoto && photoQuery.error ? 'Profile photo could not be loaded.' : undefined}
      className={`grid shrink-0 place-items-center overflow-hidden rounded-full bg-[var(--color-accent)]/15 text-sm font-semibold text-[var(--color-accent)] ${className}`}
    >
      {photoUrl ? (
        <img src={photoUrl} alt="" className="h-full w-full object-cover" />
      ) : (
        initials
      )}
    </div>
  );
}
