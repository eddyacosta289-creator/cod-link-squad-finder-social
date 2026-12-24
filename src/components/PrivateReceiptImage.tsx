import React, { useEffect, useState } from 'react';
import {
  isPrivateReceiptUrlRef,
  resolvePaymentReceiptDisplayUrl,
} from '../services/mediaStorageService';

interface PrivateReceiptImageProps {
  src: string;
  alt: string;
  className?: string;
  referrerPolicy?: React.HTMLAttributeReferrerPolicy;
}

export const PrivateReceiptImage: React.FC<PrivateReceiptImageProps> = ({
  src,
  alt,
  className,
  referrerPolicy = 'no-referrer',
}) => {
  const needsSignedUrl = isPrivateReceiptUrlRef(src);
  const [resolvedSrc, setResolvedSrc] = useState<string>(() =>
    needsSignedUrl ? '' : src
  );
  const [status, setStatus] = useState<'loading' | 'loaded' | 'error'>(() =>
    !src ? 'error' : needsSignedUrl ? 'loading' : 'loaded'
  );

  useEffect(() => {
    let active = true;
    if (!src) {
      setResolvedSrc('');
      setStatus('error');
      return;
    }
    if (!isPrivateReceiptUrlRef(src)) {
      setResolvedSrc(src);
      setStatus('loaded');
      return;
    }
    setStatus('loading');
    resolvePaymentReceiptDisplayUrl(src)
      .then((url) => {
        if (!active) return;
        if (url) {
          setResolvedSrc(url);
          setStatus('loaded');
        } else {
          setResolvedSrc('');
          setStatus('error');
        }
      })
      .catch(() => {
        if (!active) return;
        setResolvedSrc('');
        setStatus('error');
      });
    return () => {
      active = false;
    };
  }, [src]);

  if (status === 'loading') {
    return (
      <div
        className={`bg-[#14181F] border border-[#242A34] animate-pulse ${className ?? ''}`}
        aria-label={alt}
      />
    );
  }

  if (status === 'error' || !resolvedSrc) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`bg-[#14181F] border border-[#2A303D] text-[#9CA3AF] flex items-center justify-center text-[10px] font-medium px-2 text-center ${className ?? ''}`}
      >
        Sin acceso
      </div>
    );
  }

  return (
    <img
      src={resolvedSrc}
      alt={alt}
      referrerPolicy={referrerPolicy}
      className={className}
      onError={() => setStatus('error')}
    />
  );
};
