import type { CrimeSkills, HackSkills } from "@/game/types";

export const crimeSkillsOf = (c: CrimeSkills): CrimeSkills => ({
  technical: c.technical,
  socialEngineering: c.socialEngineering,
  forensics: c.forensics,
  cryptography: c.cryptography,
});

export const hackSkillsOf = (c: HackSkills): HackSkills => ({
  cpu: c.cpu,
  antivirus: c.antivirus,
  encryption: c.encryption,
});
