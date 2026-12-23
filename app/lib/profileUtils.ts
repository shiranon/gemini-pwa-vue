import type { SettingsProfile } from '~/types/settings'

/** プロファイル一覧から指定されたIDのプロファイルを取得 */
export function findProfileById(profiles: SettingsProfile[], profileId: string | null): SettingsProfile | null {
  return profiles.find((profile) => profile.id === profileId) ?? null
}

/** 指定されたIDのプロファイルがなければ、デフォルト、最初のプロファイルの順に選ぶ */
export function getValidProfileId(profiles: SettingsProfile[], currentProfileId: string | null): string | null {
  const profile = findProfileById(profiles, currentProfileId) ?? profiles.find(({ isDefault }) => isDefault) ?? profiles[0]
  return profile?.id ?? null
}
