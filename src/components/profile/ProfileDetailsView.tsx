import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Camera, ChevronDown } from 'lucide-react';
import { useCalothrix } from '../../context/CalothrixContext';
import type { UserProfile } from '../../types/calothrix';
import {
  formatSignedWeightDelta,
  formatWeight,
  getWeightUnit,
  unitToKg,
} from '../../utils/units';
import { isAllowedImageFile } from '../../utils/recipeMedia';

interface ProfileDetailsViewProps {
  onBack: () => void;
  initialEditing?: boolean;
}

const ACTIVITY_OPTIONS = [
  'Light (1–2x / wk)',
  'Moderate (3x / wk)',
  'Active (4–5x / wk)',
  'Very active (6–7x / wk)',
];

export function ProfileDetailsView({
  onBack,
  initialEditing = false,
}: ProfileDetailsViewProps) {
  const {
    userProfile,
    updateUserProfile,
    goals,
    latestWeight,
    todayISO,
    addWeightEntry,
    navigateTo,
    showToast,
  } = useCalothrix();

  const [isEditing, setIsEditing] = useState(initialEditing);
  const [avatarFailed, setAvatarFailed] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const weightUnit = getWeightUnit(userProfile.units);

  const [name, setName] = useState(userProfile.name);
  const [username, setUsername] = useState(userProfile.handle);
  const [gender, setGender] = useState<UserProfile['gender']>(userProfile.gender);
  const [dob, setDob] = useState(userProfile.dob);
  const [height, setHeight] = useState(userProfile.height);
  const [weight, setWeight] = useState(
    latestWeight !== null ? formatWeight(latestWeight, weightUnit) : ''
  );
  const [activityLevel, setActivityLevel] = useState(userProfile.activityLevel);
  const [country, setCountry] = useState(userProfile.country ?? '');

  useEffect(() => {
    if (!isEditing) {
      setName(userProfile.name);
      setUsername(userProfile.handle);
      setGender(userProfile.gender);
      setDob(userProfile.dob);
      setHeight(userProfile.height);
      setWeight(latestWeight !== null ? formatWeight(latestWeight, weightUnit) : '');
      setActivityLevel(userProfile.activityLevel);
      setCountry(userProfile.country ?? '');
    }
  }, [isEditing, userProfile, latestWeight, weightUnit]);

  useEffect(() => {
    setAvatarFailed(false);
  }, [userProfile.avatarUrl]);

  const initials = (name || userProfile.name)
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');

  const weightDelta =
    latestWeight !== null && goals.weightStartKg !== null
      ? latestWeight - goals.weightStartKg
      : null;
  const formattedWeightDelta =
    weightDelta !== null ? formatSignedWeightDelta(weightDelta, weightUnit) : 'Not set';

  const handleToggleEdit = () => {
    if (!isEditing) {
      setIsEditing(true);
      return;
    }

    const cleanedWeight = weight.trim();
    const parsedDisplayWeight = cleanedWeight
      ? parseFloat(cleanedWeight.replace(/[^\d.]/g, ''))
      : NaN;
    const parsedWeightKg = Number.isFinite(parsedDisplayWeight)
      ? unitToKg(parsedDisplayWeight, weightUnit)
      : NaN;
    if (cleanedWeight !== '' && (!Number.isFinite(parsedWeightKg) || parsedWeightKg < 20 || parsedWeightKg > 350)) {
      showToast(
        weightUnit === 'lb'
          ? 'Enter a weight between 44 and 770 lb'
          : 'Enter a weight between 20 and 350 kg'
      );
      return;
    }

    const trimmedName = name.trim() || userProfile.name;
    const rawHandle = username.trim() || userProfile.handle;
    const normalizedHandle = rawHandle.startsWith('@') ? rawHandle : `@${rawHandle}`;
    const trimmedDob = dob.trim();
    const trimmedHeight = height.trim();

    updateUserProfile({
      name: trimmedName,
      handle: normalizedHandle,
      gender,
      dob: trimmedDob,
      height: trimmedHeight,
      activityLevel,
      country: country.trim() || undefined,
    });

    if (
      Number.isFinite(parsedWeightKg) &&
      (latestWeight === null || Math.abs(parsedWeightKg - latestWeight) >= 0.05)
    ) {
      addWeightEntry(Number(parsedWeightKg.toFixed(1)), todayISO);
    }

    setName(trimmedName);
    setUsername(normalizedHandle);
    setDob(trimmedDob);
    setHeight(trimmedHeight);
    if (Number.isFinite(parsedWeightKg)) {
      setWeight(formatWeight(parsedWeightKg, weightUnit));
    } else {
      setWeight(latestWeight !== null ? formatWeight(latestWeight, weightUnit) : '');
    }

    setIsEditing(false);
    showToast('Profile details saved');
  };

  const handlePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!isAllowedImageFile(file)) {
      showToast('Please choose an image file');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      showToast('Profile photo must be 10 MB or less');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const raw = typeof reader.result === 'string' ? reader.result : '';
      if (!raw) return;
      const img = new Image();
      img.onerror = () => {
        updateUserProfile({ avatarUrl: raw });
        setAvatarFailed(false);
        showToast('Profile photo updated');
      };
      img.onload = () => {
        const maxSide = 512;
        const scale = Math.min(1, maxSide / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
        canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
        const ctx = canvas.getContext('2d');
        const nextUrl = ctx
          ? (ctx.drawImage(img, 0, 0, canvas.width, canvas.height), canvas.toDataURL('image/jpeg', 0.8))
          : raw;
        updateUserProfile({ avatarUrl: nextUrl });
        setAvatarFailed(false);
        showToast('Profile photo updated');
      };
      img.src = raw;
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="min-h-[100dvh] overflow-x-clip bg-surface-page text-on-surface flex flex-col">
      <div className="min-h-[100dvh] w-full max-w-md lg:max-w-3xl mx-auto flex flex-col relative">
        {/* Top Header */}
        <header className="sticky top-0 z-20 bg-surface-page/95 backdrop-blur-md border-b border-outline-variant px-4 sm:px-5 lg:px-8 pt-[max(1rem,env(safe-area-inset-top))] pb-2.5 grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back to Profile"
            className="justify-self-start w-11 h-11 rounded-full border border-outline-variant bg-surface flex items-center justify-center text-on-surface hover:bg-surface-container-low active:scale-95 transition-all duration-100 shrink-0"
          >
            <ArrowLeft className="w-5 h-5" aria-hidden="true" />
          </button>

          <h1 className="justify-self-center font-title text-base sm:text-lg font-semibold text-on-surface truncate max-w-full text-center">
            Personal details
          </h1>

          <button
            type="button"
            onClick={handleToggleEdit}
            className={`justify-self-end px-4 min-h-[44px] rounded-full font-label text-sm font-semibold active:scale-95 transition-all duration-100 shrink-0 ${
              isEditing
                ? 'bg-primary text-on-primary hover:bg-secondary'
                : 'border border-outline-variant bg-surface text-on-surface hover:bg-surface-container-low'
            }`}
          >
            {isEditing ? 'Save' : 'Edit'}
          </button>
        </header>

        {/* Main Content */}
        <main className="flex-1 px-4 sm:px-5 lg:px-8 pt-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] flex flex-col gap-4">
          {/* Avatar Summary */}
          <section aria-label="Profile photo" className="flex flex-col items-center gap-2 py-1">
            <div className="relative">
              {!avatarFailed && userProfile.avatarUrl ? (
                <img
                  src={userProfile.avatarUrl}
                  alt={`${userProfile.name} profile photo`}
                  referrerPolicy="no-referrer"
                  onError={() => setAvatarFailed(true)}
                  className="w-20 h-20 rounded-full object-cover border border-outline-variant"
                />
              ) : (
                <span className="w-20 h-20 rounded-full bg-primary text-on-primary border border-outline-variant flex items-center justify-center font-headline text-2xl font-bold">
                  {initials || 'AM'}
                </span>
              )}

              {isEditing && (
                <>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handlePhotoChange}
                    className="hidden"
                    aria-label="Upload profile photo"
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    aria-label="Change profile photo"
                    className="absolute -bottom-1 -right-1 w-11 h-11 rounded-full bg-primary text-on-primary border-2 border-surface-page flex items-center justify-center active:scale-95 transition-transform"
                  >
                    <Camera className="w-4 h-4" aria-hidden="true" />
                  </button>
                </>
              )}
            </div>

            <div className="flex flex-col items-center gap-1 text-center">
              <h2 className="font-headline text-xl font-semibold leading-[26px] tracking-[-0.15px] text-on-surface">
                {userProfile.name}
              </h2>
              <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-primary text-on-primary font-label text-[11px] font-medium leading-[14px] tracking-[0.25px]">
                {userProfile.plan}
              </span>
              <button
                type="button"
                onClick={() => navigateTo('weight', { returnTo: 'today' })}
                className={`mt-1 inline-flex items-center min-h-[44px] px-3.5 py-1.5 rounded-lg bg-surface border border-outline-variant font-title text-[15px] font-semibold tabular-nums hover:bg-surface-container-low transition-colors ${
                  weightDelta === null
                    ? 'text-on-surface-variant'
                    : (goals.weightGoalType === 'Gain weight'
                        ? weightDelta >= 0
                        : weightDelta <= 0)
                    ? 'text-brand-green'
                    : 'text-brand-coral'
                }`}
              >
                {formattedWeightDelta}
              </button>
            </div>
          </section>

          {/* Account Info */}
          <section aria-label="Account details" className="flex flex-col gap-1.5">
            <h3 className="font-title text-lg font-semibold text-on-surface">Account</h3>

            <div className="rounded-[20px] bg-surface border border-outline-variant divide-y divide-outline-variant overflow-hidden">
              <div className="px-4 py-3 flex items-center justify-between gap-3 sm:gap-4">
                <span className="font-title text-[14px] sm:text-[15px] font-semibold text-on-surface-variant min-w-0">
                  Name
                </span>
                {isEditing ? (
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    aria-label="Name"
                    className="min-w-0 flex-1 max-w-[55%] min-h-[44px] text-right font-title text-base sm:text-[15px] font-semibold text-on-surface bg-surface-container-low border border-outline-variant rounded-lg px-2.5 py-1.5 focus:outline-none focus:border-primary"
                  />
                ) : (
                  <span className="font-title text-[15px] font-semibold text-on-surface text-right truncate">
                    {userProfile.name}
                  </span>
                )}
              </div>

              <div className="px-4 py-3 flex items-center justify-between gap-3 sm:gap-4">
                <span className="font-title text-[14px] sm:text-[15px] font-semibold text-on-surface-variant min-w-0">
                  Username
                </span>
                {isEditing ? (
                  <input
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    aria-label="Username"
                    className="min-w-0 flex-1 max-w-[55%] min-h-[44px] text-right font-title text-base sm:text-[15px] font-semibold text-on-surface bg-surface-container-low border border-outline-variant rounded-lg px-2.5 py-1.5 focus:outline-none focus:border-primary"
                  />
                ) : (
                  <span className="font-title text-[15px] font-semibold text-on-surface text-right truncate">
                    {userProfile.handle}
                  </span>
                )}
              </div>

              <div className="px-4 py-3 flex items-center justify-between gap-3 sm:gap-4">
                <span className="font-title text-[14px] sm:text-[15px] font-semibold text-on-surface-variant min-w-0">
                  Email
                </span>
                <span className="font-title text-[15px] font-semibold text-on-surface text-right truncate">
                  {userProfile.email}
                </span>
              </div>

              <div className="px-4 py-3 flex items-center justify-between gap-3 sm:gap-4">
                <span className="font-title text-[14px] sm:text-[15px] font-semibold text-on-surface-variant min-w-0">
                  Country
                </span>
                {isEditing ? (
                  <input
                    type="text"
                    value={country}
                    onChange={(e) => setCountry(e.target.value)}
                    placeholder="Country"
                    aria-label="Country"
                    className="min-w-0 flex-1 max-w-[55%] min-h-[44px] text-right font-title text-base sm:text-[15px] font-semibold text-on-surface bg-surface-container-low border border-outline-variant rounded-lg px-2.5 py-1.5 focus:outline-none focus:border-primary"
                  />
                ) : (
                  <span className="font-title text-[15px] font-semibold text-on-surface text-right truncate">
                    {userProfile.country || 'Not set'}
                  </span>
                )}
              </div>

              <div className="px-4 py-3 flex items-center justify-between gap-3 sm:gap-4">
                <span className="font-title text-[14px] sm:text-[15px] font-semibold text-on-surface-variant min-w-0">
                  Member since
                </span>
                <span className="font-title text-[15px] font-semibold text-on-surface text-right shrink-0">
                  {userProfile.memberSinceFull}
                </span>
              </div>
            </div>
          </section>

          {/* Body Details */}
          <section aria-label="Body details" className="flex flex-col gap-1.5">
            <h3 className="font-title text-lg font-semibold text-on-surface">
              Body &amp; profile
            </h3>

            <div className="rounded-[20px] bg-surface border border-outline-variant divide-y divide-outline-variant overflow-hidden">
              <div className="px-4 py-3 flex items-center justify-between gap-3 sm:gap-4">
                <span className="font-title text-[14px] sm:text-[15px] font-semibold text-on-surface-variant min-w-0">
                  Gender
                </span>
                {isEditing ? (
                  <div className="relative min-w-0 max-w-[55%] shrink-0">
                    <select
                      value={gender}
                      onChange={(e) => setGender(e.target.value as UserProfile['gender'])}
                      aria-label="Gender"
                      className="w-full min-h-[44px] appearance-none truncate font-title text-base sm:text-[15px] font-semibold text-on-surface bg-surface-container-low border border-outline-variant rounded-lg pl-3 pr-8 py-1.5 focus:outline-none focus:border-primary cursor-pointer"
                    >
                      <option value="Male">Male</option>
                      <option value="Female">Female</option>
                      <option value="Other">Other</option>
                    </select>
                    <ChevronDown
                      className="w-4 h-4 text-on-surface-variant pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2"
                      aria-hidden="true"
                    />
                  </div>
                ) : (
                  <span className="font-title text-[15px] font-semibold text-on-surface text-right shrink-0">
                    {userProfile.gender}
                  </span>
                )}
              </div>

              <div className="px-4 py-3 flex items-center justify-between gap-3 sm:gap-4">
                <span className="font-title text-[14px] sm:text-[15px] font-semibold text-on-surface-variant min-w-0">
                  Date of birth
                </span>
                {isEditing ? (
                  <input
                    type="text"
                    value={dob}
                    onChange={(e) => setDob(e.target.value)}
                    placeholder="e.g. 14 Aug 1996"
                    aria-label="Date of birth"
                    className="w-32 min-[380px]:w-36 min-h-[44px] shrink-0 text-right font-title text-base sm:text-[15px] font-semibold text-on-surface bg-surface-container-low border border-outline-variant rounded-lg px-2.5 py-1.5 focus:outline-none focus:border-primary"
                  />
                ) : (
                  <span className="font-title text-[15px] font-semibold text-on-surface text-right tabular-nums shrink-0">
                    {userProfile.dob || 'Not set'}
                  </span>
                )}
              </div>

              <div className="px-4 py-3 flex items-center justify-between gap-3 sm:gap-4">
                <span className="font-title text-[14px] sm:text-[15px] font-semibold text-on-surface-variant min-w-0">
                  Height
                </span>
                {isEditing ? (
                  <input
                    type="text"
                    value={height}
                    onChange={(e) => setHeight(e.target.value)}
                    placeholder="e.g. 178 cm"
                    aria-label="Height"
                    className="w-24 min-[380px]:w-28 min-h-[44px] shrink-0 text-right font-title text-base sm:text-[15px] font-semibold text-on-surface bg-surface-container-low border border-outline-variant rounded-lg px-2.5 py-1.5 focus:outline-none focus:border-primary"
                  />
                ) : (
                  <span className="font-title text-[15px] font-semibold text-on-surface text-right tabular-nums shrink-0">
                    {userProfile.height || 'Not set'}
                  </span>
                )}
              </div>

              <div className="px-4 py-3 flex items-center justify-between gap-3 sm:gap-4">
                <span className="font-title text-[14px] sm:text-[15px] font-semibold text-on-surface-variant min-w-0">
                  Current weight
                </span>
                {isEditing ? (
                  <input
                    type="text"
                    inputMode="decimal"
                    value={weight}
                    onChange={(e) => setWeight(e.target.value)}
                    placeholder={`Enter ${weightUnit}`}
                    aria-label="Current weight"
                    className="w-24 min-[380px]:w-28 min-h-[44px] shrink-0 text-right font-title text-base sm:text-[15px] font-semibold text-on-surface bg-surface-container-low border border-outline-variant rounded-lg px-2.5 py-1.5 focus:outline-none focus:border-primary"
                  />
                ) : (
                  <span className="font-title text-[15px] font-semibold text-on-surface text-right tabular-nums shrink-0">
                    {latestWeight !== null ? formatWeight(latestWeight, weightUnit) : 'Not set'}
                  </span>
                )}
              </div>

              <div className="px-4 py-3 flex items-center justify-between gap-3 sm:gap-4">
                <span className="font-title text-[14px] sm:text-[15px] font-semibold text-on-surface-variant min-w-0">
                  Activity level
                </span>
                {isEditing ? (
                  <div className="relative min-w-0 max-w-[55%] shrink-0">
                    <select
                      value={activityLevel}
                      onChange={(e) => setActivityLevel(e.target.value)}
                      aria-label="Activity level"
                      className="w-full min-h-[44px] appearance-none truncate font-title text-base sm:text-[15px] font-semibold text-on-surface bg-surface-container-low border border-outline-variant rounded-lg pl-3 pr-8 py-1.5 focus:outline-none focus:border-primary cursor-pointer"
                    >
                      <option value="">Not set</option>
                      {activityLevel && !ACTIVITY_OPTIONS.includes(activityLevel) && (
                        <option value={activityLevel}>{activityLevel}</option>
                      )}
                      {ACTIVITY_OPTIONS.map((option) => (
                        <option key={option} value={option}>
                          {option}
                        </option>
                      ))}
                    </select>
                    <ChevronDown
                      className="w-4 h-4 text-on-surface-variant pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2"
                      aria-hidden="true"
                    />
                  </div>
                ) : (
                  <span className="font-title text-[15px] font-semibold text-on-surface text-right truncate">
                    {userProfile.activityLevel || 'Not set'}
                  </span>
                )}
              </div>
            </div>
          </section>
        </main>
      </div>
    </div>
  );
}
