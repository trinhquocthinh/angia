import { resolveProfileAgeAvatar } from '../../application/profileAgeAvatar';

type Props = {
  displayName: string;
  birthYear: number | null;
  size: number;
};

export function ProfileAgeAvatar({ displayName, birthYear, size }: Props) {
  const avatar = resolveProfileAgeAvatar(birthYear);
  if (!avatar) return <>{displayName.trim().slice(0, 1)}</>;
  return (
    <img
      src={avatar.src}
      alt=""
      width={size}
      height={size}
      loading="lazy"
      aria-hidden="true"
      className="h-full w-full rounded-[inherit] object-cover"
    />
  );
}
