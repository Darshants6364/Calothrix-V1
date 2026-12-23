import { useEffect, useState } from 'react';

interface TrainerAvatarProps {
  name: string;
  initials: string;
  avatarUrl?: string;
  className: string;
  textClassName?: string;
}

export function TrainerAvatar({
  name,
  initials,
  avatarUrl,
  className,
  textClassName = '',
}: TrainerAvatarProps) {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [avatarUrl]);

  const canShowImage =
    Boolean(avatarUrl) &&
    !imgFailed &&
    (avatarUrl!.startsWith('data:') ||
      avatarUrl!.startsWith('http') ||
      avatarUrl!.startsWith('blob:'));

  if (canShowImage) {
    return (
      <img
        src={avatarUrl}
        alt={name}
        referrerPolicy="no-referrer"
        onError={() => setImgFailed(true)}
        className={`${className} object-cover shrink-0`}
      />
    );
  }

  return (
    <div
      className={`${className} bg-primary text-on-primary flex items-center justify-center shrink-0 ${textClassName}`}
    >
      {initials}
    </div>
  );
}
