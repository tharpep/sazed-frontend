export const PHONE_SIZES = {
  se: { width: 375, height: 667, label: "SE" },
  std: { width: 393, height: 852, label: "Standard" },
  android: { width: 412, height: 915, label: "Android" },
  max: { width: 440, height: 956, label: "Max" },
} as const;

export type PhoneSize = keyof typeof PHONE_SIZES;

export function phoneSize(value: string | null): PhoneSize | null {
  return value && value in PHONE_SIZES ? (value as PhoneSize) : null;
}
