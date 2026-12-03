import { resolveProfileAgeAvatar } from '../../application/profileAgeAvatar';

type Props = {
  displayName: string;
  birthYear: number | null;
  size: number;
  eager?: boolean;
};

export function ProfileAgeAvatar({ displayName, birthYear, size, eager = false }: Props) {
  const avatar = resolveProfileAgeAvatar(birthYear);
  if (!avatar) return <>{displayName.trim().slice(0, 1)}</>;
  return (
    <img
      src={avatar.src}
      alt=""
      width={size}
      height={size}
      {...(eager ? { decoding: 'sync' as const } : { loading: 'lazy' as const })}
      aria-hidden="true"
      className="h-full w-full rounded-[inherit] object-cover"
      style={{ width: size, height: size }}
    />
  );
}
