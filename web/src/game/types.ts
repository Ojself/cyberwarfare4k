export type Weapon = "CPU" | "AntiVirus" | "Encryption";
export type CrimeType = "Technical" | "Social Engineering" | "Forensics" | "Cryptography";
export type CrimeSkills = {
  technical: number;
  socialEngineering: number;
  forensics: number;
  cryptography: number;
};
export type HackSkills = { cpu: number; antivirus: number; encryption: number };

const CRIME_KEYS: Record<CrimeType, keyof CrimeSkills> = {
  Technical: "technical",
  "Social Engineering": "socialEngineering",
  Forensics: "forensics",
  Cryptography: "cryptography",
};
const WEAPON_KEYS: Record<Weapon, keyof HackSkills> = {
  CPU: "cpu",
  AntiVirus: "antivirus",
  Encryption: "encryption",
};

export const crimeSkillKey = (t: CrimeType): keyof CrimeSkills => CRIME_KEYS[t];
export const weaponSkillKey = (w: Weapon): keyof HackSkills => WEAPON_KEYS[w];
